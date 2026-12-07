import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { SYLLABUS_CHAPTERS } from './src/data/syllabusData.ts';
import { SEED_BLOG_POSTS } from './src/data/blogSeedData.ts';
import {
  DEFAULT_PAYMENT_CONFIG,
  PAID_TIER_ORDER,
  normalizePaymentConfig,
} from './src/data/subscriptionConfig.ts';
import {
  buildAdditionalQuestionsBatch,
  buildAnswerLogicFallback,
  buildLocalFallbackTeachingLesson,
  buildMathStepsFallback,
  hydrateTeachingLessonWithFallback,
} from './src/utils/fallbackLesson.ts';
import {
  isEnglishOrAssameseMilSubject,
  isEnglishSubjectOnly,
  isMathSubject,
} from './src/utils/subjectPolicy.ts';
import { normalizeTextForSpeech } from './src/utils/speechTextNormalizer.ts';
import {
  sanitizeBilingualLesson,
  stripStrayTeacherNames,
} from './src/utils/lessonSanitizer.ts';
import type {
  AITeachingLesson,
  AdminPatchLogEntry,
  AutoSyncChapterProgress,
  AutoSyncSchedulerState,
  BilingualLessonPayload,
  BlogArticlePost,
  BlogCategory,
  ExamTrack,
  ExplanationLanguageCode,
  GovtMockQuestion,
  GovtMockQuestionType,
  GovtMockScope,
  GovtMockTestPaper,
  LanguageCode,
  PaidSubscriptionTier,
  PaymentConfigState,
  PaymentRequest,
  QABankItem,
  SpeechLanguageCode,
  SubscriptionTier,
  SyllabusChapter,
  SyllabusIndexItem,
  UnlockCode,
  VoiceAssetRecord,
  VoiceEngineConfig,
  VoiceErrorRecord,
  VoiceGender,
  VoiceUsageStats,
} from './src/types/edu.ts';
import {
  AUTO_SYNC_INTERVAL_MS,
  AVAILABLE_TTS_MODELS,
  VALID_ENGINE_VOICE_LANGS,
  buildLanguageSettingsList,
  buildVoiceAssetRecord,
  computeClipLookupKey,
  computeDeterministicAudioId,
  computeTextHash,
  createDefaultAutoSyncState,
  createDefaultVoiceConfig,
  createDefaultVoiceUsageStats,
  deleteWavAssetFromDisk,
  ensureVoiceAudioDir,
  estimateTtsCostUsd,
  extractAssameseLessonChunks,
  parseWavDurationSeconds,
  readWavAssetFromDisk,
  recordVoiceError,
  resolveSafeAudioFilePath,
  synthesizeSpeechViaProvider,
  writeWavAssetToDisk,
} from './server/ttsEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_EMAIL = 'rezaul.plk@gmail.com';
const DATA_DIR = path.resolve(__dirname, 'data');
const VOICE_AUDIO_DIR = path.resolve(DATA_DIR, 'voice_audio');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  as: 'Assamese (অসমীয়া)',
  hi: 'Hindi (हिन्दी)',
  bn: 'Bangla (বাংলা)',
};

const EXPLANATION_LANGUAGE_NAMES: Record<ExplanationLanguageCode, string> = {
  as: 'Assamese (অসমীয়া)',
  hi: 'Hindi (हिन्दी)',
  bn: 'Bengali (বাংলা)',
};

const VALID_TRACKS = new Set(['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS']);
const VALID_LANGS = new Set(['en', 'as', 'hi', 'bn']);
const VALID_EXPLANATION_LANGS = new Set(['as', 'hi', 'bn']);
const VALID_TTS_LANGS = new Set(['en', 'as', 'hi', 'bn']);
const VALID_TIERS = new Set([
  'free',
  'pro_monthly',
  'pro_quarterly',
  'pro_half_yearly',
  'ranker_annual',
]);
const PAID_TIERS = new Set<PaidSubscriptionTier>([
  'pro_monthly',
  'pro_quarterly',
  'pro_half_yearly',
  'ranker_annual',
]);

const ttsAudioCache = new Map<string, string>();
const MAX_TTS_CACHE_ITEMS = 80;

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'student' | 'admin';
  preferredTrack: string;
  preferredLanguage: string;
  autoTranslateAI: boolean;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus: 'free' | 'active' | 'expired';
  subscriptionExpiresAt?: string | null;
  completedTopicIds: string[];
  savedQAs: unknown[];
  doubtHistory: unknown[];
  dailyDoubtsUsed: number;
  dailyDoubtsDate: string;
  createdAt: string;
}

interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

interface StoreData {
  users: StoredUser[];
  chapters: SyllabusChapter[];
  paymentRequests: PaymentRequest[];
  unlockCodes: UnlockCode[];
  contacts: ContactSubmission[];
  generatedIndexes: Record<string, SyllabusIndexItem[]>;
  generatedLessons: Record<string, AITeachingLesson>;
  generatedMockTests?: Record<string, GovtMockTestPaper>;
  generatedBilingualOriginals?: Record<
    string,
    Array<{ heading?: string; originalEnglishParagraph: string }>
  >;
  generatedBilingualLessons?: Record<string, BilingualLessonPayload>;
  generatedVideoTranslations?: Record<
    string,
    {
      title: string;
      segments: Array<{
        timestamp: string;
        heading: string;
        boardNote: string;
        spokenSummary: string;
      }>;
    }
  >;
  voiceAssets?: Record<string, VoiceAssetRecord>;
  voiceClipIndex?: Record<string, string>;
  voiceConfig?: VoiceEngineConfig;
  voiceErrors?: VoiceErrorRecord[];
  voiceUsageStats?: VoiceUsageStats;
  autoSyncState?: AutoSyncSchedulerState;
  pregeneratedChapterAudio?: Record<string, string[]>;
  adminPatchLogs?: AdminPatchLogEntry[];
  blogPosts?: BlogArticlePost[];
  paymentConfig?: PaymentConfigState;
}

function ensureStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  ensureVoiceAudioDir(VOICE_AUDIO_DIR);
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      users: [],
      chapters: structuredClone(SYLLABUS_CHAPTERS),
      paymentRequests: [],
      unlockCodes: [],
      contacts: [],
      generatedIndexes: {},
      generatedLessons: {},
      generatedMockTests: {},
      generatedBilingualOriginals: {},
      generatedBilingualLessons: {},
      generatedVideoTranslations: {},
      voiceAssets: {},
      voiceClipIndex: {},
      voiceConfig: createDefaultVoiceConfig(),
      voiceErrors: [],
      voiceUsageStats: createDefaultVoiceUsageStats(),
      autoSyncState: createDefaultAutoSyncState(),
      pregeneratedChapterAudio: {},
      adminPatchLogs: [],
      blogPosts: structuredClone(SEED_BLOG_POSTS),
      paymentConfig: structuredClone(DEFAULT_PAYMENT_CONFIG),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const chapters =
      Array.isArray(parsed.chapters) && parsed.chapters.length > 0
        ? parsed.chapters
        : structuredClone(SYLLABUS_CHAPTERS);

    const users = Array.isArray(parsed.users)
      ? parsed.users.map((u) => ({
          ...u,
          role: u.role === 'admin' ? ('admin' as const) : ('student' as const),
          subscriptionStatus:
            u.subscriptionStatus || (u.subscriptionTier !== 'free' ? 'active' : 'free'),
          subscriptionExpiresAt: u.subscriptionExpiresAt ?? null,
        }))
      : [];

    const defaultVoiceConfig = createDefaultVoiceConfig();
    const rawConfig = parsed.voiceConfig;
    const voiceConfig: VoiceEngineConfig =
      rawConfig && typeof rawConfig === 'object'
        ? {
            ...defaultVoiceConfig,
            ...rawConfig,
            enabledLanguages: {
              ...defaultVoiceConfig.enabledLanguages,
              ...(rawConfig.enabledLanguages || {}),
            },
            autoSyncIntervalMs: AUTO_SYNC_INTERVAL_MS,
          }
        : defaultVoiceConfig;

    const defaultAutoSync = createDefaultAutoSyncState();
    const rawSync = parsed.autoSyncState;
    const autoSyncState: AutoSyncSchedulerState =
      rawSync && typeof rawSync === 'object'
        ? {
            ...defaultAutoSync,
            ...rawSync,
            isRunning: false,
            intervalMs: AUTO_SYNC_INTERVAL_MS,
            enabled: voiceConfig.autoSyncEnabled,
            recentChapters: Array.isArray(rawSync.recentChapters) ? rawSync.recentChapters : [],
          }
        : defaultAutoSync;

    return {
      users,
      chapters,
      paymentRequests: Array.isArray(parsed.paymentRequests) ? parsed.paymentRequests : [],
      unlockCodes: Array.isArray(parsed.unlockCodes) ? parsed.unlockCodes : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      generatedIndexes:
        parsed.generatedIndexes && typeof parsed.generatedIndexes === 'object'
          ? parsed.generatedIndexes
          : {},
      generatedLessons:
        parsed.generatedLessons && typeof parsed.generatedLessons === 'object'
          ? parsed.generatedLessons
          : {},
      generatedMockTests:
        parsed.generatedMockTests && typeof parsed.generatedMockTests === 'object'
          ? parsed.generatedMockTests
          : {},
      generatedBilingualOriginals:
        parsed.generatedBilingualOriginals && typeof parsed.generatedBilingualOriginals === 'object'
          ? parsed.generatedBilingualOriginals
          : {},
      generatedBilingualLessons:
        parsed.generatedBilingualLessons && typeof parsed.generatedBilingualLessons === 'object'
          ? parsed.generatedBilingualLessons
          : {},
      generatedVideoTranslations:
        parsed.generatedVideoTranslations && typeof parsed.generatedVideoTranslations === 'object'
          ? parsed.generatedVideoTranslations
          : {},
      voiceAssets:
        parsed.voiceAssets && typeof parsed.voiceAssets === 'object' ? parsed.voiceAssets : {},
      voiceClipIndex:
        parsed.voiceClipIndex && typeof parsed.voiceClipIndex === 'object'
          ? parsed.voiceClipIndex
          : {},
      voiceConfig,
      voiceErrors: Array.isArray(parsed.voiceErrors) ? parsed.voiceErrors : [],
      voiceUsageStats:
        parsed.voiceUsageStats && typeof parsed.voiceUsageStats === 'object'
          ? { ...createDefaultVoiceUsageStats(), ...parsed.voiceUsageStats }
          : createDefaultVoiceUsageStats(),
      autoSyncState,
      pregeneratedChapterAudio:
        parsed.pregeneratedChapterAudio && typeof parsed.pregeneratedChapterAudio === 'object'
          ? parsed.pregeneratedChapterAudio
          : {},
      adminPatchLogs: Array.isArray(parsed.adminPatchLogs) ? parsed.adminPatchLogs : [],
      blogPosts:
        Array.isArray(parsed.blogPosts) && parsed.blogPosts.length > 0
          ? parsed.blogPosts
          : structuredClone(SEED_BLOG_POSTS),
      paymentConfig: normalizePaymentConfig(parsed.paymentConfig),
    };
  } catch {
    return {
      users: [],
      chapters: structuredClone(SYLLABUS_CHAPTERS),
      paymentRequests: [],
      unlockCodes: [],
      contacts: [],
      generatedIndexes: {},
      generatedLessons: {},
      generatedMockTests: {},
      generatedBilingualOriginals: {},
      generatedBilingualLessons: {},
      generatedVideoTranslations: {},
      voiceAssets: {},
      voiceClipIndex: {},
      voiceConfig: createDefaultVoiceConfig(),
      voiceErrors: [],
      voiceUsageStats: createDefaultVoiceUsageStats(),
      autoSyncState: createDefaultAutoSyncState(),
      pregeneratedChapterAudio: {},
      adminPatchLogs: [],
      blogPosts: structuredClone(SEED_BLOG_POSTS),
      paymentConfig: structuredClone(DEFAULT_PAYMENT_CONFIG),
    };
  }
}

function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

function sanitizeUser(u: StoredUser) {
  const today = new Date().toISOString().slice(0, 10);
  const dailyDoubtsUsed = u.dailyDoubtsDate === today ? u.dailyDoubtsUsed : 0;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    preferredTrack: u.preferredTrack,
    preferredLanguage: (VALID_LANGS.has(u.preferredLanguage) ? u.preferredLanguage : 'as') as LanguageCode,
    autoTranslateAI: u.autoTranslateAI,
    subscriptionTier: u.subscriptionTier,
    subscriptionStatus: u.subscriptionStatus,
    subscriptionExpiresAt: u.subscriptionExpiresAt ?? null,
    completedTopicIds: u.completedTopicIds,
    savedQAs: u.savedQAs,
    doubtHistory: u.doubtHistory,
    dailyDoubtsUsed,
    dailyDoubtsDate: today,
  };
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const uid = verifyToken(token);
  if (!uid) return null;
  const store = ensureStore();
  return store.users.find((u) => u.id === uid) || null;
}

function requireAdmin(req: Request, res: Response): StoredUser | null {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return null;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Admin access required.' });
    return null;
  }
  return user;
}

function getGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const TEXT_MODEL_FALLBACK_CHAIN = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
const TTS_MODEL_FALLBACK_CHAIN = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
];
const TRANSCRIBE_MODEL_FALLBACK_CHAIN = ['gemini-3.5-transcribe', 'gemini-3.1-flash-lite'];

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { status?: number; statusCode?: number })?.statusCode;
  return (
    status === 404 ||
    lower.includes('404') ||
    lower.includes('not_found') ||
    lower.includes('is not found')
  );
}

function isTransientModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  const status =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { status?: number; statusCode?: number })?.statusCode;
  if (status === 500 || status === 502 || status === 503 || status === 504 || status === 429) {
    return true;
  }
  return (
    lower.includes('503') ||
    lower.includes('502') ||
    lower.includes('504') ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily') ||
    lower.includes('try again later') ||
    lower.includes('deadline_exceeded') ||
    lower.includes('fetch failed') ||
    lower.includes('internal') ||
    lower.includes('socket') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout')
  );
}

function extractHttpErrorStatus(
  err: unknown,
  fallbackMessage: string
): { status: number; message: string; retryable: boolean } {
  const rawMsg = err instanceof Error ? err.message : fallbackMessage;
  const lower = rawMsg.toLowerCase();
  const statusCode =
    (err as { status?: number; statusCode?: number })?.status ??
    (err as { status?: number; statusCode?: number })?.statusCode;
  if (
    statusCode === 503 ||
    statusCode === 502 ||
    statusCode === 504 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return {
      status: 503,
      message:
        'AI model is currently experiencing high demand (503). Please wait a moment and try again.',
      retryable: true,
    };
  }
  if (statusCode === 429 || lower.includes('429') || lower.includes('resource_exhausted')) {
    return {
      status: 429,
      message: 'AI capacity limit reached temporarily. Please retry in a few seconds.',
      retryable: true,
    };
  }
  return { status: 500, message: rawMsg, retryable: false };
}

const modelCooldownUntil = new Map<string, number>();

async function generateContentWithRetryAndFallback(
  ai: GoogleGenAI,
  modelsChain: string[],
  requestBuilder: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0],
  options?: { maxPrimaryRetries?: number; maxFallbackRetries?: number }
) {
  let lastError: unknown = null;
  const retryDelays = [800, 1600, 3200];
  const primaryRetries = options?.maxPrimaryRetries ?? 3;
  const fallbackRetries = options?.maxFallbackRetries ?? 1;

  const now = Date.now();
  const activeModels = modelsChain.filter((m) => (modelCooldownUntil.get(m) ?? 0) <= now);
  const effectiveChain = activeModels.length > 0 ? activeModels : modelsChain;

  for (let mIdx = 0; mIdx < effectiveChain.length; mIdx++) {
    const model = effectiveChain[mIdx];
    const maxRetriesForModel = mIdx === 0 ? primaryRetries : fallbackRetries;
    const supportsThinkingLevel =
      !model.includes('tts') &&
      !model.includes('transcribe') &&
      !model.includes('image') &&
      (model.startsWith('gemini-4-') || model.startsWith('gemini-3.1-'));

    for (let attempt = 0; attempt <= maxRetriesForModel; attempt++) {
      try {
        const builtReq = requestBuilder(model);
        const finalReq =
          supportsThinkingLevel && !builtReq.config?.thinkingConfig
            ? {
                ...builtReq,
                config: {
                  ...builtReq.config,
                  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                },
              }
            : builtReq;
        const result = await ai.models.generateContent(finalReq);
        modelCooldownUntil.delete(model);
        return result;
      } catch (err) {
        lastError = err;
        if (isModelNotFoundError(err) && mIdx < effectiveChain.length - 1) {
          modelCooldownUntil.set(model, Date.now() + 300_000);
          break;
        }
        if (!isTransientModelError(err)) {
          throw err;
        }
        if (attempt < maxRetriesForModel) {
          const baseDelay = retryDelays[attempt] ?? 1600;
          const jitter = Math.floor(Math.random() * 250);
          if (process.env.DEBUG_GEMINI === 'true') {
            console.info(
              `Retrying ${model} (${attempt + 1}/${maxRetriesForModel}) in ${baseDelay + jitter}ms`
            );
          }
          await waitMs(baseDelay + jitter);
        }
      }
    }

    if (mIdx < effectiveChain.length - 1) {
      modelCooldownUntil.set(model, Date.now() + 45_000);
      if (process.env.DEBUG_GEMINI === 'true') {
        console.info(`Switching from ${model} to ${effectiveChain[mIdx + 1]}`);
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('503 UNAVAILABLE: All Gemini models are currently experiencing high demand.');
}

function extractBase64Payload(
  dataUrlOrRaw: string,
  maxChars = 12_000_000
): { mimeType: string; data: string } | null {
  if (typeof dataUrlOrRaw !== 'string' || !dataUrlOrRaw.trim() || dataUrlOrRaw.length > maxChars) {
    return null;
  }
  const match = dataUrlOrRaw.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return null;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  // Seed demo student account & initial chapters in store.json
  const initStore = ensureStore();
  if (!initStore.users.some((u) => u.email === 'student@edubharat.in')) {
    initStore.users.push({
      id: 'stu_demo_01',
      name: 'Aarav Kalita',
      email: 'student@edubharat.in',
      passwordHash: hashPassword('EduBharat@2026'),
      role: 'student',
      preferredTrack: 'SEBA',
      preferredLanguage: 'as',
      autoTranslateAI: true,
      subscriptionTier: 'free',
      subscriptionStatus: 'free',
      subscriptionExpiresAt: null,
      completedTopicIds: ['seba-sci-10-t1'],
      savedQAs: [],
      doubtHistory: [],
      dailyDoubtsUsed: 0,
      dailyDoubtsDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    });
  }
  saveStore(initStore);

  // Health check endpoints for Cloud Run & preview probes
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, status: 'ok', service: 'amar-sapon-ai-hub' });
  });
  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, status: 'ok', service: 'amar-sapon-ai-hub' });
  });

  // ================= AUTH ROUTES =================
  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const store = ensureStore();
    const hasAdmin = store.users.some((u) => u.role === 'admin');
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    res.json({
      hasAdmin,
      adminEmailHint: ADMIN_EMAIL,
      envPasscodeConfigured,
    });
  });

  app.post('/api/auth/claim-admin', (req: Request, res: Response) => {
    const { name, email, password, passcode } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' ||
      password.length < 6 ||
      password.length > 128
    ) {
      res.status(400).json({ error: 'Valid email and password (6+ characters) are required.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const store = ensureStore();
    const hasExistingAdmin = store.users.some((u) => u.role === 'admin');

    if (envPasscode) {
      if (typeof passcode !== 'string' || passcode !== envPasscode) {
        res.status(403).json({ error: 'Invalid server ADMIN_PASSCODE.' });
        return;
      }
    } else if (hasExistingAdmin) {
      res.status(403).json({ error: 'Admin account is already claimed. Please sign in with your admin credentials.' });
      return;
    }

    let adminUser = store.users.find((u) => u.email === normalizedEmail);
    if (adminUser) {
      if (!verifyPassword(password, adminUser.passwordHash)) {
        res.status(401).json({ error: 'Password does not match existing account.' });
        return;
      }
      adminUser.role = 'admin';
      adminUser.subscriptionTier = 'ranker_annual';
      adminUser.subscriptionStatus = 'active';
    } else {
      adminUser = {
        id: `adm_${crypto.randomUUID().slice(0, 10)}`,
        name: typeof name === 'string' && name.trim().length >= 2 ? name.trim() : 'Amar Sapon Admin',
        email: normalizedEmail,
        passwordHash: hashPassword(password),
        role: 'admin',
        preferredTrack: 'SEBA',
        preferredLanguage: 'as',
        autoTranslateAI: true,
        subscriptionTier: 'ranker_annual',
        subscriptionStatus: 'active',
        subscriptionExpiresAt: null,
        completedTopicIds: [],
        savedQAs: [],
        doubtHistory: [],
        dailyDoubtsUsed: 0,
        dailyDoubtsDate: new Date().toISOString().slice(0, 10),
        createdAt: new Date().toISOString(),
      };
      store.users.push(adminUser);
    }

    saveStore(store);
    const token = signToken(adminUser.id);
    res.json({ token, user: sanitizeUser(adminUser) });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { name, email, password, preferredTrack, preferredLanguage } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      name.trim().length > 80 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' ||
      password.length < 6 ||
      password.length > 128
    ) {
      res.status(400).json({ error: 'Provide a valid name, email, and password (6+ characters).' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const store = ensureStore();
    if (store.users.some((u) => u.email === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const track =
      typeof preferredTrack === 'string' && VALID_TRACKS.has(preferredTrack) ? preferredTrack : 'SEBA';
    const lang =
      typeof preferredLanguage === 'string' && VALID_LANGS.has(preferredLanguage)
        ? preferredLanguage
        : 'as';

    const isBootstrapAdmin = normalizedEmail === ADMIN_EMAIL && !store.users.some((u) => u.role === 'admin');

    const newUser: StoredUser = {
      id: `${isBootstrapAdmin ? 'adm' : 'stu'}_${crypto.randomUUID().slice(0, 12)}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      role: isBootstrapAdmin ? 'admin' : 'student',
      preferredTrack: track,
      preferredLanguage: lang,
      autoTranslateAI: true,
      subscriptionTier: isBootstrapAdmin ? 'ranker_annual' : 'free',
      subscriptionStatus: isBootstrapAdmin ? 'active' : 'free',
      subscriptionExpiresAt: null,
      completedTopicIds: [],
      savedQAs: [],
      doubtHistory: [],
      dailyDoubtsUsed: 0,
      dailyDoubtsDate: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };

    store.users.push(newUser);
    saveStore(store);

    const token = signToken(newUser.id);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const store = ensureStore();
    const user = store.users.find((u) => u.email === normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signToken(user.id);
    res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/demo', (_req: Request, res: Response) => {
    const store = ensureStore();
    const demo = store.users.find((u) => u.email === 'student@edubharat.in');
    if (!demo) {
      res.status(404).json({ error: 'Demo student profile unavailable.' });
      return;
    }
    const token = signToken(demo.id);
    res.json({ token, user: sanitizeUser(demo) });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  // ================= PUBLIC / GATED CHAPTERS ROUTE =================
  app.get('/api/chapters', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    const hasPaidAccess = Boolean(
      user && (user.role === 'admin' || user.subscriptionTier !== 'free')
    );
    const store = ensureStore();
    const chapters = store.chapters.map((chap) => {
      if (chap.isFreeSample || hasPaidAccess) {
        return { ...chap, isGated: false };
      }
      return {
        ...chap,
        isGated: true,
        notes: {
          overview: '',
          formulasAndRules: [],
          commonMistakes: [],
        },
        qaBank: [],
        mcqs: [],
      };
    });
    res.json({ chapters });
  });

  // ================= USER DATA PERSISTENCE ROUTES =================
  app.put('/api/user/preferences', (req: Request, res: Response) => {
    const authed = getAuthenticatedUser(req);
    if (!authed) {
      res.status(401).json({ error: 'Sign in required to sync preferences.' });
      return;
    }
    const { preferredTrack, preferredLanguage, autoTranslateAI } = req.body ?? {};
    const store = ensureStore();
    const user = store.users.find((u) => u.id === authed.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (typeof preferredTrack === 'string' && VALID_TRACKS.has(preferredTrack)) {
      user.preferredTrack = preferredTrack;
    }
    if (typeof preferredLanguage === 'string' && VALID_LANGS.has(preferredLanguage)) {
      user.preferredLanguage = preferredLanguage;
    }
    if (typeof autoTranslateAI === 'boolean') {
      user.autoTranslateAI = autoTranslateAI;
    }
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.put('/api/user/progress', (req: Request, res: Response) => {
    const authed = getAuthenticatedUser(req);
    if (!authed) {
      res.status(401).json({ error: 'Sign in required to save syllabus progress.' });
      return;
    }
    const { completedTopicIds } = req.body ?? {};
    if (
      !Array.isArray(completedTopicIds) ||
      completedTopicIds.length > 500 ||
      !completedTopicIds.every((id) => typeof id === 'string' && id.length <= 64)
    ) {
      res.status(400).json({ error: 'Invalid completedTopicIds payload.' });
      return;
    }
    const store = ensureStore();
    const user = store.users.find((u) => u.id === authed.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    user.completedTopicIds = Array.from(new Set(completedTopicIds));
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  app.put('/api/user/saved-qa', (req: Request, res: Response) => {
    const authed = getAuthenticatedUser(req);
    if (!authed) {
      res.status(401).json({ error: 'Sign in required to save Q&As.' });
      return;
    }
    const { savedQAs } = req.body ?? {};
    if (!Array.isArray(savedQAs) || savedQAs.length > 200) {
      res.status(400).json({ error: 'Invalid savedQAs list.' });
      return;
    }
    const store = ensureStore();
    const user = store.users.find((u) => u.id === authed.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    user.savedQAs = savedQAs;
    saveStore(store);
    res.json({ user: sanitizeUser(user) });
  });

  // ================= STUDENT QR PAYMENT, PLAN CONFIG & UNLOCK CODE ROUTES =================
  app.get('/api/plans/config', (_req: Request, res: Response) => {
    const store = ensureStore();
    res.json({ paymentConfig: normalizePaymentConfig(store.paymentConfig) });
  });

  app.get('/api/admin/plans/config', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const store = ensureStore();
    res.json({ paymentConfig: normalizePaymentConfig(store.paymentConfig) });
  });

  app.put('/api/admin/plans/config', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const upiId = typeof body.upiId === 'string' ? body.upiId.trim() : '';
    const payeeName = typeof body.payeeName === 'string' ? body.payeeName.trim() : 'Amar Sapon';

    if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(upiId)) {
      res.status(400).json({ error: 'Enter a valid UPI ID (e.g. yourname@upi or mobile@okicici).' });
      return;
    }
    if (payeeName.length < 2 || payeeName.length > 80) {
      res.status(400).json({ error: 'Payee display name must be 2 to 80 characters.' });
      return;
    }

    const store = ensureStore();
    const current = normalizePaymentConfig(store.paymentConfig);
    const rawPlans =
      body.plans && typeof body.plans === 'object'
        ? (body.plans as Record<string, Record<string, unknown>>)
        : {};

    const nextPlans = { ...current.plans };
    for (const tier of PAID_TIER_ORDER) {
      const incoming = rawPlans[tier];
      if (!incoming) continue;
      const priceNum = Number(incoming.priceInr);
      if (!Number.isFinite(priceNum) || priceNum < 1 || priceNum > 99999) {
        res.status(400).json({ error: `Fee for ${current.plans[tier].name} must be between ₹1 and ₹99,999.` });
        return;
      }
      const durNum = incoming.durationDays !== undefined ? Number(incoming.durationDays) : current.plans[tier].durationDays;
      if (!Number.isFinite(durNum) || durNum < 1 || durNum > 730) {
        res.status(400).json({ error: `Duration for ${current.plans[tier].name} must be 1–730 days.` });
        return;
      }
      nextPlans[tier] = {
        ...current.plans[tier],
        priceInr: Math.round(priceNum),
        durationDays: Math.round(durNum),
        name:
          typeof incoming.name === 'string' && incoming.name.trim()
            ? incoming.name.trim().slice(0, 60)
            : current.plans[tier].name,
        durationLabel:
          typeof incoming.durationLabel === 'string' && incoming.durationLabel.trim()
            ? incoming.durationLabel.trim().slice(0, 40)
            : current.plans[tier].durationLabel,
        savingsTag:
          typeof incoming.savingsTag === 'string'
            ? incoming.savingsTag.trim().slice(0, 40)
            : current.plans[tier].savingsTag,
      };
    }

    store.paymentConfig = {
      upiId,
      payeeName,
      plans: nextPlans,
      updatedAt: new Date().toISOString(),
    };
    saveStore(store);
    res.json({ paymentConfig: store.paymentConfig });
  });

  app.post('/api/payments/request', (req: Request, res: Response) => {
    const authed = getAuthenticatedUser(req);
    if (!authed) {
      res.status(401).json({ error: 'Please sign in before submitting a payment request.' });
      return;
    }

    const { planTier, track, utrNumber, screenshotDataUrl } = req.body ?? {};
    if (typeof planTier !== 'string' || !PAID_TIERS.has(planTier as PaidSubscriptionTier)) {
      res.status(400).json({ error: 'Select a valid paid subscription plan (Monthly, Quarterly, Half-Yearly, or Yearly).' });
      return;
    }
    const cleanPlanTier = planTier as PaidSubscriptionTier;
    if (typeof track !== 'string' || !VALID_TRACKS.has(track)) {
      res.status(400).json({ error: 'Select a valid exam track.' });
      return;
    }
    if (
      typeof utrNumber !== 'string' ||
      utrNumber.trim().length < 6 ||
      utrNumber.trim().length > 48 ||
      !/^[a-zA-Z0-9_-]+$/.test(utrNumber.trim())
    ) {
      res.status(400).json({ error: 'Enter a valid alphanumeric UTR / Transaction ID (6–48 chars).' });
      return;
    }

    let cleanScreenshot = '';
    if (typeof screenshotDataUrl === 'string' && screenshotDataUrl.length > 0) {
      const parsed = extractBase64Payload(screenshotDataUrl, 5_000_000);
      if (!parsed || !parsed.mimeType.startsWith('image/')) {
        res.status(400).json({ error: 'Screenshot must be a valid image under 4 MB.' });
        return;
      }
      cleanScreenshot = screenshotDataUrl;
    }

    const store = ensureStore();
    const normalizedUtr = utrNumber.trim().toUpperCase();
    if (store.paymentRequests.some((p) => p.utrNumber === normalizedUtr && p.status !== 'rejected')) {
      res.status(409).json({ error: 'This UTR / Transaction ID has already been submitted.' });
      return;
    }

    const activeConfig = normalizePaymentConfig(store.paymentConfig);
    const authoritativePrice = activeConfig.plans[cleanPlanTier]?.priceInr ?? 199;

    const paymentReq: PaymentRequest = {
      id: `pay_${crypto.randomUUID().slice(0, 10)}`,
      userId: authed.id,
      userName: authed.name,
      userEmail: authed.email,
      track: track as ExamTrack,
      planTier: cleanPlanTier,
      amountInr: authoritativePrice,
      utrNumber: normalizedUtr,
      screenshotDataUrl: cleanScreenshot || undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    store.paymentRequests.unshift(paymentReq);
    saveStore(store);

    res.status(201).json({ paymentRequest: paymentReq });
  });

  app.get('/api/payments/my', (req: Request, res: Response) => {
    const authed = getAuthenticatedUser(req);
    if (!authed) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    const store = ensureStore();
    const list = store.paymentRequests.filter((p) => p.userId === authed.id);
    res.json({ paymentRequests: list });
  });

  app.post('/api/unlock-codes/redeem', (req: Request, res: Response) => {
    const authed = getAuthenticatedUser(req);
    if (!authed) {
      res.status(401).json({ error: 'Please sign in first to redeem an unlock code.' });
      return;
    }
    const { code } = req.body ?? {};
    if (typeof code !== 'string' || code.trim().length < 4 || code.trim().length > 40) {
      res.status(400).json({ error: 'Enter a valid unlock code.' });
      return;
    }

    const normalizedCode = code.trim().toUpperCase();
    const store = ensureStore();
    const unlock = store.unlockCodes.find((c) => c.code === normalizedCode);
    if (!unlock || !unlock.isActive || unlock.usedCount >= unlock.maxUses) {
      res.status(404).json({ error: 'Unlock code is invalid, expired, or fully redeemed.' });
      return;
    }
    if (unlock.usedByEmails.includes(authed.email)) {
      res.status(409).json({ error: 'You have already redeemed this unlock code.' });
      return;
    }

    const user = store.users.find((u) => u.id === authed.id);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    unlock.usedCount += 1;
    unlock.usedByEmails.push(user.email);
    if (unlock.usedCount >= unlock.maxUses) {
      unlock.isActive = false;
    }

    user.subscriptionTier = unlock.planTier;
    user.subscriptionStatus = 'active';
    user.subscriptionExpiresAt = addDaysIso(unlock.durationDays);

    saveStore(store);
    res.json({
      user: sanitizeUser(user),
      redeemedPlan: unlock.planTier,
      durationDays: unlock.durationDays,
    });
  });

  // ================= ADMIN DASHBOARD ROUTES =================
  app.get('/api/admin/analytics', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const store = ensureStore();
    const totalUsers = store.users.filter((u) => u.role !== 'admin').length;
    const activeSubscribers = store.users.filter(
      (u) => u.role !== 'admin' && u.subscriptionTier !== 'free' && u.subscriptionStatus === 'active'
    ).length;
    const pendingPayments = store.paymentRequests.filter((p) => p.status === 'pending').length;
    const totalChapters = store.chapters.length;
    const totalQAs = store.chapters.reduce((acc, c) => acc + c.qaBank.length, 0);
    res.json({
      analytics: {
        totalUsers,
        activeSubscribers,
        pendingPayments,
        totalChapters,
        totalQAs,
      },
    });
  });

  app.get('/api/admin/chapters', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const store = ensureStore();
    res.json({ chapters: store.chapters });
  });

  app.post('/api/admin/chapters', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const body = req.body ?? {};
    if (
      typeof body.track !== 'string' ||
      !VALID_TRACKS.has(body.track) ||
      typeof body.subject !== 'string' ||
      body.subject.trim().length < 2 ||
      typeof body.title !== 'string' ||
      body.title.trim().length < 2
    ) {
      res.status(400).json({ error: 'Valid track, subject, and chapter title are required.' });
      return;
    }

    const store = ensureStore();
    const newChapter: SyllabusChapter = {
      id: `ch_${crypto.randomUUID().slice(0, 10)}`,
      track: body.track as ExamTrack,
      subject: body.subject.trim().slice(0, 80),
      classOrLevel:
        typeof body.classOrLevel === 'string' && body.classOrLevel.trim()
          ? body.classOrLevel.trim().slice(0, 80)
          : body.track,
      chapterNumber: Number(body.chapterNumber) > 0 ? Number(body.chapterNumber) : store.chapters.length + 1,
      title: body.title.trim().slice(0, 160),
      isFreeSample: Boolean(body.isFreeSample),
      topics: Array.isArray(body.topics)
        ? body.topics.slice(0, 20).map((t: { id?: string; title: string; estimatedMinutes?: number }, idx: number) => ({
            id: t.id || `top_${crypto.randomUUID().slice(0, 8)}_${idx}`,
            title: String(t.title || '').trim().slice(0, 160),
            estimatedMinutes: Number(t.estimatedMinutes) || 25,
          }))
        : [{ id: `top_${crypto.randomUUID().slice(0, 8)}`, title: body.title.trim(), estimatedMinutes: 25 }],
      notes: {
        overview: typeof body.notes?.overview === 'string' ? body.notes.overview.trim() : '',
        formulasAndRules: Array.isArray(body.notes?.formulasAndRules)
          ? body.notes.formulasAndRules.map((x: unknown) => String(x).trim()).filter(Boolean)
          : [],
        commonMistakes: Array.isArray(body.notes?.commonMistakes)
          ? body.notes.commonMistakes.map((x: unknown) => String(x).trim()).filter(Boolean)
          : [],
      },
      qaBank: Array.isArray(body.qaBank)
        ? body.qaBank.slice(0, 40).map((q: Partial<QABankItem>) => ({
            id: q.id || `qa_${crypto.randomUUID().slice(0, 8)}`,
            marks: q.marks === 2 || q.marks === 3 || q.marks === 4 ? q.marks : 2,
            question: String(q.question || '').trim(),
            answer: String(q.answer || '').trim(),
            keyPoints: Array.isArray(q.keyPoints)
              ? q.keyPoints.map((k) => String(k).trim()).filter(Boolean)
              : [],
            examYearTag: typeof q.examYearTag === 'string' && q.examYearTag.trim() ? q.examYearTag.trim() : 'Board / Exam',
          }))
        : [],
      mcqs: Array.isArray(body.mcqs) ? body.mcqs : [],
    };

    store.chapters.unshift(newChapter);
    saveStore(store);
    res.status(201).json({ chapter: newChapter });
  });

  app.put('/api/admin/chapters/:id', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const chapterId = req.params.id;
    const body = req.body ?? {};
    const store = ensureStore();
    const idx = store.chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }

    const existing = store.chapters[idx];
    const updated: SyllabusChapter = {
      ...existing,
      track: typeof body.track === 'string' && VALID_TRACKS.has(body.track) ? (body.track as ExamTrack) : existing.track,
      subject: typeof body.subject === 'string' && body.subject.trim() ? body.subject.trim() : existing.subject,
      classOrLevel: typeof body.classOrLevel === 'string' ? body.classOrLevel.trim() : existing.classOrLevel,
      chapterNumber: Number(body.chapterNumber) > 0 ? Number(body.chapterNumber) : existing.chapterNumber,
      title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : existing.title,
      isFreeSample: typeof body.isFreeSample === 'boolean' ? body.isFreeSample : existing.isFreeSample,
      topics: Array.isArray(body.topics) ? body.topics : existing.topics,
      notes: body.notes
        ? {
            overview: typeof body.notes.overview === 'string' ? body.notes.overview : existing.notes.overview,
            formulasAndRules: Array.isArray(body.notes.formulasAndRules)
              ? body.notes.formulasAndRules
              : existing.notes.formulasAndRules,
            commonMistakes: Array.isArray(body.notes.commonMistakes)
              ? body.notes.commonMistakes
              : existing.notes.commonMistakes,
          }
        : existing.notes,
      qaBank: Array.isArray(body.qaBank) ? body.qaBank : existing.qaBank,
      mcqs: Array.isArray(body.mcqs) ? body.mcqs : existing.mcqs,
    };

    store.chapters[idx] = updated;
    saveStore(store);
    res.json({ chapter: updated });
  });

  app.delete('/api/admin/chapters/:id', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const chapterId = req.params.id;
    const store = ensureStore();
    const next = store.chapters.filter((c) => c.id !== chapterId);
    if (next.length === store.chapters.length) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }
    store.chapters = next;
    saveStore(store);
    res.json({ ok: true });
  });

  app.get('/api/admin/payments', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const store = ensureStore();
    const sorted = [...store.paymentRequests].sort((a, b) => {
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (a.status !== 'pending' && b.status === 'pending') return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
    res.json({ paymentRequests: sorted });
  });

  app.post('/api/admin/payments/:id/review', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const paymentId = req.params.id;
    const { decision, reviewNote } = req.body ?? {};
    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }

    const store = ensureStore();
    const payment = store.paymentRequests.find((p) => p.id === paymentId);
    if (!payment) {
      res.status(404).json({ error: 'Payment request not found.' });
      return;
    }

    payment.status = decision === 'approve' ? 'approved' : 'rejected';
    payment.reviewedAt = new Date().toISOString();
    payment.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 240) : undefined;

    if (decision === 'approve') {
      const student = store.users.find((u) => u.id === payment.userId);
      if (student) {
        const activeConfig = normalizePaymentConfig(store.paymentConfig);
        const days =
          activeConfig.plans[payment.planTier]?.durationDays ||
          (payment.planTier === 'ranker_annual'
            ? 365
            : payment.planTier === 'pro_half_yearly'
              ? 180
              : payment.planTier === 'pro_quarterly'
                ? 90
                : 30);
        student.subscriptionTier = payment.planTier;
        student.subscriptionStatus = 'active';
        student.subscriptionExpiresAt = addDaysIso(days);
      }
    }

    saveStore(store);
    res.json({ paymentRequest: payment });
  });

  app.get('/api/admin/unlock-codes', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const store = ensureStore();
    res.json({ unlockCodes: store.unlockCodes });
  });

  app.post('/api/admin/unlock-codes', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const { customCode, planTier, durationDays, maxUses } = req.body ?? {};
    if (typeof planTier !== 'string' || !PAID_TIERS.has(planTier as PaidSubscriptionTier)) {
      res.status(400).json({
        error: 'Plan tier must be pro_monthly, pro_quarterly, pro_half_yearly, or ranker_annual.',
      });
      return;
    }
    const cleanPlanTier = planTier as PaidSubscriptionTier;
    const days = Number(durationDays);
    const uses = Number(maxUses);
    if (!Number.isFinite(days) || days < 1 || days > 730) {
      res.status(400).json({ error: 'Duration must be between 1 and 730 days.' });
      return;
    }
    if (!Number.isFinite(uses) || uses < 1 || uses > 500) {
      res.status(400).json({ error: 'Max uses must be between 1 and 500.' });
      return;
    }

    const codeString =
      typeof customCode === 'string' && customCode.trim().length >= 4
        ? customCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
        : `EDU-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const store = ensureStore();
    if (store.unlockCodes.some((c) => c.code === codeString)) {
      res.status(409).json({ error: 'Unlock code already exists.' });
      return;
    }

    const newCode: UnlockCode = {
      id: `uc_${crypto.randomUUID().slice(0, 10)}`,
      code: codeString,
      planTier: cleanPlanTier,
      durationDays: Math.floor(days),
      maxUses: Math.floor(uses),
      usedCount: 0,
      usedByEmails: [],
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    store.unlockCodes.unshift(newCode);
    saveStore(store);
    res.status(201).json({ unlockCode: newCode });
  });

  app.delete('/api/admin/unlock-codes/:id', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const codeId = req.params.id;
    const store = ensureStore();
    const next = store.unlockCodes.filter((c) => c.id !== codeId);
    if (next.length === store.unlockCodes.length) {
      res.status(404).json({ error: 'Unlock code not found.' });
      return;
    }
    store.unlockCodes = next;
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= CONTACT US (ADSENSE COMPLIANCE) =================
  app.post('/api/contact', (req: Request, res: Response) => {
    const { name, email, subject, message } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof subject !== 'string' ||
      subject.trim().length < 2 ||
      typeof message !== 'string' ||
      message.trim().length < 5 ||
      message.length > 3000
    ) {
      res.status(400).json({ error: 'Please complete all fields with valid details.' });
      return;
    }
    const store = ensureStore();
    store.contacts.push({
      id: `msg_${crypto.randomUUID().slice(0, 10)}`,
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 120),
      subject: subject.trim().slice(0, 160),
      message: message.trim(),
      createdAt: new Date().toISOString(),
    });
    saveStore(store);
    res.status(201).json({ ok: true, message: 'Thank you. Your inquiry has been received by আমাৰ সপোন (Amar Sapon).' });
  });

  // ================= GEMINI AI ROUTES =================
  app.post('/api/ai/solve-doubt', async (req: Request, res: Response) => {
    try {
      const { track, language, format, promptText, imageDataUrl, audioDataUrl } = req.body ?? {};
      const selectedTrack = typeof track === 'string' && VALID_TRACKS.has(track) ? track : 'SEBA';
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';
      const answerFormat = typeof format === 'string' && format.length <= 60 ? format : 'Step-by-Step';

      const authed = getAuthenticatedUser(req);
      const today = new Date().toISOString().slice(0, 10);
      if (authed && authed.role !== 'admin' && authed.subscriptionTier === 'free') {
        const usedToday = authed.dailyDoubtsDate === today ? authed.dailyDoubtsUsed : 0;
        if (usedToday >= 5) {
          res.status(429).json({
            error:
              'Free tier daily limit reached (5/5 Snap & Speak queries today). Upgrade to Scholar Pro for unlimited doubt solving.',
          });
          return;
        }
      }

      const ai = getGeminiClient();

      let transcribedVoice = '';
      if (typeof audioDataUrl === 'string' && audioDataUrl.length > 0) {
        const parsedAudio = extractBase64Payload(audioDataUrl, 10_000_000);
        if (!parsedAudio) {
          res.status(400).json({ error: 'Invalid or oversized audio payload.' });
          return;
        }
        const transcribeResp = await generateContentWithRetryAndFallback(
          ai,
          TRANSCRIBE_MODEL_FALLBACK_CHAIN,
          (model) => ({
            model,
            contents: {
              parts: [
                { inlineData: { mimeType: parsedAudio.mimeType, data: parsedAudio.data } },
                {
                  text: `Transcribe this student academic question accurately. The student may speak in English, Assamese, Hindi, or Bangla. Preserve mathematical and science symbols.`,
                },
              ],
            },
          })
        );
        transcribedVoice = (transcribeResp.text ?? '').trim();
      }

      const combinedQuery = [
        typeof promptText === 'string' ? promptText.trim() : '',
        transcribedVoice ? `Spoken voice question: "${transcribedVoice}"` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
      let hasImage = false;
      if (typeof imageDataUrl === 'string' && imageDataUrl.length > 0) {
        const parsedImg = extractBase64Payload(imageDataUrl, 10_000_000);
        if (!parsedImg) {
          res.status(400).json({ error: 'Invalid or oversized image payload.' });
          return;
        }
        parts.push({ inlineData: { mimeType: parsedImg.mimeType, data: parsedImg.data } });
        hasImage = true;
      }

      if (!hasImage && !combinedQuery) {
        res.status(400).json({ error: 'Please upload a photo, record a voice question, or enter a question.' });
        return;
      }

      const instructionPrompt = `You are an expert Indian exam mentor for ${selectedTrack}.
Analyze the student's ${hasImage ? 'uploaded textbook/handwritten photo' : 'question'}${combinedQuery ? ` and query:\n${combinedQuery}` : ''}.
First verify and extract the exact problem statement cleanly.
Then provide an accurate, rigorous solution formatted as "${answerFormat}" in ${targetLanguageName}.
Keep technical/exam terms clearly stated (e.g., if translating into Assamese, Hindi, or Bangla, include standard English scientific/exam terms in parentheses where helpful for exams).`;

      parts.push({ text: instructionPrompt });

      const solveResp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: { parts },
          config: {
            systemInstruction:
              'You are আমাৰ সপোন (Amar Sapon) Academic Mentor. Deliver mathematically and scientifically verified step-by-step explanations tailored to Indian board and entrance exams.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedQuestion: { type: Type.STRING, description: 'Exact verified question read from photo/voice/text.' },
                subjectAndTrack: { type: Type.STRING, description: 'Identified subject and exam relevance.' },
                coreConcept: { type: Type.STRING, description: 'Key formula, law, or principle required.' },
                stepByStepSolution: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Ordered clear steps to arrive at the solution.',
                },
                finalAnswer: { type: Type.STRING, description: 'Concise exam-ready final answer or conclusion.' },
                examFormattingTip: { type: Type.STRING, description: 'How to present this in the exam to earn full marks.' },
                languageName: { type: Type.STRING, description: 'Language used for the explanation.' },
              },
              required: [
                'detectedQuestion',
                'subjectAndTrack',
                'coreConcept',
                'stepByStepSolution',
                'finalAnswer',
                'examFormattingTip',
                'languageName',
              ],
            },
          },
        })
      );

      const rawJson = (solveResp.text ?? '{}').trim();
      const solution = JSON.parse(rawJson);

      const doubtRecord = {
        id: `dbt_${crypto.randomUUID().slice(0, 10)}`,
        createdAt: new Date().toISOString(),
        track: selectedTrack,
        language: selectedLang,
        format: answerFormat,
        hasImage,
        hasAudio: Boolean(transcribedVoice),
        promptText: combinedQuery || 'Image problem analysis',
        solution,
      };

      let updatedUser = null;
      if (authed) {
        const store = ensureStore();
        const user = store.users.find((u) => u.id === authed.id);
        if (user) {
          const prevCount = user.dailyDoubtsDate === today ? user.dailyDoubtsUsed : 0;
          user.dailyDoubtsDate = today;
          user.dailyDoubtsUsed = prevCount + 1;
          user.doubtHistory = [doubtRecord, ...user.doubtHistory].slice(0, 30);
          saveStore(store);
          updatedUser = sanitizeUser(user);
        }
      }

      res.json({
        transcribedVoice,
        doubtRecord,
        user: updatedUser,
      });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(err, 'Failed to analyze doubt.');
      console.error('Solve doubt error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/translate', async (req: Request, res: Response) => {
    try {
      const { language, chapter } = req.body ?? {};
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      if (selectedLang === 'en') {
        res.json({ translated: null });
        return;
      }
      if (!chapter || typeof chapter.title !== 'string') {
        res.status(400).json({ error: 'Invalid chapter payload for translation.' });
        return;
      }
      const targetLanguageName = LANGUAGE_NAMES[selectedLang];
      const ai = getGeminiClient();

      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Translate the following educational chapter notes and exam Q&As into ${targetLanguageName}.
CRITICAL RULE: Keep technical, scientific, mathematical formulas, and key exam terminology clear by keeping the English exam term in parentheses beside the translated term where appropriate.

Source JSON:
${JSON.stringify({
  title: chapter.title,
  overview: chapter.notes?.overview ?? '',
  formulasAndRules: chapter.notes?.formulasAndRules ?? [],
  commonMistakes: chapter.notes?.commonMistakes ?? [],
  qaBank: (chapter.qaBank ?? []).map(
    (q: { id: string; question: string; answer: string; keyPoints: string[] }) => ({
      id: q.id,
      question: q.question,
      answer: q.answer,
      keyPoints: q.keyPoints,
    })
  ),
})}`,
          config: {
            systemInstruction: `You are an expert bilingual Indian textbook translator fluent in ${targetLanguageName} and English academic terminology.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                overview: { type: Type.STRING },
                formulasAndRules: { type: Type.ARRAY, items: { type: Type.STRING } },
                commonMistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
                qaBank: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['id', 'question', 'answer', 'keyPoints'],
                  },
                },
              },
              required: ['title', 'overview', 'formulasAndRules', 'commonMistakes', 'qaBank'],
            },
          },
        })
      );

      const translated = JSON.parse((resp.text ?? '{}').trim());
      res.json({ translated });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(err, 'Translation failed.');
      console.error('Translate error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/translate-video-lesson', async (req: Request, res: Response) => {
    try {
      const { lessonId, title, segments, language } = req.body ?? {};
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'as';
      if (typeof lessonId !== 'string' || typeof title !== 'string' || !Array.isArray(segments)) {
        res.status(400).json({ error: 'Valid lessonId, title, and segments are required.' });
        return;
      }
      if (selectedLang === 'en') {
        res.json({ title, segments, cached: true });
        return;
      }

      const cacheKey = `${lessonId.trim().slice(0, 80)}::${selectedLang}`;
      const store = ensureStore();
      if (store.generatedVideoTranslations?.[cacheKey]) {
        res.json({ ...store.generatedVideoTranslations[cacheKey], cached: true });
        return;
      }

      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)';
      const ai = getGeminiClient();

      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Translate and adapt this educational video lesson into ${targetLanguageName}.
Keep mathematical formulas, scientific symbols, and board equations crystal clear while expressing the title, segment headings, and spoken narration naturally in ${targetLanguageName}.

Source Lesson:
${JSON.stringify({ title, segments })}`,
          config: {
            systemInstruction: `You are an expert Indian educator teaching in ${targetLanguageName}. Keep JSON timestamps identical and write all spokenSummary text in clear, natural ${targetLanguageName} suitable for reading aloud.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                segments: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      timestamp: { type: Type.STRING },
                      heading: { type: Type.STRING },
                      boardNote: { type: Type.STRING },
                      spokenSummary: { type: Type.STRING },
                    },
                    required: ['timestamp', 'heading', 'boardNote', 'spokenSummary'],
                  },
                },
              },
              required: ['title', 'segments'],
            },
          },
        })
      );

      const translated = JSON.parse((resp.text ?? '{}').trim()) as {
        title?: string;
        segments?: Array<{
          timestamp: string;
          heading: string;
          boardNote: string;
          spokenSummary: string;
        }>;
      };
      const result = {
        title: translated.title || title,
        segments:
          Array.isArray(translated.segments) && translated.segments.length > 0
            ? translated.segments
            : segments,
      };
      store.generatedVideoTranslations = store.generatedVideoTranslations || {};
      store.generatedVideoTranslations[cacheKey] = result;
      saveStore(store);

      res.json({ ...result, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Could not translate video lesson.'
      );
      console.error('Video lesson translate error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/translate-index', async (req: Request, res: Response) => {
    try {
      const { cacheKey, subjectName, classLabel, language, items } = req.body ?? {};
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'as';
      if (
        typeof cacheKey !== 'string' ||
        cacheKey.length < 4 ||
        !Array.isArray(items) ||
        items.length === 0
      ) {
        res.status(400).json({ error: 'Valid cacheKey and items are required.' });
        return;
      }

      const fullKey = `preset::${cacheKey.slice(0, 120)}::${selectedLang}`;
      const store = ensureStore();
      if (store.generatedIndexes[fullKey]) {
        res.json({ chapters: store.generatedIndexes[fullKey], cached: true });
        return;
      }

      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)';
      const ai = getGeminiClient();

      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Translate the chapter titles, brief overviews, and subtopics of ${classLabel || ''} ${subjectName || ''} into ${targetLanguageName} (include the English exam term in parentheses where helpful for Indian board/competitive students). Keep every item's id and chapterNumber unchanged.

Items:
${JSON.stringify(
  items.slice(0, 18).map((it: SyllabusIndexItem) => ({
    id: it.id,
    chapterNumber: it.chapterNumber,
    title: it.title,
    briefOverview: it.briefOverview,
    subtopics: it.subtopics,
  }))
)}`,
          config: {
            systemInstruction: `You are an expert Indian curriculum translator for ${targetLanguageName}. Return accurate, concise chapter titles and overviews.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                chapters: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      chapterNumber: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      briefOverview: { type: Type.STRING },
                      subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['id', 'chapterNumber', 'title', 'briefOverview', 'subtopics'],
                  },
                },
              },
              required: ['chapters'],
            },
          },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
        chapters?: Array<{
          id: string;
          chapterNumber: number;
          title: string;
          briefOverview: string;
          subtopics: string[];
        }>;
      };
      const translatedById = new Map((parsed.chapters || []).map((c) => [c.id, c]));
      const merged: SyllabusIndexItem[] = items.slice(0, 18).map((orig: SyllabusIndexItem) => {
        const t = translatedById.get(orig.id);
        return {
          ...orig,
          title: t?.title || orig.title,
          briefOverview: t?.briefOverview || orig.briefOverview,
          subtopics:
            Array.isArray(t?.subtopics) && t.subtopics.length > 0 ? t.subtopics : orig.subtopics,
        };
      });

      store.generatedIndexes[fullKey] = merged;
      saveStore(store);
      res.json({ chapters: merged, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Could not translate syllabus index.'
      );
      console.error('Translate index error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/lesson-summary', async (req: Request, res: Response) => {
    try {
      const { lessonTitle, track, language, segments } = req.body ?? {};
      if (typeof lessonTitle !== 'string' || !Array.isArray(segments)) {
        res.status(400).json({ error: 'Lesson title and segments are required.' });
        return;
      }
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Generate an exam-focused AI video lesson summary in ${targetLanguageName} for the ${track || 'board'} lesson "${lessonTitle}".
Lesson segments:
${JSON.stringify(segments)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                executiveSummary: { type: Type.STRING },
                keyHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                quickRevisionQuestion: { type: Type.STRING },
                quickRevisionAnswer: { type: Type.STRING },
              },
              required: [
                'executiveSummary',
                'keyHighlights',
                'quickRevisionQuestion',
                'quickRevisionAnswer',
              ],
            },
          },
        })
      );

      res.json({ summary: JSON.parse((resp.text ?? '{}').trim()) });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(err, 'Lesson summary generation failed.');
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/live-qa', async (req: Request, res: Response) => {
    try {
      const { sessionTitle, track, classLabel, subjectName, chapterTitle, slideContext, language, question } =
        req.body ?? {};
      if (typeof question !== 'string' || question.trim().length < 2 || question.length > 1000) {
        res.status(400).json({ error: 'Please enter a valid question.' });
        return;
      }
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'as';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)';

      const contextParts = [
        track ? `Track: ${String(track).slice(0, 40)}` : '',
        classLabel ? `Class/Stage: ${String(classLabel).slice(0, 60)}` : '',
        subjectName ? `Subject: ${String(subjectName).slice(0, 80)}` : '',
        chapterTitle ? `Chapter (সূচীপত্ৰ): ${String(chapterTitle).slice(0, 140)}` : '',
        sessionTitle ? `Session: ${String(sessionTitle).slice(0, 140)}` : '',
        slideContext ? `Current Whiteboard Slide: ${String(slideContext).slice(0, 400)}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `You are the আমাৰ সপোন (Amar Sapon) Classroom Mentor responding during a Live Voice-Narrated Slideshow Class.
Reference Source Context: ${contextParts}
A student asks live during class: "${question.trim()}".
Reply STRICTLY in ${targetLanguageName} (use natural script and vocabulary for ${targetLanguageName}; only keep unavoidable technical/formula symbols in parentheses). Give 3–5 clear, encouraging sentences with whiteboard-ready key points or formulas grounded in the syllabus context.`,
          config: {
            systemInstruction: `You are the আমাৰ সপোন (Amar Sapon) Live Classroom Mentor. Every word of your reply MUST be in ${targetLanguageName}. Never switch back to another language. Never invent or mention any fictional teacher or person name (such as Anamika, Deepali, Sir, Ma'am, or Baideo).`,
          },
        })
      );

      const cleanReply = stripStrayTeacherNames(
        (resp.text ?? '').trim() || 'আহক আমি এই ধাৰণাটো সহজকৈ বুজি লওঁ।'
      );
      res.json({ reply: cleanReply || 'আহক আমি এই ধাৰণাটো সহজকৈ বুজি লওঁ।' });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(err, 'Live mentor response failed.');
      res.status(status).json({ error: message, retryable });
    }
  });

  interface TtsClipResult {
    audioId: string;
    audioUrl: string;
    audioBase64: string;
    mimeType: 'audio/wav';
    durationSeconds: number;
    byteSize: number;
    voiceProvider: string;
    voiceModel: string;
    cached: boolean;
  }

  const ttsInFlightRequests = new Map<string, Promise<TtsClipResult>>();
  let ttsUpstreamQueue: Promise<void> = Promise.resolve();
  let lastTtsUpstreamCallAt = 0;
  let ttsUpstreamCooldownUntil = 0;

  function makeTtsRateLimitError(message = 'AI capacity limit reached temporarily. Please retry in a few seconds.'): Error & {
    status?: number;
    code?: string;
    retryable?: boolean;
  } {
    const err = new Error(message) as Error & {
      status?: number;
      code?: string;
      retryable?: boolean;
    };
    err.status = 429;
    err.code = 'GENERATION_FAILED';
    err.retryable = true;
    return err;
  }

  async function enqueueTtsUpstream<T>(
    task: () => Promise<T>,
    options?: { minGapMs?: number; isBackgroundWarmup?: boolean }
  ): Promise<T> {
    const minGapMs = options?.minGapMs ?? 380;
    const prev = ttsUpstreamQueue;
    let release!: () => void;
    ttsUpstreamQueue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prev;
    try {
      const cooldownRemaining = ttsUpstreamCooldownUntil - Date.now();
      if (cooldownRemaining > 0) {
        if (options?.isBackgroundWarmup || cooldownRemaining > 2500) {
          throw makeTtsRateLimitError();
        }
        await waitMs(cooldownRemaining);
      }

      const sinceLast = Date.now() - lastTtsUpstreamCallAt;
      if (sinceLast < minGapMs) {
        await waitMs(minGapMs - sinceLast);
      }

      lastTtsUpstreamCallAt = Date.now();
      return await task();
    } finally {
      release();
    }
  }

  async function synthesizeOrGetCachedVoiceClip(params: {
    text: string;
    language: string;
    voiceGender?: string;
    teacherName?: string;
    chapterId?: string;
    lessonId?: string;
    forceRegenerate?: boolean;
    isBackgroundWarmup?: boolean;
  }): Promise<TtsClipResult> {
    const rawLang = typeof params.language === 'string' ? params.language.trim() : 'as';
    if (!VALID_ENGINE_VOICE_LANGS.has(rawLang as LanguageCode)) {
      const err = new Error(
        'Selected voice language is not supported. Supported languages: Assamese, Bengali, Hindi, and English.'
      ) as Error & { status?: number; code?: string; retryable?: boolean };
      err.status = 400;
      err.code = 'LANGUAGE_NOT_SUPPORTED';
      err.retryable = false;
      throw err;
    }
    const selectedLang = rawLang as LanguageCode;
    const store = ensureStore();
    const config = store.voiceConfig || createDefaultVoiceConfig();

    if (config.enabledLanguages && config.enabledLanguages[selectedLang] === false) {
      const err = new Error(
        `${LANGUAGE_NAMES[selectedLang] || selectedLang} voice is currently disabled by administrator.`
      ) as Error & { status?: number; code?: string; retryable?: boolean };
      err.status = 400;
      err.code = 'LANGUAGE_DISABLED';
      err.retryable = false;
      throw err;
    }

    const gender: VoiceGender =
      params.voiceGender === 'male'
        ? 'male'
        : params.voiceGender === 'female'
          ? 'female'
          : config.voiceGenderDefault || 'female';

    const safeTeacherName =
      typeof params.teacherName === 'string' && params.teacherName.trim().length > 0
        ? params.teacherName.trim().slice(0, 60)
        : gender === 'male'
          ? 'Male Voice Narrator'
          : 'Amar Sapon Voice Narrator';

    const trimmedText = normalizeTextForSpeech(params.text, selectedLang).slice(0, 1150).trim();
    if (trimmedText.length < 2) {
      const err = new Error('Text is required for speech playback.') as Error & {
        status?: number;
        code?: string;
        retryable?: boolean;
      };
      err.status = 400;
      err.code = 'GENERATION_FAILED';
      err.retryable = false;
      throw err;
    }

    const lookupKey = computeClipLookupKey(selectedLang, gender, trimmedText);
    const voiceAssets = store.voiceAssets || {};
    const voiceClipIndex = store.voiceClipIndex || {};
    const usage = store.voiceUsageStats || createDefaultVoiceUsageStats();

    const mappedAudioId =
      voiceClipIndex[lookupKey] ||
      computeDeterministicAudioId({
        language: selectedLang,
        gender,
        provider: config.provider,
        normalizedText: trimmedText,
      });

    if (!params.forceRegenerate) {
      const diskBuf = readWavAssetFromDisk(VOICE_AUDIO_DIR, mappedAudioId);
      const assetMeta = voiceAssets[mappedAudioId];
      if (diskBuf && assetMeta && assetMeta.status === 'ready') {
        usage.totalTtsRequests += 1;
        usage.cacheHits += 1;
        usage.lastUpdatedAt = new Date().toISOString();
        store.voiceUsageStats = usage;
        saveStore(store);

        return {
          audioId: mappedAudioId,
          audioUrl: `/api/voice/audio/${mappedAudioId}.wav`,
          audioBase64: diskBuf.toString('base64'),
          mimeType: 'audio/wav',
          durationSeconds: assetMeta.durationSeconds || parseWavDurationSeconds(diskBuf),
          byteSize: diskBuf.length,
          voiceProvider: assetMeta.voiceProvider || config.provider,
          voiceModel: assetMeta.voiceModel || config.primaryModel,
          cached: true,
        };
      }

      const memCached = ttsAudioCache.get(lookupKey);
      if (memCached) {
        const memBuf = Buffer.from(memCached, 'base64');
        writeWavAssetToDisk(VOICE_AUDIO_DIR, mappedAudioId, memBuf);
        const rec = buildVoiceAssetRecord({
          audioId: mappedAudioId,
          language: selectedLang,
          chapterId: params.chapterId,
          lessonId: params.lessonId,
          voiceProvider: config.provider,
          voiceModel: config.primaryModel,
          voiceGender: gender,
          teacherName: safeTeacherName,
          durationSeconds: parseWavDurationSeconds(memBuf),
          byteSize: memBuf.length,
          normalizedText: trimmedText,
        });
        voiceAssets[mappedAudioId] = rec;
        voiceClipIndex[lookupKey] = mappedAudioId;
        usage.totalTtsRequests += 1;
        usage.cacheHits += 1;
        usage.lastUpdatedAt = new Date().toISOString();
        store.voiceAssets = voiceAssets;
        store.voiceClipIndex = voiceClipIndex;
        store.voiceUsageStats = usage;
        saveStore(store);

        return {
          audioId: mappedAudioId,
          audioUrl: rec.audioUrl,
          audioBase64: memCached,
          mimeType: 'audio/wav',
          durationSeconds: rec.durationSeconds,
          byteSize: rec.byteSize,
          voiceProvider: rec.voiceProvider,
          voiceModel: rec.voiceModel,
          cached: true,
        };
      }
    }

    const runSynthesisAndStore = async (): Promise<TtsClipResult> => {
      // Re-check disk cache inside serialized/deduped execution in case a parallel job just finished
      if (!params.forceRegenerate) {
        const recheckDisk = readWavAssetFromDisk(VOICE_AUDIO_DIR, mappedAudioId);
        const recheckStore = ensureStore();
        const recheckMeta = recheckStore.voiceAssets?.[mappedAudioId];
        if (recheckDisk && recheckMeta && recheckMeta.status === 'ready') {
          return {
            audioId: mappedAudioId,
            audioUrl: `/api/voice/audio/${mappedAudioId}.wav`,
            audioBase64: recheckDisk.toString('base64'),
            mimeType: 'audio/wav',
            durationSeconds: recheckMeta.durationSeconds || parseWavDurationSeconds(recheckDisk),
            byteSize: recheckDisk.length,
            voiceProvider: recheckMeta.voiceProvider || config.provider,
            voiceModel: recheckMeta.voiceModel || config.primaryModel,
            cached: true,
          };
        }
      }

      try {
        const generated = await enqueueTtsUpstream(
          () => {
            const ai = getGeminiClient('v1beta');
            return synthesizeSpeechViaProvider({
              ai,
              retryRunner: generateContentWithRetryAndFallback,
              config,
              text: trimmedText,
              language: selectedLang,
              gender,
              teacherName: safeTeacherName,
            });
          },
          {
            minGapMs: params.isBackgroundWarmup ? 1200 : 380,
            isBackgroundWarmup: params.isBackgroundWarmup,
          }
        );

        const wrote = writeWavAssetToDisk(VOICE_AUDIO_DIR, mappedAudioId, generated.wavBuffer);
        if (!wrote) {
          throw new Error('Failed to store generated audio file on server.');
        }

        const freshStore = ensureStore();
        const freshAssets = freshStore.voiceAssets || {};
        const freshIndex = freshStore.voiceClipIndex || {};
        const freshUsage = freshStore.voiceUsageStats || createDefaultVoiceUsageStats();

        const assetRecord = buildVoiceAssetRecord({
          audioId: mappedAudioId,
          language: selectedLang,
          chapterId: params.chapterId,
          lessonId: params.lessonId,
          voiceProvider: config.provider,
          voiceModel: generated.modelUsed,
          voiceGender: gender,
          teacherName: safeTeacherName,
          durationSeconds: generated.durationSeconds,
          byteSize: generated.byteSize,
          normalizedText: trimmedText,
        });

        freshAssets[mappedAudioId] = assetRecord;
        freshIndex[lookupKey] = mappedAudioId;
        freshUsage.totalTtsRequests += 1;
        freshUsage.totalCharactersSynthesized += trimmedText.length;
        freshUsage.estimatedCostUsd = Number(
          (freshUsage.estimatedCostUsd + estimateTtsCostUsd(trimmedText.length)).toFixed(5)
        );
        freshUsage.lastUpdatedAt = new Date().toISOString();

        freshStore.voiceAssets = freshAssets;
        freshStore.voiceClipIndex = freshIndex;
        freshStore.voiceUsageStats = freshUsage;
        saveStore(freshStore);

        if (ttsAudioCache.size >= MAX_TTS_CACHE_ITEMS) {
          const oldestKey = ttsAudioCache.keys().next().value;
          if (oldestKey) ttsAudioCache.delete(oldestKey);
        }
        ttsAudioCache.set(lookupKey, generated.base64);

        return {
          audioId: mappedAudioId,
          audioUrl: assetRecord.audioUrl,
          audioBase64: generated.base64,
          mimeType: 'audio/wav',
          durationSeconds: generated.durationSeconds,
          byteSize: generated.byteSize,
          voiceProvider: assetRecord.voiceProvider,
          voiceModel: assetRecord.voiceModel,
          cached: false,
        };
      } catch (err) {
        const rawErrMsg = err instanceof Error ? err.message : String(err || '');
        const { status, message, retryable } = extractHttpErrorStatus(
          err,
          'Speech generation failed.'
        );
        if (status === 429 && ttsUpstreamCooldownUntil <= Date.now()) {
          ttsUpstreamCooldownUntil = Date.now() + 12_000;
        }
        const errStore = ensureStore();
        const errUsage = errStore.voiceUsageStats || createDefaultVoiceUsageStats();
        errUsage.totalTtsRequests += 1;
        errUsage.failedRequests += 1;
        errUsage.lastUpdatedAt = new Date().toISOString();
        errStore.voiceUsageStats = errUsage;
        errStore.voiceErrors = recordVoiceError(errStore.voiceErrors || [], {
          code: 'GENERATION_FAILED',
          language: selectedLang,
          chapterId: params.chapterId,
          message: rawErrMsg || message,
          model: config.primaryModel,
        });
        saveStore(errStore);

        const wrapped = new Error(message) as Error & {
          status?: number;
          code?: string;
          retryable?: boolean;
        };
        wrapped.status = status;
        wrapped.code = 'GENERATION_FAILED';
        wrapped.retryable = retryable;
        throw wrapped;
      }
    };

    if (!params.forceRegenerate) {
      const existingInFlight = ttsInFlightRequests.get(lookupKey);
      if (existingInFlight) {
        return existingInFlight;
      }
      const pending = runSynthesisAndStore().finally(() => {
        ttsInFlightRequests.delete(lookupKey);
      });
      ttsInFlightRequests.set(lookupKey, pending);
      return pending;
    }

    return runSynthesisAndStore();
  }

  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    try {
      const { text, language, voiceGender, teacherName, chapterId, lessonId, forceRegenerate } =
        req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 2) {
        res.status(400).json({
          error: 'Text is required for speech playback.',
          code: 'GENERATION_FAILED',
          retryable: false,
        });
        return;
      }

      const result = await synthesizeOrGetCachedVoiceClip({
        text,
        language: typeof language === 'string' ? language : 'as',
        voiceGender: typeof voiceGender === 'string' ? voiceGender : undefined,
        teacherName: typeof teacherName === 'string' ? teacherName : undefined,
        chapterId: typeof chapterId === 'string' ? chapterId.slice(0, 100) : undefined,
        lessonId: typeof lessonId === 'string' ? lessonId.slice(0, 120) : undefined,
        forceRegenerate: Boolean(forceRegenerate),
      });

      res.json(result);
    } catch (err) {
      const typed = err as Error & { status?: number; code?: string; retryable?: boolean };
      const status = typed.status || 500;
      if (status === 429 || status === 503) {
        res.setHeader('Retry-After', status === 429 ? '8' : '4');
        if (process.env.DEBUG_GEMINI === 'true') {
          console.info(`TTS temporary capacity limit (${status}):`, typed.message?.slice(0, 200));
        }
      } else {
        console.error('TTS error:', status, typed.message?.slice(0, 400));
      }
      res.status(status).json({
        error: typed.message || 'Speech generation failed.',
        code: typed.code || 'GENERATION_FAILED',
        retryable: typed.retryable ?? (status === 429 || status >= 500),
      });
    }
  });

  app.get('/api/voice/audio/:audioId', (req: Request, res: Response) => {
    const rawId = String(req.params.audioId || '').trim();
    const safePath = resolveSafeAudioFilePath(VOICE_AUDIO_DIR, rawId);
    if (!safePath) {
      res.status(400).json({ error: 'Invalid audio file identifier.', code: 'AUDIO_MISSING' });
      return;
    }
    if (!fs.existsSync(safePath)) {
      res.status(404).json({ error: 'Audio file missing from server storage.', code: 'AUDIO_MISSING' });
      return;
    }
    try {
      const wavBuf = fs.readFileSync(safePath);
      const cleanId = rawId.replace(/\.wav$/i, '');
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuf.length));
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (req.query.download === '1' || req.query.download === 'true') {
        res.setHeader('Content-Disposition', `attachment; filename="amar-sapon-${cleanId}.wav"`);
      }
      res.send(wavBuf);
    } catch {
      res.status(500).json({ error: 'Could not read audio file.', code: 'AUDIO_MISSING' });
    }
  });

  app.post('/api/voice/resolve-clips', (req: Request, res: Response) => {
    const { language, voiceGender, texts } = req.body ?? {};
    const selectedLang = (
      typeof language === 'string' && VALID_ENGINE_VOICE_LANGS.has(language as LanguageCode)
        ? language
        : 'as'
    ) as LanguageCode;
    const store = ensureStore();
    const config = store.voiceConfig || createDefaultVoiceConfig();
    const gender: VoiceGender =
      voiceGender === 'male'
        ? 'male'
        : voiceGender === 'female'
          ? 'female'
          : config.voiceGenderDefault || 'female';

    const list = Array.isArray(texts) ? texts.slice(0, 32) : [];
    const voiceAssets = store.voiceAssets || {};
    const voiceClipIndex = store.voiceClipIndex || {};

    const clips = list.map((raw, index) => {
      const normalized = normalizeTextForSpeech(String(raw || ''), selectedLang)
        .slice(0, 1150)
        .trim();
      const lookupKey = computeClipLookupKey(selectedLang, gender, normalized);
      const audioId =
        voiceClipIndex[lookupKey] ||
        computeDeterministicAudioId({
          language: selectedLang,
          gender,
          provider: config.provider,
          normalizedText: normalized,
        });
      const meta = voiceAssets[audioId];
      const safePath = resolveSafeAudioFilePath(VOICE_AUDIO_DIR, audioId);
      const existsOnDisk = Boolean(safePath && fs.existsSync(safePath));
      return {
        index,
        textHash: computeTextHash(normalized),
        audioId,
        audioUrl: existsOnDisk && meta ? meta.audioUrl : undefined,
        durationSeconds: existsOnDisk && meta ? meta.durationSeconds : 0,
        byteSize: existsOnDisk && meta ? meta.byteSize : 0,
        ready: Boolean(existsOnDisk && meta && meta.status === 'ready'),
      };
    });

    res.json({
      language: selectedLang,
      enabled: config.enabledLanguages?.[selectedLang] !== false,
      clips,
    });
  });

  app.get('/api/voice/status', (_req: Request, res: Response) => {
    const store = ensureStore();
    const config = store.voiceConfig || createDefaultVoiceConfig();
    const autoSync = store.autoSyncState || createDefaultAutoSyncState();
    const readyAssetsCount = Object.values(store.voiceAssets || {}).filter(
      (a) => a.status === 'ready'
    ).length;

    res.json({
      provider: config.provider,
      activeModel: config.primaryModel,
      enabledLanguages: config.enabledLanguages,
      autoSync: {
        ...autoSync,
        enabled: config.autoSyncEnabled,
        intervalMs: AUTO_SYNC_INTERVAL_MS,
      },
      totalReadyAssets: readyAssetsCount,
    });
  });

  app.get('/api/voice/pregenerated-lesson', (req: Request, res: Response) => {
    const chapterId = String(req.query.chapterId || '').trim();
    const langRaw = String(req.query.language || 'as').trim();
    const selectedLang = (
      VALID_ENGINE_VOICE_LANGS.has(langRaw as LanguageCode) ? langRaw : 'as'
    ) as LanguageCode;
    if (!chapterId) {
      res.status(400).json({ error: 'chapterId is required.' });
      return;
    }

    const store = ensureStore();
    const lessonKey = `${chapterId}::${selectedLang}`;
    const rawLesson = store.generatedLessons[lessonKey] || null;
    const chapterMeta = store.chapters.find((c) => c.id === chapterId);
    const lesson = rawLesson
      ? hydrateTeachingLessonWithFallback(rawLesson, {
          chapterId,
          chapterTitle: rawLesson.chapterTitle || chapterMeta?.title || chapterId,
          briefOverview: chapterMeta?.notes.overview,
          subtopics: chapterMeta?.topics.map((t) => t.title) || [],
          track: rawLesson.track || chapterMeta?.track || 'SEBA',
          classLabel: rawLesson.classLabel || chapterMeta?.classOrLevel || 'Class X',
          subjectName: rawLesson.subject || chapterMeta?.subject || 'General',
          language: selectedLang,
        })
      : null;
    const clipIds = store.pregeneratedChapterAudio?.[lessonKey] || [];
    const voiceAssets = store.voiceAssets || {};
    const clips = clipIds
      .map((id) => voiceAssets[id])
      .filter((a): a is VoiceAssetRecord => Boolean(a && a.status === 'ready'));
    const totalDurationSeconds = Number(
      clips.reduce((acc, c) => acc + (c.durationSeconds || 0), 0).toFixed(2)
    );

    res.json({
      ready: Boolean(lesson && lesson.stepByStepExplanation.length > 0),
      lesson,
      clips,
      totalDurationSeconds,
      autoSync: store.autoSyncState || createDefaultAutoSyncState(),
    });
  });

  app.post('/api/ai/syllabus-index', async (req: Request, res: Response) => {
    try {
      const { track, classId, classLabel, subjectId, subjectName, language, forceRefresh } =
        req.body ?? {};
      const selectedTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';

      if (
        typeof classId !== 'string' ||
        classId.trim().length === 0 ||
        classId.length > 40 ||
        typeof subjectName !== 'string' ||
        subjectName.trim().length < 2 ||
        subjectName.length > 100
      ) {
        res.status(400).json({ error: 'Valid class and subject details are required.' });
        return;
      }

      const cleanClassLabel =
        typeof classLabel === 'string' && classLabel.trim().length > 0
          ? classLabel.trim().slice(0, 60)
          : classId.trim();
      const cleanSubjectId =
        typeof subjectId === 'string' && subjectId.trim().length > 0
          ? subjectId.trim().slice(0, 40)
          : subjectName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const cacheKey = `${selectedTrack}::${classId.trim()}::${cleanSubjectId}::${selectedLang}`;

      const store = ensureStore();
      if (!forceRefresh && Array.isArray(store.generatedIndexes[cacheKey])) {
        res.json({ chapters: store.generatedIndexes[cacheKey], cached: true });
        return;
      }

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Generate an authentic, complete ordered Syllabus Index (সূচীপত্ৰ) of 8 to 12 textbook chapters or exam units for:
- Exam Track: ${selectedTrack}
- Class / Stage: ${cleanClassLabel}
- Subject: ${subjectName.trim()}
- Target Language: ${targetLanguageName}

Write chapter titles, brief 1-sentence overviews, and 3–4 subtopics per chapter in ${targetLanguageName} (keeping standard English scientific/exam terms in parentheses where helpful if not English).`,
          config: {
            systemInstruction:
              'You are an Indian curriculum designer covering SEBA, CBSE/NCERT, JEE, NEET, UPSC, APSC, and State/Central Government Recruitment syllabi (ADRE, Assam Police, P&RD Assam, Assam TET, Finance/PWD, SSC, Banking, Railways RRB, Defence, PSU) accurately.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                chapters: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      chapterNumber: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      briefOverview: { type: Type.STRING },
                      subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['chapterNumber', 'title', 'briefOverview', 'subtopics'],
                  },
                },
              },
              required: ['chapters'],
            },
          },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{"chapters":[]}').trim()) as {
        chapters?: Array<{
          chapterNumber: number;
          title: string;
          briefOverview: string;
          subtopics: string[];
        }>;
      };

      const rawList = Array.isArray(parsed.chapters) ? parsed.chapters : [];
      const slugBase = `${selectedTrack.toLowerCase()}-${classId
        .trim()
        .toLowerCase()}-${cleanSubjectId}`;

      const formatted: SyllabusIndexItem[] = rawList.slice(0, 18).map((ch, idx) => ({
        id: `${slugBase}-ch${ch.chapterNumber || idx + 1}`,
        chapterNumber: Number.isFinite(ch.chapterNumber) ? ch.chapterNumber : idx + 1,
        title: String(ch.title || `Chapter ${idx + 1}`).trim(),
        briefOverview: String(ch.briefOverview || '').trim(),
        subtopics: Array.isArray(ch.subtopics)
          ? ch.subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 6)
          : [],
        isFreeSample: idx < 2,
      }));

      store.generatedIndexes[cacheKey] = formatted;
      saveStore(store);
      res.json({ chapters: formatted, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(err, 'Could not generate syllabus index.');
      console.error('Syllabus index AI error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/teach-chapter', async (req: Request, res: Response) => {
    let fallbackInputForError: Parameters<typeof buildLocalFallbackTeachingLesson>[0] | null = null;
    try {
      const {
        chapterId,
        chapterTitle,
        author,
        pageNumber,
        textbookTitle,
        track,
        classLabel,
        subjectName,
        subtopics,
        isFreeSample,
        language,
        forceRefresh,
      } = req.body ?? {};

      const selectedTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';

      if (
        typeof chapterId !== 'string' ||
        chapterId.trim().length < 2 ||
        chapterId.length > 100 ||
        typeof chapterTitle !== 'string' ||
        chapterTitle.trim().length < 2 ||
        chapterTitle.length > 180
      ) {
        res.status(400).json({ error: 'Chapter ID and title are required.' });
        return;
      }

      const authed = getAuthenticatedUser(req);
      const hasPaidAccess = Boolean(
        authed && (authed.role === 'admin' || authed.subscriptionTier !== 'free')
      );

      // Check authoritative admin chapter gating if linked to a stored chapter, plus free-sample flag
      const store = ensureStore();
      const storedMatch = store.chapters.find((c) => c.id === chapterId.trim());
      const effectiveFreeSample = storedMatch ? storedMatch.isFreeSample : Boolean(isFreeSample);

      if (!effectiveFreeSample && !hasPaidAccess) {
        res.status(403).json({
          error: 'This Pro chapter requires an active subscription. Upgrade to unlock full AI teaching.',
        });
        return;
      }

      const cleanClassLabel =
        typeof classLabel === 'string' && classLabel.trim() ? classLabel.trim().slice(0, 60) : 'Standard';
      const cleanSubject =
        typeof subjectName === 'string' && subjectName.trim() ? subjectName.trim().slice(0, 100) : 'Subject';
      const topicList = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [];

      const normalizeDifficulty = (val: unknown): 'Easy' | 'Medium' | 'Board-Hard' => {
        const s = String(val || '').toLowerCase();
        if (s.includes('easy')) return 'Easy';
        if (s.includes('hard') || s.includes('board')) return 'Board-Hard';
        return 'Medium';
      };

      const includeSynonymsAntonyms = isEnglishOrAssameseMilSubject(
        cleanSubject,
        chapterId.trim()
      );
      const isEnglishSubjectStrict = isEnglishSubjectOnly(cleanSubject, chapterId.trim());
      const isMath = isMathSubject(cleanSubject, chapterId.trim());

      const fallbackInput = {
        chapterId: chapterId.trim(),
        chapterTitle: chapterTitle.trim(),
        briefOverview: storedMatch?.notes?.overview,
        subtopics: topicList,
        track: selectedTrack,
        classLabel: cleanClassLabel,
        subjectName: cleanSubject,
        language: selectedLang as LanguageCode,
        author: typeof author === 'string' ? author.trim().slice(0, 100) : '',
        pageNumber: typeof pageNumber === 'number' && Number.isFinite(pageNumber) ? pageNumber : undefined,
        textbookTitle: typeof textbookTitle === 'string' ? textbookTitle.trim().slice(0, 140) : '',
      };
      fallbackInputForError = fallbackInput;

      const lessonCacheKey = `${chapterId.trim()}::${selectedLang}`;
      const existingCached = store.generatedLessons[lessonCacheKey];
      if (
        !forceRefresh &&
        existingCached &&
        Array.isArray(existingCached.stepByStepExplanation) &&
        existingCached.stepByStepExplanation.length > 0 &&
        Array.isArray(existingCached.conceptQuestions) &&
        existingCached.conceptQuestions.length > 0 &&
        Array.isArray(existingCached.statementQuestions) &&
        existingCached.statementQuestions.length > 0 &&
        Array.isArray(existingCached.wordMeanings) &&
        existingCached.wordMeanings.length > 0
      ) {
        const hydratedCached = hydrateTeachingLessonWithFallback(existingCached, fallbackInput);
        res.json({ lesson: hydratedCached, cached: true });
        return;
      }

      const cleanAuthor =
        typeof author === 'string' && author.trim() ? author.trim().slice(0, 100) : '';
      const cleanTextbook =
        typeof textbookTitle === 'string' && textbookTitle.trim()
          ? textbookTitle.trim().slice(0, 140)
          : '';
      const cleanPage =
        typeof pageNumber === 'number' && Number.isFinite(pageNumber) && pageNumber > 0
          ? `Page ${pageNumber}`
          : '';

      const wordMeaningsPromptBlock = includeSynonymsAntonyms
        ? isEnglishSubjectStrict
          ? `2. wordMeanings (8–10 items): Medium-Wise Word Meanings (শব্দাৰ্থ / Key English Vocabulary) covering important textbook English words for this English chapter. For EACH item include:
   - term (the exact English word from the chapter)
   - englishWord (same clear English word)
   - meaning (accurate meaning in ${targetLanguageName}, e.g., অসমীয়া অৰ্থ when Assamese)
   - antonym (STRICTLY IN ENGLISH ONLY — e.g., "Doubt, Disbelief, Distrust"; NEVER Assamese/Hindi/Bangla words)
   - synonym (STRICTLY IN ENGLISH ONLY — e.g., "Trust, Belief, Confidence"; NEVER Assamese/Hindi/Bangla words)
   - usageContext (short textbook line or real usage)
   - examImportant (boolean: true for top 4 high-yield words)`
          : `2. wordMeanings (8–10 items): Medium-Wise Word Meanings (শব্দাৰ্থ / Key Vocabulary) covering important textbook words and exam keywords for this ${cleanSubject} chapter. For EACH item include:
   - term (primary word in ${targetLanguageName} or textbook word)
   - englishWord (clear English word/term)
   - meaning (accurate meaning in ${targetLanguageName}, e.g., অসমীয়া অৰ্থ when Assamese)
   - antonym (বিপৰীত শব্দ / antonym in ${targetLanguageName} or standard subject opposite)
   - synonym (সমার্থক শব্দ / synonym in ${targetLanguageName} or related equivalent)
   - usageContext (short textbook line or real usage)
   - examImportant (boolean: true for top 4 high-yield words)`
        : `2. wordMeanings (8–10 items): Medium-Wise Word Meanings / Key Terms (শব্দাৰ্থ) covering ONLY essential chapter/topic terminology, technical/vocational concepts, and exam keywords needed to understand this unit. Do NOT include synonyms or antonyms. For EACH item include ONLY:
   - term (primary term in ${targetLanguageName} or textbook term)
   - englishWord (clear English word/technical term)
   - meaning (accurate meaning/definition in ${targetLanguageName}, e.g., অসমীয়া অৰ্থ when Assamese)
   - usageContext (short textbook line, formula context, or real usage)
   - examImportant (boolean: true for top 4 high-yield terms)`;

      const wordMeaningProperties = includeSynonymsAntonyms
        ? {
            id: { type: Type.STRING },
            term: { type: Type.STRING },
            englishWord: { type: Type.STRING },
            meaning: { type: Type.STRING },
            antonym: { type: Type.STRING },
            synonym: { type: Type.STRING },
            usageContext: { type: Type.STRING },
            examImportant: { type: Type.BOOLEAN },
          }
        : {
            id: { type: Type.STRING },
            term: { type: Type.STRING },
            englishWord: { type: Type.STRING },
            meaning: { type: Type.STRING },
            usageContext: { type: Type.STRING },
            examImportant: { type: Type.BOOLEAN },
          };

      const wordMeaningRequired = includeSynonymsAntonyms
        ? ['id', 'term', 'englishWord', 'meaning', 'antonym', 'synonym', 'usageContext', 'examImportant']
        : ['id', 'term', 'englishWord', 'meaning', 'usageContext', 'examImportant'];

      const answerLogicSchema = {
        type: Type.OBJECT,
        properties: {
          whatQuestionAsks: { type: Type.STRING },
          requiredKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          howAnswerIsFramed: { type: Type.STRING },
        },
        required: ['whatQuestionAsks', 'requiredKeyPoints', 'howAnswerIsFramed'],
      };

      const mathStepsSchema = {
        type: Type.OBJECT,
        properties: {
          given: { type: Type.STRING },
          formulaOrRule: { type: Type.STRING },
          stepByStepSolution: { type: Type.ARRAY, items: { type: Type.STRING } },
          units: { type: Type.STRING },
          finalAnswer: { type: Type.STRING },
          practiceProblem: { type: Type.STRING },
        },
        required: ['given', 'formulaOrRule', 'stepByStepSolution', 'finalAnswer'],
      };

      const mathMethodologyPrompt = isMath
        ? `\nMATHEMATICS METHODOLOGY RULE (STRICT): Because this is a Mathematics / Quantitative subject, you MUST include a structured "mathSteps" object in stepByStepExplanation items and numerical/problem Q&As containing:
  - given (exact given values/conditions)
  - formulaOrRule (theorem/formula/property used)
  - stepByStepSolution (clear line-by-line calculation flow, never skipping intermediate algebra/arithmetic)
  - units (appropriate units if applicable)
  - finalAnswer (highlighted exact answer)
  - practiceProblem (one extra board/exam practice question on the same pattern)`
        : '';

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Act as an inspiring, clear, expert Indian school, vocational & competitive exam mentor creating a Voice-Narrated Video Slideshow + Full Study Guide strictly from the official reference textbook/syllabus.
Teach the following chapter/poem/unit completely in ${targetLanguageName} covering BOTH সূচীপত্ৰ (full Syllabus concepts + simpleIntuition + Line-by-Line Explanations + Dates/Rules/Facts + ${
            includeSynonymsAntonyms
              ? 'Medium-Wise Word Meanings with Antonyms & Synonyms'
              : 'Medium-Wise Word Meanings / Key Terms without Synonyms or Antonyms'
          }) AND অনুশীলনী (complete 100% Board-Exam-Ready Exercise Q&A with self-guided Answer Understanding "answerLogic"):
- Exam Track: ${selectedTrack}
- Class / Stage: ${cleanClassLabel}
- Subject: ${cleanSubject}
${cleanTextbook ? `- Reference Textbook: ${cleanTextbook}\n` : ''}- Chapter / Unit Title: ${chapterTitle.trim()}
${cleanAuthor ? `- Author / Poet: ${cleanAuthor}\n` : ''}${cleanPage ? `- Textbook Reference: ${cleanPage}\n` : ''}- Key Subtopics: ${topicList.length > 0 ? topicList.join(', ') : 'Core textbook concepts'}

STRICT GROUNDING & CLARITY RULE: Base every word meaning, simple intuition, step-by-step teaching section, date/rule/formula, example, and exercise (অনুশীলনী) answer strictly on the official ${selectedTrack} ${cleanClassLabel} ${cleanSubject}${cleanTextbook ? ` (${cleanTextbook})` : ''} syllabus. Start each concept with a simple, relatable real-world intuition ("simpleIntuition") before formal rules. Never leave any part as a shallow stub.${mathMethodologyPrompt}
VISUAL & DIAGRAM RULE (GEOGRAPHY + STEM): Whenever teaching Geography (landforms, fold/block mountains, valleys, river courses/meanders/deltas, Earth interior layers, tectonic plates, rock cycle, soil horizons, monsoon/wind/climate circulation, Assam/North-East/India map locations, and resource distribution) or Mathematics, Physics, Chemistry, and Biology, include crisp, concrete diagram labels, directional flows, and key physical/map reference points directly inside stepByStepExplanation, lineByLineHighlights, and boardExamTips so the Slideshow & Whiteboard can draw synchronized schematics.

REQUIREMENTS:
1. teacherIntro: Warm, clear lesson introduction welcoming the student to this Voice-Narrated Slideshow unit${cleanAuthor ? ` by ${cleanAuthor}` : ''} (do NOT mention any fictional teacher character name).
${wordMeaningsPromptBlock}
3. datesRulesAndFacts (5–6 items): Crucial dates, historical milestones, scientific laws, trade safety rules, or key board facts students must memorize.
4. lineByLineHighlights (4–5 items): Thorough line-by-line / section-wise explanations (stanza-by-stanza meaning for poetry/prose, derivation/theorem flow for STEM, or step-by-step SOPs for Vocational subjects).
5. boardExamTips (4 items): Practical presentation, diagram, formula, and keyword tips examiners look for to award 100% marks.
6. stepByStepExplanation (5 sections): Progressive deep teaching sections covering the entire সূচীপত্ৰ thoroughly, each having heading, simpleIntuition (everyday relatable hook), and rich multi-sentence explanation${isMath ? ', plus mathSteps' : ''}.
7. realLifeExamples (3–4 items): Relatable Indian/Assam/everyday practical examples illustrating the concepts.
8. keyDefinitionsAndFormulas (5–6 items): Key definitions, theorems, trade rules, or formulas (keep formulas and English technical terms in parentheses if writing in Assamese, Hindi, or Bangla).
9. অনুশীলনী (Exercise) 100% Board-Exam-Ready Q&A Bank: 3 questions of 2 Marks (qa2Marks), 3 questions of 3 Marks (qa3Marks), and 3 questions of 4 Marks (qa4Marks). Format EVERY answer point-wise/structured for 100% full marks (conclusion, keyPoints, examTip, difficulty, topicTag) AND include "answerLogic" ({ whatQuestionAsks, requiredKeyPoints[], howAnswerIsFramed }) explaining HOW a student understands what the question asks and frames the answer independently!
10. অনুশীলনী (Exercise) 5 MCQs with 4 options each, correctIndex (0–3), explanation, distractorNote, difficulty, topicTag, and "answerLogic".
11. অনুশীলনী (Exercise) 4 Concept-Based Questions testing deep "why/how" understanding and real-world/exam application, each with question, corePrinciple, answer, examApplication, difficulty, topicTag, and "answerLogic".
12. অনুশীলনী (Exercise) 4 Statement-Based Questions (include "Statement I & II", "Assertion-Reason", and "Multi-Statement" true/false analysis) with 4 options each, correctIndex (0–3), statements[], stepByStepExplanation, difficulty, topicTag, and "answerLogic".`,
        config: {
          systemInstruction: `You are আমাৰ সপোন (Amar Sapon) Digital Classroom Mentor. Produce thorough, student-friendly, board-exam 100%-marks-ready teaching lessons with complete সূচীপত্ৰ explanations, ${
            includeSynonymsAntonyms
              ? 'medium-accurate Word Meanings (Word + Meaning + বিপৰীত শব্দ + সমার্থক শব্দ)'
              : 'medium-accurate Word Meanings & Key Terms (শব্দাৰ্থ) ONLY — strictly WITHOUT synonyms or antonyms'
          }, structured Exercise Q&A, and self-guided "answerLogic" in strict JSON. Every prose field MUST be written in ${targetLanguageName}.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              teacherIntro: { type: Type.STRING },
              wordMeanings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: wordMeaningProperties,
                  required: wordMeaningRequired,
                },
              },
              datesRulesAndFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
              lineByLineHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              boardExamTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              stepByStepExplanation: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    simpleIntuition: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    ...(isMath ? { mathSteps: mathStepsSchema } : {}),
                  },
                  required: isMath
                    ? ['heading', 'simpleIntuition', 'explanation', 'mathSteps']
                    : ['heading', 'simpleIntuition', 'explanation'],
                },
              },
              realLifeExamples: { type: Type.ARRAY, items: { type: Type.STRING } },
              keyDefinitionsAndFormulas: { type: Type.ARRAY, items: { type: Type.STRING } },
              qa2Marks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    conclusion: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    examTip: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicSchema,
                    ...(isMath ? { mathSteps: mathStepsSchema } : {}),
                  },
                  required: [
                    'id',
                    'question',
                    'answer',
                    'conclusion',
                    'keyPoints',
                    'examTip',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              qa3Marks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    conclusion: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    examTip: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicSchema,
                    ...(isMath ? { mathSteps: mathStepsSchema } : {}),
                  },
                  required: [
                    'id',
                    'question',
                    'answer',
                    'conclusion',
                    'keyPoints',
                    'examTip',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              qa4Marks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    conclusion: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    examTip: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicSchema,
                    ...(isMath ? { mathSteps: mathStepsSchema } : {}),
                  },
                  required: [
                    'id',
                    'question',
                    'answer',
                    'conclusion',
                    'keyPoints',
                    'examTip',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              mcqs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    distractorNote: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicSchema,
                    ...(isMath ? { mathSteps: mathStepsSchema } : {}),
                  },
                  required: [
                    'id',
                    'question',
                    'options',
                    'correctIndex',
                    'explanation',
                    'distractorNote',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              conceptQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    corePrinciple: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    examApplication: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicSchema,
                    ...(isMath ? { mathSteps: mathStepsSchema } : {}),
                  },
                  required: [
                    'id',
                    'question',
                    'corePrinciple',
                    'answer',
                    'examApplication',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              statementQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    style: { type: Type.STRING },
                    leadQuestion: { type: Type.STRING },
                    statements: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          text: { type: Type.STRING },
                          isTrue: { type: Type.BOOLEAN },
                          verification: { type: Type.STRING },
                        },
                        required: ['label', 'text', 'isTrue', 'verification'],
                      },
                    },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    stepByStepExplanation: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicSchema,
                  },
                  required: [
                    'id',
                    'style',
                    'leadQuestion',
                    'statements',
                    'options',
                    'correctIndex',
                    'stepByStepExplanation',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
            },
            required: [
              'teacherIntro',
              'wordMeanings',
              'datesRulesAndFacts',
              'lineByLineHighlights',
              'boardExamTips',
              'stepByStepExplanation',
              'realLifeExamples',
              'keyDefinitionsAndFormulas',
              'qa2Marks',
              'qa3Marks',
              'qa4Marks',
              'mcqs',
              'conceptQuestions',
              'statementQuestions',
            ],
          },
        },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as Omit<
        AITeachingLesson,
        'chapterId' | 'chapterTitle' | 'subject' | 'track' | 'classLabel' | 'languageName'
      >;

      const normalizeStyle = (val: unknown): 'Statement I & II' | 'Assertion-Reason' | 'Multi-Statement' => {
        const s = String(val || '');
        if (s.toLowerCase().includes('assertion')) return 'Assertion-Reason';
        if (s.toLowerCase().includes('multi')) return 'Multi-Statement';
        return 'Statement I & II';
      };

      const defaultTopicTag = topicList[0] || chapterTitle.trim();

      const rawLesson: AITeachingLesson = {
        chapterId: chapterId.trim(),
        chapterTitle: chapterTitle.trim(),
        subject: cleanSubject,
        track: selectedTrack,
        classLabel: cleanClassLabel,
        languageName: targetLanguageName,
        teacherIntro: parsed.teacherIntro || '',
        wordMeanings: (Array.isArray(parsed.wordMeanings) ? parsed.wordMeanings : []).map(
          (wm, i) => ({
            id: wm.id || `${chapterId}-wm-${i + 1}`,
            term: String(wm.term || '').trim(),
            englishWord: wm.englishWord ? String(wm.englishWord).trim() : '',
            meaning: String(wm.meaning || '').trim(),
            ...(includeSynonymsAntonyms
              ? {
                  antonym: wm.antonym ? String(wm.antonym).trim() : '',
                  synonym: wm.synonym ? String(wm.synonym).trim() : '',
                }
              : {}),
            usageContext: String(wm.usageContext || '').trim(),
            examImportant: Boolean(wm.examImportant),
          })
        ),
        datesRulesAndFacts: Array.isArray(parsed.datesRulesAndFacts)
          ? parsed.datesRulesAndFacts.map((d) => String(d).trim()).filter(Boolean)
          : [],
        lineByLineHighlights: Array.isArray(parsed.lineByLineHighlights)
          ? parsed.lineByLineHighlights.map((l) => String(l).trim()).filter(Boolean)
          : [],
        boardExamTips: Array.isArray(parsed.boardExamTips)
          ? parsed.boardExamTips.map((t) => String(t).trim()).filter(Boolean)
          : [],
        stepByStepExplanation: Array.isArray(parsed.stepByStepExplanation)
          ? parsed.stepByStepExplanation
          : [],
        realLifeExamples: Array.isArray(parsed.realLifeExamples) ? parsed.realLifeExamples : [],
        keyDefinitionsAndFormulas: Array.isArray(parsed.keyDefinitionsAndFormulas)
          ? parsed.keyDefinitionsAndFormulas
          : [],
        qa2Marks: (Array.isArray(parsed.qa2Marks) ? parsed.qa2Marks : []).map((q, i) => ({
          id: q.id || `${chapterId}-2m-${i + 1}`,
          marks: 2 as const,
          question: q.question,
          answer: q.answer,
          conclusion: q.conclusion ? String(q.conclusion).trim() : '',
          keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
          examTip: q.examTip ? String(q.examTip).trim() : '',
          difficulty: normalizeDifficulty(q.difficulty),
          topicTag: q.topicTag ? String(q.topicTag).trim() : defaultTopicTag,
          answerLogic: q.answerLogic,
          ...(q.mathSteps ? { mathSteps: q.mathSteps } : {}),
        })),
        qa3Marks: (Array.isArray(parsed.qa3Marks) ? parsed.qa3Marks : []).map((q, i) => ({
          id: q.id || `${chapterId}-3m-${i + 1}`,
          marks: 3 as const,
          question: q.question,
          answer: q.answer,
          conclusion: q.conclusion ? String(q.conclusion).trim() : '',
          keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
          examTip: q.examTip ? String(q.examTip).trim() : '',
          difficulty: normalizeDifficulty(q.difficulty),
          topicTag: q.topicTag ? String(q.topicTag).trim() : defaultTopicTag,
          answerLogic: q.answerLogic,
          ...(q.mathSteps ? { mathSteps: q.mathSteps } : {}),
        })),
        qa4Marks: (Array.isArray(parsed.qa4Marks) ? parsed.qa4Marks : []).map((q, i) => ({
          id: q.id || `${chapterId}-4m-${i + 1}`,
          marks: 4 as const,
          question: q.question,
          answer: q.answer,
          conclusion: q.conclusion ? String(q.conclusion).trim() : '',
          keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
          examTip: q.examTip ? String(q.examTip).trim() : '',
          difficulty: normalizeDifficulty(q.difficulty),
          topicTag: q.topicTag ? String(q.topicTag).trim() : defaultTopicTag,
          answerLogic: q.answerLogic,
          ...(q.mathSteps ? { mathSteps: q.mathSteps } : {}),
        })),
        mcqs: (Array.isArray(parsed.mcqs) ? parsed.mcqs : []).map((m, i) => ({
          id: m.id || `${chapterId}-mcq-${i + 1}`,
          question: m.question,
          options: Array.isArray(m.options) ? m.options.slice(0, 4) : [],
          correctIndex: Number.isInteger(m.correctIndex) ? m.correctIndex : 0,
          explanation: m.explanation || '',
          distractorNote: m.distractorNote || '',
          difficulty: normalizeDifficulty(m.difficulty),
          topicTag: m.topicTag ? String(m.topicTag).trim() : defaultTopicTag,
          answerLogic: m.answerLogic,
          ...(m.mathSteps ? { mathSteps: m.mathSteps } : {}),
        })),
        conceptQuestions: (Array.isArray(parsed.conceptQuestions) ? parsed.conceptQuestions : []).map(
          (cq, i) => ({
            id: cq.id || `${chapterId}-con-${i + 1}`,
            question: cq.question,
            corePrinciple: cq.corePrinciple || '',
            answer: cq.answer || '',
            examApplication: cq.examApplication || '',
            difficulty: normalizeDifficulty(cq.difficulty),
            topicTag: cq.topicTag ? String(cq.topicTag).trim() : defaultTopicTag,
            answerLogic: cq.answerLogic,
            ...(cq.mathSteps ? { mathSteps: cq.mathSteps } : {}),
          })
        ),
        statementQuestions: (Array.isArray(parsed.statementQuestions) ? parsed.statementQuestions : []).map(
          (sq, i) => ({
            id: sq.id || `${chapterId}-stmt-${i + 1}`,
            style: normalizeStyle(sq.style),
            leadQuestion: sq.leadQuestion || '',
            statements: Array.isArray(sq.statements) ? sq.statements : [],
            options: Array.isArray(sq.options) ? sq.options.slice(0, 4) : [],
            correctIndex: Number.isInteger(sq.correctIndex) ? sq.correctIndex : 0,
            stepByStepExplanation: sq.stepByStepExplanation || '',
            difficulty: normalizeDifficulty(sq.difficulty),
            topicTag: sq.topicTag ? String(sq.topicTag).trim() : defaultTopicTag,
            answerLogic: sq.answerLogic,
          })
        ),
      };

      const lesson = hydrateTeachingLessonWithFallback(rawLesson, fallbackInput);
      store.generatedLessons[lessonCacheKey] = lesson;
      saveStore(store);
      res.json({ lesson, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Failed to generate AI teaching lesson.'
      );
      if (fallbackInputForError) {
        console.warn('Teach chapter AI unavailable, serving rich syllabus fallback:', message);
        const fallbackLesson = hydrateTeachingLessonWithFallback(
          buildLocalFallbackTeachingLesson(fallbackInputForError),
          fallbackInputForError
        );
        res.json({ lesson: fallbackLesson, cached: false, fallback: true });
        return;
      }
      console.error('Teach chapter AI error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  async function generateLessonViaAiForScheduler(params: {
    chapter: SyllabusChapter;
    language: LanguageCode;
  }): Promise<AITeachingLesson | null> {
    const store = ensureStore();
    const lessonCacheKey = `${params.chapter.id}::${params.language}`;
    const fallbackInput = {
      chapterId: params.chapter.id,
      chapterTitle: params.chapter.title,
      briefOverview: params.chapter.notes.overview,
      subtopics: params.chapter.topics.map((t) => t.title),
      track: params.chapter.track,
      classLabel: params.chapter.classOrLevel,
      subjectName: params.chapter.subject,
      language: params.language,
    };
    const existing = store.generatedLessons[lessonKeySafe(lessonCacheKey)];
    if (
      existing &&
      Array.isArray(existing.stepByStepExplanation) &&
      existing.stepByStepExplanation.length > 0 &&
      existing.teacherIntro?.trim()
    ) {
      return hydrateTeachingLessonWithFallback(existing, fallbackInput);
    }

    const targetLanguageName = LANGUAGE_NAMES[params.language] || 'Assamese (অসমীয়া)';
    const includeSynonymsAntonyms = isEnglishOrAssameseMilSubject(
      params.chapter.subject,
      params.chapter.id
    );
    const englishStrict = isEnglishSubjectOnly(params.chapter.subject, params.chapter.id);
    const topicList = params.chapter.topics.map((t) => t.title).slice(0, 8);
    try {
      const ai = getGeminiClient();

      const resp = await generateContentWithRetryAndFallback(
      ai,
      TEXT_MODEL_FALLBACK_CHAIN,
      (model) => ({
        model,
        contents: `Generate a complete classroom teaching lesson in ${targetLanguageName} covering BOTH সূচীপত্ৰ (stepByStepExplanation, keyDefinitionsAndFormulas, datesRulesAndFacts, lineByLineHighlights, wordMeanings) AND অনুশীলনী (mcqs, conceptQuestions, statementQuestions, qa2Marks, qa3Marks, qa4Marks) for:
- Track: ${params.chapter.track}
- Class: ${params.chapter.classOrLevel}
- Subject: ${params.chapter.subject}
- Chapter Title: ${params.chapter.title}
- Subtopics: ${topicList.join(', ') || params.chapter.notes.overview}
- Notes Overview: ${params.chapter.notes.overview}
Keep it clear, classroom-ready, exam-focused${
          includeSynonymsAntonyms
            ? englishStrict
              ? ', with wordMeanings having meaning in ' + targetLanguageName + ' and synonym/antonym STRICTLY in English words only'
              : ', including Synonyms & Antonyms in wordMeanings'
            : ', WITHOUT synonyms or antonyms in wordMeanings'
        }.`,
        config: {
          systemInstruction: `You are আমাৰ সপোন Classroom Mentor. Write all prose strictly in ${targetLanguageName} as clean JSON. Never include any fictional teacher or person name (such as Anamika, Deepali, Sir, Ma'am, or Baideo).`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              teacherIntro: { type: Type.STRING },
              wordMeanings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    term: { type: Type.STRING },
                    englishWord: { type: Type.STRING },
                    meaning: { type: Type.STRING },
                    usageContext: { type: Type.STRING },
                    examImportant: { type: Type.BOOLEAN },
                    ...(includeSynonymsAntonyms
                      ? { antonym: { type: Type.STRING }, synonym: { type: Type.STRING } }
                      : {}),
                  },
                  required: ['id', 'term', 'meaning', 'usageContext', 'examImportant'],
                },
              },
              datesRulesAndFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
              lineByLineHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              boardExamTips: { type: Type.ARRAY, items: { type: Type.STRING } },
              stepByStepExplanation: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['heading', 'explanation'],
                },
              },
              realLifeExamples: { type: Type.ARRAY, items: { type: Type.STRING } },
              keyDefinitionsAndFormulas: { type: Type.ARRAY, items: { type: Type.STRING } },
              qa2Marks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['id', 'question', 'answer', 'keyPoints'],
                },
              },
              qa3Marks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['id', 'question', 'answer', 'keyPoints'],
                },
              },
              qa4Marks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['id', 'question', 'answer', 'keyPoints'],
                },
              },
              mcqs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
                },
              },
              conceptQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    corePrinciple: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    examApplication: { type: Type.STRING },
                  },
                  required: ['id', 'question', 'corePrinciple', 'answer', 'examApplication'],
                },
              },
              statementQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    style: { type: Type.STRING },
                    leadQuestion: { type: Type.STRING },
                    statements: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          text: { type: Type.STRING },
                          isTrue: { type: Type.BOOLEAN },
                          verification: { type: Type.STRING },
                        },
                        required: ['label', 'text', 'isTrue', 'verification'],
                      },
                    },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    stepByStepExplanation: { type: Type.STRING },
                  },
                  required: ['id', 'style', 'leadQuestion', 'statements', 'options', 'correctIndex', 'stepByStepExplanation'],
                },
              },
            },
            required: [
              'teacherIntro',
              'wordMeanings',
              'stepByStepExplanation',
              'keyDefinitionsAndFormulas',
              'qa2Marks',
              'mcqs',
            ],
          },
        },
      }),
      { maxPrimaryRetries: 1, maxFallbackRetries: 1 }
    );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as Partial<AITeachingLesson>;
      const rawLesson: Partial<AITeachingLesson> = {
        chapterId: params.chapter.id,
        chapterTitle: params.chapter.title,
        subject: params.chapter.subject,
        track: params.chapter.track,
        classLabel: params.chapter.classOrLevel,
        languageName: targetLanguageName,
        teacherIntro: parsed.teacherIntro || params.chapter.notes.overview,
        wordMeanings: Array.isArray(parsed.wordMeanings) ? parsed.wordMeanings : [],
        datesRulesAndFacts: Array.isArray(parsed.datesRulesAndFacts) ? parsed.datesRulesAndFacts : [],
        lineByLineHighlights: Array.isArray(parsed.lineByLineHighlights)
          ? parsed.lineByLineHighlights
          : [],
        boardExamTips: Array.isArray(parsed.boardExamTips) ? parsed.boardExamTips : [],
        stepByStepExplanation: Array.isArray(parsed.stepByStepExplanation)
          ? parsed.stepByStepExplanation
          : [],
        realLifeExamples: Array.isArray(parsed.realLifeExamples) ? parsed.realLifeExamples : [],
        keyDefinitionsAndFormulas: Array.isArray(parsed.keyDefinitionsAndFormulas)
          ? parsed.keyDefinitionsAndFormulas
          : params.chapter.notes.formulasAndRules,
        qa2Marks: (Array.isArray(parsed.qa2Marks) ? parsed.qa2Marks : []).map((q, i) => ({
          ...q,
          id: q.id || `${params.chapter.id}-2m-${i + 1}`,
          marks: 2 as const,
          keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
        })),
        qa3Marks: (Array.isArray(parsed.qa3Marks) ? parsed.qa3Marks : []).map((q, i) => ({
          ...q,
          id: q.id || `${params.chapter.id}-3m-${i + 1}`,
          marks: 3 as const,
          keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
        })),
        qa4Marks: (Array.isArray(parsed.qa4Marks) ? parsed.qa4Marks : []).map((q, i) => ({
          ...q,
          id: q.id || `${params.chapter.id}-4m-${i + 1}`,
          marks: 4 as const,
          keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
        })),
        mcqs: Array.isArray(parsed.mcqs) ? parsed.mcqs : params.chapter.mcqs,
        conceptQuestions: Array.isArray(parsed.conceptQuestions) ? parsed.conceptQuestions : [],
        statementQuestions: Array.isArray(parsed.statementQuestions) ? parsed.statementQuestions : [],
      };

      const lesson = hydrateTeachingLessonWithFallback(rawLesson, fallbackInput);
      const latestStore = ensureStore();
      latestStore.generatedLessons[lessonCacheKey] = lesson;
      saveStore(latestStore);
      return lesson;
    } catch {
      const fallbackLesson = buildLocalFallbackTeachingLesson(fallbackInput);
      const latestStore = ensureStore();
      latestStore.generatedLessons[lessonCacheKey] = fallbackLesson;
      saveStore(latestStore);
      return fallbackLesson;
    }
  }

  function lessonKeySafe(key: string): string {
    return key.trim();
  }

  let hourlySyncInFlight = false;

  async function runHourlyAssameseSync(options?: {
    chapterId?: string;
    language?: LanguageCode;
    maxTargets?: number;
    maxClipsPerChapter?: number;
  }): Promise<AutoSyncSchedulerState> {
    const startMs = Date.now();
    const storeSnapshot = ensureStore();
    const currentState = storeSnapshot.autoSyncState || createDefaultAutoSyncState();
    if (hourlySyncInFlight) {
      return currentState;
    }

    hourlySyncInFlight = true;
    const targetLang: LanguageCode = options?.language || 'as';
    currentState.isRunning = true;
    currentState.lastSummary = 'Syncing Assamese voice narration & Recorded Video chapters...';
    storeSnapshot.autoSyncState = currentState;
    saveStore(storeSnapshot);

    const progressEntries: AutoSyncChapterProgress[] = [];
    let generatedClipsTotal = 0;

    try {
      const store = ensureStore();
      let targets: SyllabusChapter[] = [];
      if (options?.chapterId) {
        const match = store.chapters.find((c) => c.id === options.chapterId);
        if (match) targets = [match];
      } else {
        const prioritized = [
          ...store.chapters.filter((c) => c.isFreeSample),
          ...store.chapters.filter((c) => !c.isFreeSample),
        ];
        // Pick chapters that do not yet have pregenerated clips first, then rotate
        const pregenMap = store.pregeneratedChapterAudio || {};
        const notReadyYet = prioritized.filter(
          (c) => !Array.isArray(pregenMap[`${c.id}::${targetLang}`]) || pregenMap[`${c.id}::${targetLang}`].length === 0
        );
        const pool = notReadyYet.length > 0 ? notReadyYet : prioritized;
        targets = pool.slice(0, options?.maxTargets ?? 2);
      }

      for (const chapter of targets) {
        try {
          const lesson = await generateLessonViaAiForScheduler({
            chapter,
            language: targetLang,
          });
          if (!lesson) continue;

          const speechChunks = extractAssameseLessonChunks(
            lesson,
            options?.maxClipsPerChapter ?? 6
          );
          const audioIds: string[] = [];
          let chapterDurationSec = 0;

          let quotaPaused = false;
          for (const chunkText of speechChunks) {
            if (ttsUpstreamCooldownUntil > Date.now()) {
              quotaPaused = true;
              break;
            }
            try {
              const clip = await synthesizeOrGetCachedVoiceClip({
                text: chunkText,
                language: targetLang,
                voiceGender: 'female',
                teacherName: 'Amar Sapon Voice Narrator',
                chapterId: chapter.id,
                lessonId: `${chapter.id}::${targetLang}`,
                isBackgroundWarmup: true,
              });
              audioIds.push(clip.audioId);
              chapterDurationSec += clip.durationSeconds || 0;
              if (!clip.cached) {
                generatedClipsTotal += 1;
                await waitMs(1200);
              }
            } catch (clipErr) {
              const clipStatus = (clipErr as { status?: number })?.status;
              if (clipStatus === 429 || clipStatus === 503 || ttsUpstreamCooldownUntil > Date.now()) {
                quotaPaused = true;
                break;
              }
            }
          }
          if (quotaPaused && audioIds.length === 0) {
            break;
          }

          const updatedStore = ensureStore();
          const map = updatedStore.pregeneratedChapterAudio || {};
          map[`${chapter.id}::${targetLang}`] = audioIds;
          updatedStore.pregeneratedChapterAudio = map;
          saveStore(updatedStore);

          progressEntries.push({
            chapterId: chapter.id,
            title: chapter.title,
            language: targetLang,
            lessonReady: true,
            audioClipsReady: audioIds.length,
            totalDurationSeconds: Number(chapterDurationSec.toFixed(2)),
            syncedAt: new Date().toISOString(),
          });
        } catch (chapErr) {
          console.warn('Auto-sync chapter warning:', chapter.id, chapErr);
        }
      }

      const finalStore = ensureStore();
      const finishedAt = Date.now();
      const asLessonsCount = Object.keys(finalStore.generatedLessons || {}).filter((k) =>
        k.endsWith('::as')
      ).length;
      const totalReadyClips = Object.values(finalStore.voiceAssets || {}).filter(
        (a) => a.status === 'ready'
      ).length;

      const prevRecent = (finalStore.autoSyncState?.recentChapters || []).filter(
        (r) => !progressEntries.some((p) => p.chapterId === r.chapterId && p.language === r.language)
      );

      const nextState: AutoSyncSchedulerState = {
        enabled: finalStore.voiceConfig?.autoSyncEnabled !== false,
        isRunning: false,
        intervalMs: AUTO_SYNC_INTERVAL_MS,
        lastRunAt: new Date(finishedAt).toISOString(),
        nextRunAt: new Date(finishedAt + AUTO_SYNC_INTERVAL_MS).toISOString(),
        lastDurationMs: finishedAt - startMs,
        lastSummary:
          progressEntries.length > 0
            ? `Synced ${progressEntries.length} chapter(s) & ${generatedClipsTotal} new voice clips.`
            : 'All scheduled Assamese lessons & audio clips are already up to date.',
        generatedLessonsCount: asLessonsCount,
        generatedAudioClipsCount: totalReadyClips,
        recentChapters: [...progressEntries, ...prevRecent].slice(0, 12),
      };

      finalStore.autoSyncState = nextState;
      saveStore(finalStore);
      return nextState;
    } finally {
      hourlySyncInFlight = false;
    }
  }

  app.post('/api/ai/generate-practice-set', async (req: Request, res: Response) => {
    try {
      const {
        chapterId,
        chapterTitle,
        author,
        track,
        classLabel,
        subjectName,
        subtopics,
        focusTopic,
        isFreeSample,
        language,
      } = req.body ?? {};

      const selectedTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';

      if (
        typeof chapterId !== 'string' ||
        chapterId.trim().length < 2 ||
        typeof chapterTitle !== 'string' ||
        chapterTitle.trim().length < 2
      ) {
        res.status(400).json({ error: 'Chapter ID and title are required.' });
        return;
      }

      const authed = getAuthenticatedUser(req);
      const hasPaidAccess = Boolean(
        authed && (authed.role === 'admin' || authed.subscriptionTier !== 'free')
      );
      const store = ensureStore();
      const storedMatch = store.chapters.find((c) => c.id === chapterId.trim());
      const effectiveFreeSample = storedMatch ? storedMatch.isFreeSample : Boolean(isFreeSample);

      if (!effectiveFreeSample && !hasPaidAccess) {
        res.status(403).json({
          error: 'This Pro chapter requires an active subscription to generate practice sets.',
        });
        return;
      }

      const cleanFocus =
        typeof focusTopic === 'string' && focusTopic.trim()
          ? focusTopic.trim().slice(0, 140)
          : '';
      const topicList = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [];
      const defaultTopicTag = cleanFocus || topicList[0] || chapterTitle.trim();

      const cleanSubjectName = String(subjectName || 'Subject').slice(0, 100);
      const isMathPractice = isMathSubject(cleanSubjectName, chapterId.trim());
      const answerLogicPracticeSchema = {
        type: Type.OBJECT,
        properties: {
          whatQuestionAsks: { type: Type.STRING },
          requiredKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          howAnswerIsFramed: { type: Type.STRING },
        },
        required: ['whatQuestionAsks', 'requiredKeyPoints', 'howAnswerIsFramed'],
      };

      const cleanAuthor =
        typeof author === 'string' && author.trim() ? author.trim().slice(0, 100) : '';
      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Create a FRESH, exam-accurate practice set in ${targetLanguageName} for:
- Exam Track: ${selectedTrack}
- Class / Stage: ${String(classLabel || 'Standard').slice(0, 60)}
- Subject: ${cleanSubjectName}
- Chapter / Poem: ${chapterTitle.trim().slice(0, 180)}${cleanAuthor ? ` — ${cleanAuthor}` : ''}
${cleanFocus ? `- Specific Focus Topic: ${cleanFocus}` : `- Key Subtopics: ${topicList.join(', ')}`}

Generate:
1. 4 fresh MCQs (4 clear options each, correctIndex 0–3, explanation, distractorNote, difficulty: "Easy" | "Medium" | "Board-Hard", topicTag, and answerLogic).
2. 3 fresh Concept-Based Questions (corePrinciple, verified answer, examApplication, difficulty, topicTag, and answerLogic).
3. 3 fresh Statement-Based Questions (1 "Statement I & II", 1 "Assertion-Reason", 1 "Multi-Statement" true/false analysis, statements[], 4 options, correctIndex 0–3, stepByStepExplanation, difficulty, topicTag, and answerLogic).
${isMathPractice ? '\nBecause this is Mathematics, show clear Given, Formula/Rule, Step-by-Step calculation, Units, and Final Answer inside explanations/answers.' : ''}
Keep technical/scientific/exam terms clear (include English term in parentheses if writing in Assamese, Hindi, or Bangla).`,
        config: {
          systemInstruction:
            'You are আমাৰ সপোন (Amar Sapon) Exam Question Setter. Generate accurate, non-trivial, verified MCQs, Concept-Based Questions, and Statement-Based Questions with self-guided answerLogic.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mcqs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                    distractorNote: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicPracticeSchema,
                  },
                  required: [
                    'id',
                    'question',
                    'options',
                    'correctIndex',
                    'explanation',
                    'distractorNote',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              conceptQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    question: { type: Type.STRING },
                    corePrinciple: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    examApplication: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicPracticeSchema,
                  },
                  required: [
                    'id',
                    'question',
                    'corePrinciple',
                    'answer',
                    'examApplication',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
              statementQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    style: { type: Type.STRING },
                    leadQuestion: { type: Type.STRING },
                    statements: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          label: { type: Type.STRING },
                          text: { type: Type.STRING },
                          isTrue: { type: Type.BOOLEAN },
                          verification: { type: Type.STRING },
                        },
                        required: ['label', 'text', 'isTrue', 'verification'],
                      },
                    },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    stepByStepExplanation: { type: Type.STRING },
                    difficulty: { type: Type.STRING },
                    topicTag: { type: Type.STRING },
                    answerLogic: answerLogicPracticeSchema,
                  },
                  required: [
                    'id',
                    'style',
                    'leadQuestion',
                    'statements',
                    'options',
                    'correctIndex',
                    'stepByStepExplanation',
                    'difficulty',
                    'topicTag',
                    'answerLogic',
                  ],
                },
              },
            },
            required: ['mcqs', 'conceptQuestions', 'statementQuestions'],
          },
        },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as {
        mcqs?: AITeachingLesson['mcqs'];
        conceptQuestions?: AITeachingLesson['conceptQuestions'];
        statementQuestions?: AITeachingLesson['statementQuestions'];
      };

      const uid = crypto.randomUUID().slice(0, 6);
      const normalizeStyle = (val: unknown): 'Statement I & II' | 'Assertion-Reason' | 'Multi-Statement' => {
        const s = String(val || '');
        if (s.toLowerCase().includes('assertion')) return 'Assertion-Reason';
        if (s.toLowerCase().includes('multi')) return 'Multi-Statement';
        return 'Statement I & II';
      };
      const normalizeDiff = (val: unknown): 'Easy' | 'Medium' | 'Board-Hard' => {
        const s = String(val || '').toLowerCase();
        if (s.includes('easy')) return 'Easy';
        if (s.includes('hard') || s.includes('board')) return 'Board-Hard';
        return 'Medium';
      };
      const langTyped = (VALID_LANGS.has(selectedLang) ? selectedLang : 'as') as LanguageCode;

      res.json({
        mcqs: (Array.isArray(parsed.mcqs) ? parsed.mcqs : []).map((m, i) => {
          const tTag = m.topicTag ? String(m.topicTag).trim() : defaultTopicTag;
          return {
            id: `${chapterId}-mcq-${uid}-${i + 1}`,
            question: m.question,
            options: Array.isArray(m.options) ? m.options.slice(0, 4) : [],
            correctIndex: Number.isInteger(m.correctIndex) ? m.correctIndex : 0,
            explanation: m.explanation || '',
            distractorNote: m.distractorNote || '',
            difficulty: normalizeDiff(m.difficulty),
            topicTag: tTag,
            answerLogic:
              m.answerLogic ||
              buildAnswerLogicFallback('mcq', tTag, chapterTitle.trim(), cleanSubjectName, langTyped),
            ...(isMathPractice
              ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langTyped) }
              : {}),
          };
        }),
        conceptQuestions: (Array.isArray(parsed.conceptQuestions) ? parsed.conceptQuestions : []).map(
          (cq, i) => {
            const tTag = cq.topicTag ? String(cq.topicTag).trim() : defaultTopicTag;
            return {
              id: `${chapterId}-con-${uid}-${i + 1}`,
              question: cq.question,
              corePrinciple: cq.corePrinciple || '',
              answer: cq.answer || '',
              examApplication: cq.examApplication || '',
              difficulty: normalizeDiff(cq.difficulty),
              topicTag: tTag,
              answerLogic:
                cq.answerLogic ||
                buildAnswerLogicFallback('concept', tTag, chapterTitle.trim(), cleanSubjectName, langTyped),
              ...(isMathPractice
                ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langTyped) }
                : {}),
            };
          }
        ),
        statementQuestions: (Array.isArray(parsed.statementQuestions) ? parsed.statementQuestions : []).map(
          (sq, i) => {
            const tTag = sq.topicTag ? String(sq.topicTag).trim() : defaultTopicTag;
            return {
              id: `${chapterId}-stmt-${uid}-${i + 1}`,
              style: normalizeStyle(sq.style),
              leadQuestion: sq.leadQuestion || '',
              statements: Array.isArray(sq.statements) ? sq.statements : [],
              options: Array.isArray(sq.options) ? sq.options.slice(0, 4) : [],
              correctIndex: Number.isInteger(sq.correctIndex) ? sq.correctIndex : 0,
              stepByStepExplanation: sq.stepByStepExplanation || '',
              difficulty: normalizeDiff(sq.difficulty),
              topicTag: tTag,
              answerLogic:
                sq.answerLogic ||
                buildAnswerLogicFallback('statement', tTag, chapterTitle.trim(), cleanSubjectName, langTyped),
            };
          }
        ),
      });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Failed to generate practice set.'
      );
      console.error('Generate practice set AI error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/expand-qa', async (req: Request, res: Response) => {
    try {
      const {
        chapterId,
        chapterTitle,
        author,
        track,
        classLabel,
        subjectName,
        subtopics,
        questionType,
        difficulty,
        focusTopic,
        existingQuestions,
        batchNumber,
        isFreeSample,
        language,
      } = req.body ?? {};

      const selectedTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';

      if (
        typeof chapterId !== 'string' ||
        chapterId.trim().length < 2 ||
        chapterId.length > 100 ||
        typeof chapterTitle !== 'string' ||
        chapterTitle.trim().length < 2 ||
        chapterTitle.length > 180
      ) {
        res.status(400).json({ error: 'Chapter ID and title are required.' });
        return;
      }

      const VALID_Q_TYPES = new Set(['all', '2m', '3m', '4m', 'mcq', 'concept', 'statement']);
      const targetQType =
        typeof questionType === 'string' && VALID_Q_TYPES.has(questionType) ? questionType : 'all';

      const VALID_DIFF = new Set(['Mixed', 'Easy', 'Medium', 'Board-Hard']);
      const targetDifficulty =
        typeof difficulty === 'string' && VALID_DIFF.has(difficulty) ? difficulty : 'Mixed';

      const authed = getAuthenticatedUser(req);
      const hasPaidAccess = Boolean(
        authed && (authed.role === 'admin' || authed.subscriptionTier !== 'free')
      );
      const store = ensureStore();
      const storedMatch = store.chapters.find((c) => c.id === chapterId.trim());
      const effectiveFreeSample = storedMatch ? storedMatch.isFreeSample : Boolean(isFreeSample);

      if (!effectiveFreeSample && !hasPaidAccess) {
        res.status(403).json({
          error: 'This Pro chapter requires an active subscription to generate additional questions.',
        });
        return;
      }

      const cleanFocus =
        typeof focusTopic === 'string' && focusTopic.trim() ? focusTopic.trim().slice(0, 140) : '';
      const topicList = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [];
      const defaultTopicTag = cleanFocus || topicList[0] || chapterTitle.trim();
      const cleanAuthor =
        typeof author === 'string' && author.trim() ? author.trim().slice(0, 100) : '';
      const safeBatch =
        typeof batchNumber === 'number' && Number.isFinite(batchNumber) && batchNumber >= 1
          ? Math.min(100, Math.floor(batchNumber))
          : 1;

      const safeExisting = Array.isArray(existingQuestions)
        ? existingQuestions
            .slice(0, 30)
            .map((q) => String(q || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200))
            .filter(Boolean)
        : [];

      const countsSpec =
        targetQType === '2m'
          ? '4 fresh 2-Marks questions (qa2Marks), and empty arrays [] for qa3Marks, qa4Marks, mcqs, conceptQuestions, statementQuestions.'
          : targetQType === '3m'
            ? '4 fresh 3-Marks questions (qa3Marks), and empty arrays [] for qa2Marks, qa4Marks, mcqs, conceptQuestions, statementQuestions.'
            : targetQType === '4m'
              ? '3 fresh 4-Marks questions (qa4Marks), and empty arrays [] for qa2Marks, qa3Marks, mcqs, conceptQuestions, statementQuestions.'
              : targetQType === 'mcq'
                ? '6 fresh MCQs (mcqs), and empty arrays [] for qa2Marks, qa3Marks, qa4Marks, conceptQuestions, statementQuestions.'
                : targetQType === 'concept'
                  ? '4 fresh Concept-Based Questions (conceptQuestions), and empty arrays [] for qa2Marks, qa3Marks, qa4Marks, mcqs, statementQuestions.'
                  : targetQType === 'statement'
                    ? '4 fresh Statement-Based Questions (statementQuestions — mix of Statement I & II, Assertion-Reason, Multi-Statement), and empty arrays [] for qa2Marks, qa3Marks, qa4Marks, mcqs, conceptQuestions.'
                    : '2 fresh 2-Marks (qa2Marks), 2 fresh 3-Marks (qa3Marks), 2 fresh 4-Marks (qa4Marks), 4 fresh MCQs (mcqs), 3 fresh Concept-Based (conceptQuestions), and 3 fresh Statement-Based (statementQuestions).';

      const cleanSubjectExpand = String(subjectName || 'Subject').slice(0, 100);
      const isMathExpand = isMathSubject(cleanSubjectExpand, chapterId.trim());
      const answerLogicExpandSchema = {
        type: Type.OBJECT,
        properties: {
          whatQuestionAsks: { type: Type.STRING },
          requiredKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          howAnswerIsFramed: { type: Type.STRING },
        },
        required: ['whatQuestionAsks', 'requiredKeyPoints', 'howAnswerIsFramed'],
      };
      const mathStepsExpandSchema = {
        type: Type.OBJECT,
        properties: {
          given: { type: Type.STRING },
          formulaOrRule: { type: Type.STRING },
          stepByStepSolution: { type: Type.ARRAY, items: { type: Type.STRING } },
          units: { type: Type.STRING },
          finalAnswer: { type: Type.STRING },
          practiceProblem: { type: Type.STRING },
        },
        required: ['given', 'formulaOrRule', 'stepByStepSolution', 'finalAnswer'],
      };

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Generate Batch #${safeBatch} of BRAND-NEW, non-repetitive 100% Board-Exam-Ready Questions & Answers in ${targetLanguageName} for:
- Exam Track: ${selectedTrack}
- Class / Stage: ${String(classLabel || 'Standard').slice(0, 60)}
- Subject: ${cleanSubjectExpand}
- Chapter / Unit: ${chapterTitle.trim().slice(0, 180)}${cleanAuthor ? ` — ${cleanAuthor}` : ''}
${cleanFocus ? `- Specific Focus Subtopic: ${cleanFocus}` : `- Key Subtopics: ${topicList.join(', ')}`}
- Difficulty Target: ${targetDifficulty === 'Mixed' ? 'Balanced mix across Easy, Medium, and Board-Hard' : targetDifficulty}

NON-REPETITION RULE (CRITICAL):
Do NOT repeat or closely rephrase any of these already-generated questions:
${safeExisting.length > 0 ? safeExisting.map((q, i) => `${i + 1}. ${q}`).join('\n') : '(No prior questions listed — generate varied high-yield questions across subtopics.)'}

REQUESTED OUTPUT COUNTS:
Generate exactly: ${countsSpec}

FORMAT RULES:
- 2/3/4 Marks answers MUST follow 100% Board-Exam full-marks structure (clear definition, point-wise body scaled to mark weightage, conclusion, marking keyPoints, and examTip).
- Include "answerLogic" ({ whatQuestionAsks, requiredKeyPoints[], howAnswerIsFramed }) on EVERY generated question so students learn how to frame answers independently.
${isMathExpand ? '- Because this is Mathematics, include structured "mathSteps" (given, formulaOrRule, stepByStepSolution[], units, finalAnswer) on mathematical problems.' : ''}
- Tag every generated item with difficulty ("Easy", "Medium", or "Board-Hard") and topicTag.`,
          config: {
            systemInstruction:
              'You are আমাৰ সপোন (Amar Sapon) Board Exam Question Bank Setter. Generate unique, syllabus-grounded, non-repetitive questions, full-marks model answers, and self-guided answerLogic in strict JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                qa2Marks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      conclusion: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      examTip: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicExpandSchema,
                      ...(isMathExpand ? { mathSteps: mathStepsExpandSchema } : {}),
                    },
                    required: [
                      'id',
                      'question',
                      'answer',
                      'conclusion',
                      'keyPoints',
                      'examTip',
                      'difficulty',
                      'topicTag',
                      'answerLogic',
                    ],
                  },
                },
                qa3Marks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      conclusion: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      examTip: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicExpandSchema,
                      ...(isMathExpand ? { mathSteps: mathStepsExpandSchema } : {}),
                    },
                    required: [
                      'id',
                      'question',
                      'answer',
                      'conclusion',
                      'keyPoints',
                      'examTip',
                      'difficulty',
                      'topicTag',
                      'answerLogic',
                    ],
                  },
                },
                qa4Marks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      conclusion: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      examTip: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicExpandSchema,
                      ...(isMathExpand ? { mathSteps: mathStepsExpandSchema } : {}),
                    },
                    required: [
                      'id',
                      'question',
                      'answer',
                      'conclusion',
                      'keyPoints',
                      'examTip',
                      'difficulty',
                      'topicTag',
                      'answerLogic',
                    ],
                  },
                },
                mcqs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                      distractorNote: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicExpandSchema,
                      ...(isMathExpand ? { mathSteps: mathStepsExpandSchema } : {}),
                    },
                    required: [
                      'id',
                      'question',
                      'options',
                      'correctIndex',
                      'explanation',
                      'distractorNote',
                      'difficulty',
                      'topicTag',
                      'answerLogic',
                    ],
                  },
                },
                conceptQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      corePrinciple: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      examApplication: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicExpandSchema,
                      ...(isMathExpand ? { mathSteps: mathStepsExpandSchema } : {}),
                    },
                    required: [
                      'id',
                      'question',
                      'corePrinciple',
                      'answer',
                      'examApplication',
                      'difficulty',
                      'topicTag',
                      'answerLogic',
                    ],
                  },
                },
                statementQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      style: { type: Type.STRING },
                      leadQuestion: { type: Type.STRING },
                      statements: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            text: { type: Type.STRING },
                            isTrue: { type: Type.BOOLEAN },
                            verification: { type: Type.STRING },
                          },
                          required: ['label', 'text', 'isTrue', 'verification'],
                        },
                      },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      stepByStepExplanation: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicExpandSchema,
                    },
                    required: [
                      'id',
                      'style',
                      'leadQuestion',
                      'statements',
                      'options',
                      'correctIndex',
                      'stepByStepExplanation',
                      'difficulty',
                      'topicTag',
                      'answerLogic',
                    ],
                  },
                },
              },
              required: [
                'qa2Marks',
                'qa3Marks',
                'qa4Marks',
                'mcqs',
                'conceptQuestions',
                'statementQuestions',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as Partial<AITeachingLesson>;
      const uid = crypto.randomUUID().slice(0, 6);
      const normalizeStyle = (val: unknown): 'Statement I & II' | 'Assertion-Reason' | 'Multi-Statement' => {
        const s = String(val || '');
        if (s.toLowerCase().includes('assertion')) return 'Assertion-Reason';
        if (s.toLowerCase().includes('multi')) return 'Multi-Statement';
        return 'Statement I & II';
      };
      const normalizeDiff = (val: unknown): 'Easy' | 'Medium' | 'Board-Hard' => {
        const s = String(val || '').toLowerCase();
        if (s.includes('easy')) return 'Easy';
        if (s.includes('hard') || s.includes('board')) return 'Board-Hard';
        return 'Medium';
      };
      const langExpand = (VALID_LANGS.has(selectedLang) ? selectedLang : 'as') as LanguageCode;

      res.json({
        qa2Marks: (Array.isArray(parsed.qa2Marks) ? parsed.qa2Marks : []).map((q, i) => {
          const tTag = q.topicTag ? String(q.topicTag).trim() : defaultTopicTag;
          return {
            id: `${chapterId}-2m-${uid}-${i + 1}`,
            marks: 2 as const,
            question: q.question,
            answer: q.answer,
            conclusion: q.conclusion ? String(q.conclusion).trim() : '',
            keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
            examTip: q.examTip ? String(q.examTip).trim() : '',
            difficulty: normalizeDiff(q.difficulty),
            topicTag: tTag,
            answerLogic:
              q.answerLogic ||
              buildAnswerLogicFallback('2m', tTag, chapterTitle.trim(), cleanSubjectExpand, langExpand),
            ...(q.mathSteps
              ? { mathSteps: q.mathSteps }
              : isMathExpand
                ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langExpand) }
                : {}),
          };
        }),
        qa3Marks: (Array.isArray(parsed.qa3Marks) ? parsed.qa3Marks : []).map((q, i) => {
          const tTag = q.topicTag ? String(q.topicTag).trim() : defaultTopicTag;
          return {
            id: `${chapterId}-3m-${uid}-${i + 1}`,
            marks: 3 as const,
            question: q.question,
            answer: q.answer,
            conclusion: q.conclusion ? String(q.conclusion).trim() : '',
            keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
            examTip: q.examTip ? String(q.examTip).trim() : '',
            difficulty: normalizeDiff(q.difficulty),
            topicTag: tTag,
            answerLogic:
              q.answerLogic ||
              buildAnswerLogicFallback('3m', tTag, chapterTitle.trim(), cleanSubjectExpand, langExpand),
            ...(q.mathSteps
              ? { mathSteps: q.mathSteps }
              : isMathExpand
                ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langExpand) }
                : {}),
          };
        }),
        qa4Marks: (Array.isArray(parsed.qa4Marks) ? parsed.qa4Marks : []).map((q, i) => {
          const tTag = q.topicTag ? String(q.topicTag).trim() : defaultTopicTag;
          return {
            id: `${chapterId}-4m-${uid}-${i + 1}`,
            marks: 4 as const,
            question: q.question,
            answer: q.answer,
            conclusion: q.conclusion ? String(q.conclusion).trim() : '',
            keyPoints: Array.isArray(q.keyPoints) ? q.keyPoints : [],
            examTip: q.examTip ? String(q.examTip).trim() : '',
            difficulty: normalizeDiff(q.difficulty),
            topicTag: tTag,
            answerLogic:
              q.answerLogic ||
              buildAnswerLogicFallback('4m', tTag, chapterTitle.trim(), cleanSubjectExpand, langExpand),
            ...(q.mathSteps
              ? { mathSteps: q.mathSteps }
              : isMathExpand
                ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langExpand) }
                : {}),
          };
        }),
        mcqs: (Array.isArray(parsed.mcqs) ? parsed.mcqs : []).map((m, i) => {
          const tTag = m.topicTag ? String(m.topicTag).trim() : defaultTopicTag;
          return {
            id: `${chapterId}-mcq-${uid}-${i + 1}`,
            question: m.question,
            options: Array.isArray(m.options) ? m.options.slice(0, 4) : [],
            correctIndex: Number.isInteger(m.correctIndex) ? m.correctIndex : 0,
            explanation: m.explanation || '',
            distractorNote: m.distractorNote || '',
            difficulty: normalizeDiff(m.difficulty),
            topicTag: tTag,
            answerLogic:
              m.answerLogic ||
              buildAnswerLogicFallback('mcq', tTag, chapterTitle.trim(), cleanSubjectExpand, langExpand),
            ...(m.mathSteps
              ? { mathSteps: m.mathSteps }
              : isMathExpand
                ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langExpand) }
                : {}),
          };
        }),
        conceptQuestions: (Array.isArray(parsed.conceptQuestions) ? parsed.conceptQuestions : []).map(
          (cq, i) => {
            const tTag = cq.topicTag ? String(cq.topicTag).trim() : defaultTopicTag;
            return {
              id: `${chapterId}-con-${uid}-${i + 1}`,
              question: cq.question,
              corePrinciple: cq.corePrinciple || '',
              answer: cq.answer || '',
              examApplication: cq.examApplication || '',
              difficulty: normalizeDiff(cq.difficulty),
              topicTag: tTag,
              answerLogic:
                cq.answerLogic ||
                buildAnswerLogicFallback('concept', tTag, chapterTitle.trim(), cleanSubjectExpand, langExpand),
              ...(cq.mathSteps
                ? { mathSteps: cq.mathSteps }
                : isMathExpand
                  ? { mathSteps: buildMathStepsFallback(tTag, chapterTitle.trim(), langExpand) }
                  : {}),
            };
          }
        ),
        statementQuestions: (Array.isArray(parsed.statementQuestions) ? parsed.statementQuestions : []).map(
          (sq, i) => {
            const tTag = sq.topicTag ? String(sq.topicTag).trim() : defaultTopicTag;
            return {
              id: `${chapterId}-stmt-${uid}-${i + 1}`,
              style: normalizeStyle(sq.style),
              leadQuestion: sq.leadQuestion || '',
              statements: Array.isArray(sq.statements) ? sq.statements : [],
              options: Array.isArray(sq.options) ? sq.options.slice(0, 4) : [],
              correctIndex: Number.isInteger(sq.correctIndex) ? sq.correctIndex : 0,
              stepByStepExplanation: sq.stepByStepExplanation || '',
              difficulty: normalizeDiff(sq.difficulty),
              topicTag: tTag,
              answerLogic:
                sq.answerLogic ||
                buildAnswerLogicFallback('statement', tTag, chapterTitle.trim(), cleanSubjectExpand, langExpand),
            };
          }
        ),
      });
    } catch (err) {
      const { message } = extractHttpErrorStatus(err, 'Failed to expand questions.');
      console.warn('Expand Q&A AI unavailable, serving structured non-repetitive batch:', message);
      const {
        chapterId,
        chapterTitle,
        track,
        classLabel,
        subjectName,
        subtopics,
        questionType,
        difficulty,
        focusTopic,
        batchNumber,
        language,
      } = req.body ?? {};
      const validQType = ['all', '2m', '3m', '4m', 'mcq', 'concept', 'statement'].includes(
        String(questionType)
      )
        ? (questionType as 'all' | '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement')
        : 'all';
      const validDiff = ['Mixed', 'Easy', 'Medium', 'Board-Hard'].includes(String(difficulty))
        ? (difficulty as 'Mixed' | 'Easy' | 'Medium' | 'Board-Hard')
        : 'Mixed';
      const fallbackLang: LanguageCode =
        typeof language === 'string' && VALID_LANGS.has(language)
          ? (language as LanguageCode)
          : 'as';
      const fallbackTrack: ExamTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const safeSubtopics = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [];
      const fallbackBatch = buildAdditionalQuestionsBatch({
        chapterId: String(chapterId || 'chapter').trim(),
        chapterTitle: String(chapterTitle || 'Chapter').trim(),
        subjectName: String(subjectName || 'Subject').trim(),
        track: fallbackTrack,
        classLabel: String(classLabel || 'Standard').trim(),
        subtopics: safeSubtopics,
        focusTopic: typeof focusTopic === 'string' ? focusTopic.trim() : '',
        questionType: validQType,
        difficulty: validDiff,
        batchNumber:
          typeof batchNumber === 'number' && Number.isFinite(batchNumber) && batchNumber >= 1
            ? Math.floor(batchNumber)
            : 1,
        language: fallbackLang,
        uid: crypto.randomUUID().slice(0, 6),
      });
      res.json(fallbackBatch);
    }
  });

  app.post('/api/ai/teach-followup', async (req: Request, res: Response) => {
    try {
      const { chapterTitle, subjectName, track, classLabel, language, question, audioDataUrl } =
        req.body ?? {};
      const selectedTrack = typeof track === 'string' && VALID_TRACKS.has(track) ? track : 'SEBA';
      const selectedLang = typeof language === 'string' && VALID_LANGS.has(language) ? language : 'en';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'English';

      const ai = getGeminiClient();
      let transcribedVoice = '';
      if (typeof audioDataUrl === 'string' && audioDataUrl.length > 0) {
        const parsedAudio = extractBase64Payload(audioDataUrl, 10_000_000);
        if (!parsedAudio) {
          res.status(400).json({ error: 'Invalid or oversized audio payload.' });
          return;
        }
        const transcribeResp = await generateContentWithRetryAndFallback(
          ai,
          TRANSCRIBE_MODEL_FALLBACK_CHAIN,
          (model) => ({
            model,
            contents: {
              parts: [
                { inlineData: { mimeType: parsedAudio.mimeType, data: parsedAudio.data } },
                {
                  text: 'Transcribe this student classroom question accurately in English, Assamese, Hindi, or Bangla.',
                },
              ],
            },
          })
        );
        transcribedVoice = (transcribeResp.text ?? '').trim();
      }

      const finalQuestion = [
        typeof question === 'string' ? question.trim().slice(0, 800) : '',
        transcribedVoice,
      ]
        .filter(Boolean)
        .join(' — ');

      if (!finalQuestion) {
        res.status(400).json({ error: 'Please ask a question or record a voice doubt.' });
        return;
      }

      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `You are the classroom mentor for আমাৰ সপোন (Amar Sapon) teaching "${String(chapterTitle || 'this chapter').slice(0, 160)}" (${String(
            subjectName || ''
          ).slice(0, 80)}, ${selectedTrack}, ${String(classLabel || '').slice(0, 40)}).
The student asks: "${finalQuestion}"
Reply clearly, patiently, and encouragingly STRICTLY in ${targetLanguageName} using simple steps and an everyday example if helpful (keep only unavoidable technical/exam terms in parentheses).`,
          config: {
            systemInstruction: `You are the আমাৰ সপোন (Amar Sapon) Classroom Mentor. Answer strictly in ${targetLanguageName}. Do not mix languages. Never include any fictional teacher or person name (such as Anamika, Deepali, Sir, Ma'am, or Baideo).`,
          },
        })
      );

      const cleanFollowup = stripStrayTeacherNames(
        (resp.text ?? '').trim() || 'আহক আমি এই প্ৰশ্নটো একেলগে ধাপে ধাপে বুজি লওঁ।'
      );
      res.json({
        transcribedVoice,
        reply: cleanFollowup || 'আহক আমি এই প্ৰশ্নটো একেলগে ধাপে ধাপে বুজি লওঁ।',
      });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Follow-up response failed.'
      );
      console.error('Teach followup AI error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/govt-mock-test', async (req: Request, res: Response) => {
    try {
      const {
        examId,
        examTitle,
        scope,
        subjectName,
        topicTitle,
        language,
        isFreeSample,
        forceRefresh,
      } = req.body ?? {};

      if (typeof examId !== 'string' || examId.trim().length < 2 || examId.length > 40) {
        res.status(400).json({ error: 'Valid Government Job Exam ID is required.' });
        return;
      }

      const selectedScope: GovtMockScope =
        scope === 'subject' || scope === 'full_length' ? scope : 'topic';
      const selectedLang: LanguageCode =
        typeof language === 'string' && VALID_LANGS.has(language)
          ? (language as LanguageCode)
          : 'as';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)';

      const authed = getAuthenticatedUser(req);
      const hasPaidAccess = Boolean(
        authed && (authed.role === 'admin' || authed.subscriptionTier !== 'free')
      );

      const requestedFreeSample = selectedScope !== 'full_length' && isFreeSample !== false;
      if (!requestedFreeSample && !hasPaidAccess) {
        res.status(403).json({
          error:
            'Full-length simulated mock tests require an active Pro subscription. Try the Free Sample Mock Test or upgrade to unlock.',
        });
        return;
      }

      const cleanExamId = examId.trim().slice(0, 40);
      const cleanExamTitle =
        typeof examTitle === 'string' && examTitle.trim()
          ? examTitle.trim().slice(0, 140)
          : cleanExamId;
      const cleanSubject =
        typeof subjectName === 'string' && subjectName.trim()
          ? subjectName.trim().slice(0, 100)
          : 'All Core Subjects';
      const cleanTopic =
        typeof topicTitle === 'string' && topicTitle.trim()
          ? topicTitle.trim().slice(0, 140)
          : '';

      const scopeLabel =
        selectedScope === 'full_length'
          ? 'Full-Length Exam Simulation'
          : selectedScope === 'subject'
            ? `Subject Mock · ${cleanSubject}`
            : `Topic Mock · ${cleanTopic || cleanSubject}`;

      const questionCount = selectedScope === 'full_length' ? 12 : 6;
      const cacheKey = `${cleanExamId}::${selectedScope}::${cleanSubject.toLowerCase()}::${cleanTopic.toLowerCase()}::${selectedLang}`;

      const store = ensureStore();
      if (!store.generatedMockTests) store.generatedMockTests = {};
      if (!forceRefresh && store.generatedMockTests[cacheKey]) {
        res.json({ paper: store.generatedMockTests[cacheKey], cached: true });
        return;
      }

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Create an authentic, exam-pattern Government Recruitment Mock Test in ${targetLanguageName} for:
- Exam: ${cleanExamTitle} (${cleanExamId})
- Test Mode: ${scopeLabel}
- Focus Subject: ${selectedScope === 'full_length' ? 'Mixed across General Knowledge (Assam/NE & India), Quantitative Aptitude, Reasoning, General English, and General Science / Computer / Domain' : cleanSubject}
${cleanTopic ? `- Focus Topic (সূচীপত্ৰ): ${cleanTopic}\n` : ''}- Total Questions: ${questionCount}

QUESTION TYPE MIX (REQUIRED):
Include a balanced mix of all 3 question formats in the ${questionCount} questions:
1. "MCQ" (standard 4-option competitive exam MCQ with trick/distractor note)
2. "Concept-Based" (application/why-how conceptual question with corePrinciple and 4 options)
3. "Statement-Based" (use statementStyle: "Statement I & II", "Assertion-Reason", or "Multi-Statement" with individual statement verification items in statements[] and 4 options)

STRICT RULES:
- Ground questions accurately in official ${cleanExamTitle} exam difficulty and pattern.
- Write all questions, statements, options, explanations, and whiteboard tricks in ${targetLanguageName} (include standard English exam/technical terms in parentheses where helpful if not English; keep General English grammar questions in English with ${targetLanguageName} explanations).
- Every question MUST have exactly 4 distinct options and a valid correctIndex (0, 1, 2, or 3).
- Include a concise whiteboardTrick (formula, shortcut, elimination rule, or memory hook) so our interactive whiteboard slideshow can explain each question clearly.`,
          config: {
            systemInstruction:
              'You are আমাৰ সপোন (Amar Sapon) Competitive Exam Paper Setter for Assam State & Central Govt Recruitment Exams. Produce accurate, verified mock test papers in strict JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      questionType: { type: Type.STRING },
                      statementStyle: { type: Type.STRING },
                      subjectLabel: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      question: { type: Type.STRING },
                      corePrinciple: { type: Type.STRING },
                      statements: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            text: { type: Type.STRING },
                            isTrue: { type: Type.BOOLEAN },
                            verification: { type: Type.STRING },
                          },
                          required: ['label', 'text', 'isTrue', 'verification'],
                        },
                      },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                      distractorNote: { type: Type.STRING },
                      whiteboardTrick: { type: Type.STRING },
                    },
                    required: [
                      'id',
                      'questionType',
                      'subjectLabel',
                      'topicTag',
                      'question',
                      'options',
                      'correctIndex',
                      'explanation',
                      'whiteboardTrick',
                    ],
                  },
                },
              },
              required: ['questions'],
            },
          },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{"questions":[]}').trim()) as {
        questions?: Array<Partial<GovtMockQuestion>>;
      };

      const normalizeQType = (val: unknown): GovtMockQuestionType => {
        const s = String(val || '').toLowerCase();
        if (s.includes('statement') || s.includes('assertion')) return 'Statement-Based';
        if (s.includes('concept')) return 'Concept-Based';
        return 'MCQ';
      };

      const normalizeStmtStyle = (
        val: unknown
      ): 'Statement I & II' | 'Assertion-Reason' | 'Multi-Statement' => {
        const s = String(val || '').toLowerCase();
        if (s.includes('assertion')) return 'Assertion-Reason';
        if (s.includes('multi')) return 'Multi-Statement';
        return 'Statement I & II';
      };

      const uid = crypto.randomUUID().slice(0, 6);
      const questions: GovtMockQuestion[] = (
        Array.isArray(parsed.questions) ? parsed.questions : []
      )
        .slice(0, 15)
        .map((q, idx) => {
          const qType = normalizeQType(q.questionType);
          const opts = Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [];
          const safeCorrect =
            Number.isInteger(q.correctIndex) &&
            (q.correctIndex as number) >= 0 &&
            (q.correctIndex as number) < Math.max(1, opts.length)
              ? (q.correctIndex as number)
              : 0;
          return {
            id: q.id || `mock-${cleanExamId.toLowerCase()}-${uid}-${idx + 1}`,
            questionType: qType,
            ...(qType === 'Statement-Based'
              ? { statementStyle: normalizeStmtStyle(q.statementStyle) }
              : {}),
            subjectLabel: String(q.subjectLabel || cleanSubject),
            topicTag: String(q.topicTag || cleanTopic || cleanExamTitle),
            question: String(q.question || `Question ${idx + 1}`),
            ...(Array.isArray(q.statements) && q.statements.length > 0
              ? { statements: q.statements }
              : {}),
            ...(q.corePrinciple ? { corePrinciple: String(q.corePrinciple) } : {}),
            options: opts,
            correctIndex: safeCorrect,
            explanation: String(q.explanation || ''),
            distractorNote: q.distractorNote ? String(q.distractorNote) : undefined,
            whiteboardTrick: q.whiteboardTrick ? String(q.whiteboardTrick) : undefined,
          };
        });

      const paper: GovtMockTestPaper = {
        id: `paper-${cleanExamId.toLowerCase()}-${selectedScope}-${uid}`,
        examId: cleanExamId,
        examTitle: cleanExamTitle,
        scope: selectedScope,
        scopeLabel,
        language: selectedLang,
        languageName: targetLanguageName,
        durationMinutes: selectedScope === 'full_length' ? 20 : 10,
        isFreeSample: requestedFreeSample,
        questions,
      };

      store.generatedMockTests[cacheKey] = paper;
      saveStore(store);
      res.json({ paper, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Failed to generate Government Job Mock Test.'
      );
      console.error('Govt mock test AI error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/chapter-mock-test', async (req: Request, res: Response) => {
    try {
      const {
        chapterId,
        chapterTitle,
        track,
        classLabel,
        subjectName,
        subtopics,
        isFreeSample,
        language,
        mode,
        forceRefresh,
      } = req.body ?? {};

      if (
        typeof chapterId !== 'string' ||
        chapterId.trim().length < 2 ||
        chapterId.length > 100 ||
        typeof chapterTitle !== 'string' ||
        chapterTitle.trim().length < 2 ||
        chapterTitle.length > 180
      ) {
        res.status(400).json({ error: 'Valid chapter ID and title are required.' });
        return;
      }

      const selectedTrack: ExamTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const selectedLang: LanguageCode =
        typeof language === 'string' && VALID_LANGS.has(language)
          ? (language as LanguageCode)
          : 'as';
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)';
      const selectedMode: 'sample_5' | 'pro_timed_10' =
        mode === 'pro_timed_10' ? 'pro_timed_10' : 'sample_5';

      const authed = getAuthenticatedUser(req);
      const hasPaidAccess = Boolean(
        authed && (authed.role === 'admin' || authed.subscriptionTier !== 'free')
      );

      const store = ensureStore();
      const storedMatch = store.chapters.find((c) => c.id === chapterId.trim());
      const effectiveFreeSample = storedMatch ? storedMatch.isFreeSample : Boolean(isFreeSample);

      if ((!effectiveFreeSample && !hasPaidAccess) || (selectedMode === 'pro_timed_10' && !hasPaidAccess)) {
        res.status(403).json({
          error:
            'Unlimited Full Timed Mock Tests require an active Pro subscription. Try the 5-Question Free Sample or upgrade to unlock.',
        });
        return;
      }

      const cleanClassLabel =
        typeof classLabel === 'string' && classLabel.trim()
          ? classLabel.trim().slice(0, 60)
          : 'Standard';
      const cleanSubject =
        typeof subjectName === 'string' && subjectName.trim()
          ? subjectName.trim().slice(0, 100)
          : 'Subject';
      const topicList = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [];

      const questionCount = selectedMode === 'pro_timed_10' ? 10 : 5;
      const durationMinutes = selectedMode === 'pro_timed_10' ? 12 : 5;
      const cacheKey = `chap-mock::${selectedTrack}::${chapterId.trim()}::${selectedMode}::${selectedLang}`;

      if (!store.generatedMockTests) store.generatedMockTests = {};
      if (!forceRefresh && store.generatedMockTests[cacheKey]) {
        res.json({ paper: store.generatedMockTests[cacheKey], cached: true });
        return;
      }

      let generatedQuestions: GovtMockQuestion[] = [];
      try {
        const ai = getGeminiClient();
        const resp = await generateContentWithRetryAndFallback(
          ai,
          TEXT_MODEL_FALLBACK_CHAIN,
          (model) => ({
            model,
            contents: `Create a strict, syllabus-aligned Timed Mock Test in ${targetLanguageName} for:
- Track: ${selectedTrack} (${cleanClassLabel})
- Subject: ${cleanSubject}
- Chapter: ${chapterTitle.trim()}
${topicList.length > 0 ? `- Subtopics: ${topicList.join(', ')}\n` : ''}- Total Questions: ${questionCount}

QUESTION TYPE MIX:
Mix across:
1. "MCQ" (4 distinct options + explanation + why distractors are wrong)
2. "Concept-Based" (deep conceptual check with corePrinciple and 4 options)
3. "Statement-Based" (Statement I & II or Assertion-Reason with statements[] verification items and 4 options)

STRICT RULES:
- Every question MUST come strictly from "${chapterTitle.trim()}" (${cleanSubject}).
- Write questions, statements, options, and explanations in ${targetLanguageName} (for English subject, keep quotes/grammar items in English with ${targetLanguageName} explanation).
- Include 4 options per question and a valid correctIndex (0..3).
- Include a concise whiteboardTrick (memory hook / formula / answer framing tip) for every question.`,
            config: {
              systemInstruction:
                'You are আমাৰ সপোন (Amar Sapon) Academic Mock Test Examiner for SEBA, CBSE, JEE, NEET, UPSC, and APSC. Output verified strict JSON.',
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  questions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        questionType: { type: Type.STRING },
                        statementStyle: { type: Type.STRING },
                        topicTag: { type: Type.STRING },
                        question: { type: Type.STRING },
                        corePrinciple: { type: Type.STRING },
                        statements: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              label: { type: Type.STRING },
                              text: { type: Type.STRING },
                              isTrue: { type: Type.BOOLEAN },
                              verification: { type: Type.STRING },
                            },
                            required: ['label', 'text', 'isTrue', 'verification'],
                          },
                        },
                        options: { type: Type.ARRAY, items: { type: Type.STRING } },
                        correctIndex: { type: Type.INTEGER },
                        explanation: { type: Type.STRING },
                        distractorNote: { type: Type.STRING },
                        whiteboardTrick: { type: Type.STRING },
                      },
                      required: [
                        'id',
                        'questionType',
                        'topicTag',
                        'question',
                        'options',
                        'correctIndex',
                        'explanation',
                        'whiteboardTrick',
                      ],
                    },
                  },
                },
                required: ['questions'],
              },
            },
          })
        );

        const parsed = JSON.parse((resp.text ?? '{"questions":[]}').trim()) as {
          questions?: Array<Partial<GovtMockQuestion>>;
        };
        const uid = crypto.randomUUID().slice(0, 6);
        generatedQuestions = (Array.isArray(parsed.questions) ? parsed.questions : [])
          .slice(0, questionCount)
          .map((q, idx) => {
            const rawType = String(q.questionType || '').toLowerCase();
            const qType: GovtMockQuestionType = rawType.includes('statement')
              ? 'Statement-Based'
              : rawType.includes('concept')
                ? 'Concept-Based'
                : 'MCQ';
            const opts = Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : [];
            const safeCorrect =
              Number.isInteger(q.correctIndex) &&
              (q.correctIndex as number) >= 0 &&
              (q.correctIndex as number) < Math.max(1, opts.length)
                ? (q.correctIndex as number)
                : 0;
            return {
              id: q.id || `cmock-${uid}-${idx + 1}`,
              questionType: qType,
              subjectLabel: cleanSubject,
              topicTag: String(q.topicTag || chapterTitle.trim()),
              question: String(q.question || `Question ${idx + 1}`),
              ...(Array.isArray(q.statements) && q.statements.length > 0
                ? { statements: q.statements }
                : {}),
              ...(q.corePrinciple ? { corePrinciple: String(q.corePrinciple) } : {}),
              options: opts.length >= 2 ? opts : ['Option A', 'Option B', 'Option C', 'Option D'],
              correctIndex: safeCorrect,
              explanation: String(q.explanation || ''),
              distractorNote: q.distractorNote ? String(q.distractorNote) : undefined,
              whiteboardTrick: q.whiteboardTrick ? String(q.whiteboardTrick) : undefined,
            };
          });
      } catch {
        // Fallback smoothly to deterministic chapter questions from fallback lesson builder
        const fallbackLesson = buildLocalFallbackTeachingLesson({
          chapterId: chapterId.trim(),
          chapterTitle: chapterTitle.trim(),
          subtopics: topicList,
          track: selectedTrack,
          classLabel: cleanClassLabel,
          subjectName: cleanSubject,
          language: selectedLang,
        });
        generatedQuestions = fallbackLesson.mcqs.slice(0, questionCount).map((m, idx) => ({
          id: m.id || `cmock-fb-${idx + 1}`,
          questionType: 'MCQ' as GovtMockQuestionType,
          subjectLabel: cleanSubject,
          topicTag: m.topicTag || chapterTitle.trim(),
          question: m.question,
          options: m.options,
          correctIndex: m.correctIndex,
          explanation: m.explanation,
          distractorNote: m.distractorNote,
          whiteboardTrick: m.answerLogic?.howAnswerIsFramed || m.explanation,
        }));
      }

      const paper: GovtMockTestPaper = {
        id: `chap-paper-${chapterId.trim()}-${selectedMode}`,
        examId: selectedTrack,
        examTitle: `${selectedTrack} · ${cleanClassLabel}`,
        scope: selectedMode === 'pro_timed_10' ? 'full_length' : 'topic',
        scopeLabel: `${chapterTitle.trim()} (${questionCount} Qs · ${durationMinutes} Min)`,
        language: selectedLang,
        languageName: targetLanguageName,
        durationMinutes,
        isFreeSample: selectedMode === 'sample_5',
        questions: generatedQuestions,
      };

      store.generatedMockTests[cacheKey] = paper;
      saveStore(store);
      res.json({ paper, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Failed to load chapter mock test.'
      );
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/ai/bilingual-lesson', async (req: Request, res: Response) => {
    try {
      const {
        chapterId,
        chapterTitle,
        author,
        textbookTitle,
        track,
        classLabel,
        subjectName,
        subtopics,
        isFreeSample,
        explanationLanguage,
        customEnglishText,
        existingOriginalParagraphs,
        forceRefresh,
      } = req.body ?? {};

      const selectedTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const targetExpLang: ExplanationLanguageCode =
        typeof explanationLanguage === 'string' && VALID_EXPLANATION_LANGS.has(explanationLanguage)
          ? (explanationLanguage as ExplanationLanguageCode)
          : 'as';
      const targetLanguageName =
        EXPLANATION_LANGUAGE_NAMES[targetExpLang] || 'Assamese (অসমীয়া)';

      const cleanCustomText =
        typeof customEnglishText === 'string' ? customEnglishText.trim().slice(0, 4000) : '';
      const cleanChapterId =
        typeof chapterId === 'string' && chapterId.trim().length >= 2
          ? chapterId.trim().slice(0, 100)
          : cleanCustomText
            ? 'custom-english-passage'
            : '';
      const cleanChapterTitle =
        typeof chapterTitle === 'string' && chapterTitle.trim().length >= 2
          ? chapterTitle.trim().slice(0, 180)
          : cleanCustomText
            ? 'Custom English Passage'
            : '';

      if (!cleanChapterId || !cleanChapterTitle) {
        res.status(400).json({ error: 'Chapter ID and title are required for bilingual study.' });
        return;
      }

      const authed = getAuthenticatedUser(req);
      const hasPaidAccess = Boolean(
        authed && (authed.role === 'admin' || authed.subscriptionTier !== 'free')
      );

      const store = ensureStore();
      if (!store.generatedBilingualOriginals) store.generatedBilingualOriginals = {};
      if (!store.generatedBilingualLessons) store.generatedBilingualLessons = {};

      const storedMatch = store.chapters.find((c) => c.id === cleanChapterId);
      const effectiveFreeSample = storedMatch ? storedMatch.isFreeSample : Boolean(isFreeSample);

      if (!effectiveFreeSample && !hasPaidAccess) {
        res.status(403).json({
          error:
            'This Pro English chapter requires an active subscription. Upgrade to unlock full Bilingual Learning.',
        });
        return;
      }

      const cleanClassLabel =
        typeof classLabel === 'string' && classLabel.trim()
          ? classLabel.trim().slice(0, 60)
          : 'Standard';
      const cleanSubject =
        typeof subjectName === 'string' && subjectName.trim()
          ? subjectName.trim().slice(0, 100)
          : 'English';
      const cleanAuthor =
        typeof author === 'string' && author.trim() ? author.trim().slice(0, 100) : '';
      const cleanTextbook =
        typeof textbookTitle === 'string' && textbookTitle.trim()
          ? textbookTitle.trim().slice(0, 140)
          : '';
      const topicList = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
        : [];

      let canonicalParagraphs: Array<{ heading?: string; originalEnglishParagraph: string }> = [];
      if (cleanCustomText) {
        const splitCustom = cleanCustomText
          .split(/\n\s*\n+/)
          .map((p) => p.trim())
          .filter(Boolean)
          .slice(0, 8);
        canonicalParagraphs = splitCustom.map((p, idx) => ({
          heading: `Passage ${idx + 1}`,
          originalEnglishParagraph: p,
        }));
      } else if (
        Array.isArray(existingOriginalParagraphs) &&
        existingOriginalParagraphs.length > 0
      ) {
        canonicalParagraphs = existingOriginalParagraphs
          .slice(0, 8)
          .map((item, idx) => ({
            heading:
              typeof item?.heading === 'string' && item.heading.trim()
                ? item.heading.trim().slice(0, 100)
                : `Paragraph ${idx + 1}`,
            originalEnglishParagraph: String(item?.originalEnglishParagraph || '').trim(),
          }))
          .filter((item) => item.originalEnglishParagraph.length > 0);
      } else if (Array.isArray(store.generatedBilingualOriginals[cleanChapterId])) {
        canonicalParagraphs = store.generatedBilingualOriginals[cleanChapterId];
      }

      const cacheKey = `${cleanChapterId}::${targetExpLang}`;
      if (
        !cleanCustomText &&
        !forceRefresh &&
        store.generatedBilingualLessons[cacheKey] &&
        Array.isArray(store.generatedBilingualLessons[cacheKey].paragraphs) &&
        store.generatedBilingualLessons[cacheKey].paragraphs.length > 0
      ) {
        const sanitizedCached = sanitizeBilingualLesson(store.generatedBilingualLessons[cacheKey]);
        res.json({ lesson: sanitizedCached, cached: true });
        return;
      }

      const languageGuidanceByCode: Record<ExplanationLanguageCode, string> = {
        as: 'Write ALL explanations, translations, word meanings, sentence breakdowns, and grammar rules in natural, idiomatic Assamese (অসমীয়া script), strictly using genuine Assamese vocabulary (never Bengali words or phrasing). Keep the original English text 100% unchanged in English.',
        hi: 'Write ALL explanations, translations, word meanings, sentence breakdowns, and grammar rules in natural, clear Hindi (हिन्दी Devanagari script). Keep the original English text 100% unchanged in English.',
        bn: 'Write ALL explanations, translations, word meanings, sentence breakdowns, and grammar rules in natural, clear standard Bengali (বাংলা script). Keep the original English text 100% unchanged in English.',
      };

      const canonicalPromptBlock =
        canonicalParagraphs.length > 0
          ? `CANONICAL ORIGINAL ENGLISH PARAGRAPHS (MANDATORY: copy each "originalEnglishParagraph" character-for-character without altering, paraphrasing, or translating a single English word):\n${JSON.stringify(canonicalParagraphs)}`
          : `Create 3 authentic, well-written textbook-faithful original English paragraphs (about 3–4 clear sentences each) appropriate for the ${selectedTrack} ${cleanClassLabel} ${cleanSubject} chapter "${cleanChapterTitle}"${cleanAuthor ? ` by ${cleanAuthor}` : ''}${cleanTextbook ? ` from ${cleanTextbook}` : ''}.`;

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Build a complete, synchronized Bilingual English Learning lesson for an Indian school/exam student.
- Track & Class: ${selectedTrack} · ${cleanClassLabel}
- Subject: ${cleanSubject}
- Chapter: "${cleanChapterTitle}"${cleanAuthor ? ` by ${cleanAuthor}` : ''}${cleanTextbook ? ` (${cleanTextbook})` : ''}
${topicList.length > 0 ? `- Key Subtopics: ${topicList.join(', ')}\n` : ''}- Explanation Language: ${targetLanguageName}

${canonicalPromptBlock}

STRICT BILINGUAL LEARNING REQUIREMENTS:
1. ${languageGuidanceByCode[targetExpLang]}
2. Every paragraph in paragraphs[] MUST contain:
   - originalEnglishParagraph: exact original English paragraph unchanged.
   - targetTranslation: accurate, natural ${targetLanguageName} translation of that full paragraph.
   - sentences[]: EVERY sentence of originalEnglishParagraph in exact order, with:
     * englishSentence (exact English sentence)
     * targetTranslation (accurate sentence-level translation in ${targetLanguageName})
     * explanationInTarget (clear, student-friendly explanation of the sentence's meaning & context in ${targetLanguageName})
     * grammarPoint (optional concise note of the tense/clause/structure used in that sentence, in ${targetLanguageName})
   - difficultWords[] (3–5 important/difficult English words from that paragraph):
     * word, partOfSpeech, pronunciationGuide (simple phonetic pronunciation), meaningInTarget (${targetLanguageName}), simpleUsageExampleEn (short English example sentence), simpleUsageExampleTarget (${targetLanguageName} explanation of the example), synonym (English synonym), antonym (English antonym).
3. grammarNotes[] (3–4 simple, crystal-clear grammar rules observed in this English lesson):
   - topicTitle (e.g., "Past Perfect Tense / Clause Structure" with ${targetLanguageName} label)
   - ruleExplanationInTarget (simple explanation in ${targetLanguageName})
   - formulaOrPattern (e.g., "Subject + had + V3")
   - examples[] (2 pairs of { english, targetExplanation } with simple ${targetLanguageName} explanations).`,
          config: {
            systemInstruction: `You are a bilingual English educator for আমাৰ সপোন (Amar Sapon). Preserve English lesson text verbatim and write all translations, word explanations, sentence breakdowns, and grammar notes purely in ${targetLanguageName}. Never include any fictional teacher or person name (such as Anamika, Deepali, Sir, Ma'am, or Baideo) in introNoteInTarget or explanations.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                originalLessonTitle: { type: Type.STRING },
                authorOrSource: { type: Type.STRING },
                introNoteInTarget: { type: Type.STRING },
                paragraphs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      paragraphIndex: { type: Type.INTEGER },
                      heading: { type: Type.STRING },
                      originalEnglishParagraph: { type: Type.STRING },
                      targetTranslation: { type: Type.STRING },
                      sentences: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            sentenceIndex: { type: Type.INTEGER },
                            englishSentence: { type: Type.STRING },
                            targetTranslation: { type: Type.STRING },
                            explanationInTarget: { type: Type.STRING },
                            grammarPoint: { type: Type.STRING },
                          },
                          required: [
                            'id',
                            'sentenceIndex',
                            'englishSentence',
                            'targetTranslation',
                            'explanationInTarget',
                          ],
                        },
                      },
                      difficultWords: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            word: { type: Type.STRING },
                            partOfSpeech: { type: Type.STRING },
                            pronunciationGuide: { type: Type.STRING },
                            meaningInTarget: { type: Type.STRING },
                            simpleUsageExampleEn: { type: Type.STRING },
                            simpleUsageExampleTarget: { type: Type.STRING },
                            synonym: { type: Type.STRING },
                            antonym: { type: Type.STRING },
                          },
                          required: [
                            'id',
                            'word',
                            'partOfSpeech',
                            'meaningInTarget',
                            'simpleUsageExampleEn',
                            'simpleUsageExampleTarget',
                          ],
                        },
                      },
                    },
                    required: [
                      'id',
                      'paragraphIndex',
                      'originalEnglishParagraph',
                      'targetTranslation',
                      'sentences',
                      'difficultWords',
                    ],
                  },
                },
                grammarNotes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      topicTitle: { type: Type.STRING },
                      ruleExplanationInTarget: { type: Type.STRING },
                      formulaOrPattern: { type: Type.STRING },
                      examples: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            english: { type: Type.STRING },
                            targetExplanation: { type: Type.STRING },
                          },
                          required: ['english', 'targetExplanation'],
                        },
                      },
                    },
                    required: [
                      'id',
                      'topicTitle',
                      'ruleExplanationInTarget',
                      'formulaOrPattern',
                      'examples',
                    ],
                  },
                },
                practiceSummaryInTarget: { type: Type.STRING },
              },
              required: [
                'originalLessonTitle',
                'introNoteInTarget',
                'paragraphs',
                'grammarNotes',
                'practiceSummaryInTarget',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as Partial<BilingualLessonPayload>;
      const rawParagraphs = Array.isArray(parsed.paragraphs) ? parsed.paragraphs : [];

      const normalizedParagraphs = rawParagraphs.slice(0, 8).map((p, idx) => {
        const canonicalMatch = canonicalParagraphs[idx];
        const verbatimEnglish =
          canonicalMatch?.originalEnglishParagraph || String(p.originalEnglishParagraph || '').trim();
        const rawSentences = Array.isArray(p.sentences) ? p.sentences : [];
        const rawWords = Array.isArray(p.difficultWords) ? p.difficultWords : [];
        return {
          id: p.id || `bilingual-p-${idx + 1}`,
          paragraphIndex: idx + 1,
          heading: canonicalMatch?.heading || p.heading || `Paragraph ${idx + 1}`,
          originalEnglishParagraph: verbatimEnglish,
          targetTranslation: String(p.targetTranslation || ''),
          sentences: rawSentences.map((s, sIdx) => ({
            id: s.id || `bilingual-p-${idx + 1}-s-${sIdx + 1}`,
            sentenceIndex: sIdx + 1,
            englishSentence: String(s.englishSentence || ''),
            targetTranslation: String(s.targetTranslation || ''),
            explanationInTarget: String(s.explanationInTarget || ''),
            grammarPoint: s.grammarPoint ? String(s.grammarPoint) : undefined,
          })),
          difficultWords: rawWords.map((w, wIdx) => ({
            id: w.id || `bilingual-p-${idx + 1}-w-${wIdx + 1}`,
            word: String(w.word || ''),
            partOfSpeech: String(w.partOfSpeech || 'noun'),
            pronunciationGuide: w.pronunciationGuide ? String(w.pronunciationGuide) : undefined,
            meaningInTarget: String(w.meaningInTarget || ''),
            simpleUsageExampleEn: String(w.simpleUsageExampleEn || ''),
            simpleUsageExampleTarget: String(w.simpleUsageExampleTarget || ''),
            synonym: w.synonym ? String(w.synonym) : undefined,
            antonym: w.antonym ? String(w.antonym) : undefined,
          })),
        };
      });

      // Ensure if canonicalParagraphs had more paragraphs than returned, keep them intact
      if (canonicalParagraphs.length > normalizedParagraphs.length) {
        for (let i = normalizedParagraphs.length; i < canonicalParagraphs.length; i++) {
          normalizedParagraphs.push({
            id: `bilingual-p-${i + 1}`,
            paragraphIndex: i + 1,
            heading: canonicalParagraphs[i].heading || `Paragraph ${i + 1}`,
            originalEnglishParagraph: canonicalParagraphs[i].originalEnglishParagraph,
            targetTranslation: '',
            sentences: [],
            difficultWords: [],
          });
        }
      }

      const lesson: BilingualLessonPayload = {
        chapterId: cleanChapterId,
        chapterTitle: cleanChapterTitle,
        subject: cleanSubject,
        classLabel: cleanClassLabel,
        track: selectedTrack,
        explanationLanguage: targetExpLang,
        explanationLanguageName: targetLanguageName,
        originalLessonTitle: String(parsed.originalLessonTitle || cleanChapterTitle),
        authorOrSource: String(parsed.authorOrSource || cleanAuthor || cleanTextbook || '').trim() || undefined,
        introNoteInTarget: String(parsed.introNoteInTarget || ''),
        paragraphs: normalizedParagraphs,
        grammarNotes: (Array.isArray(parsed.grammarNotes) ? parsed.grammarNotes : []).map((g, idx) => ({
          id: g.id || `bilingual-grammar-${idx + 1}`,
          topicTitle: String(g.topicTitle || `Grammar Note ${idx + 1}`),
          ruleExplanationInTarget: String(g.ruleExplanationInTarget || ''),
          formulaOrPattern: String(g.formulaOrPattern || ''),
          examples: (Array.isArray(g.examples) ? g.examples : []).map((ex) => ({
            english: String(ex.english || ''),
            targetExplanation: String(ex.targetExplanation || ''),
          })),
        })),
        practiceSummaryInTarget: String(parsed.practiceSummaryInTarget || ''),
      };

      const sanitizedLesson = sanitizeBilingualLesson(lesson);

      if (!cleanCustomText) {
        if (
          normalizedParagraphs.length > 0 &&
          (!store.generatedBilingualOriginals[cleanChapterId] ||
            store.generatedBilingualOriginals[cleanChapterId].length === 0)
        ) {
          store.generatedBilingualOriginals[cleanChapterId] = normalizedParagraphs.map((p) => ({
            heading: p.heading,
            originalEnglishParagraph: p.originalEnglishParagraph,
          }));
        }
        store.generatedBilingualLessons[cacheKey] = sanitizedLesson;
        saveStore(store);
      }

      res.json({ lesson: sanitizedLesson, cached: false });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'Could not prepare bilingual English lesson.'
      );
      console.error('Bilingual lesson AI error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.get('/api/admin/voice/overview', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const store = ensureStore();
    const config = store.voiceConfig || createDefaultVoiceConfig();
    const assetsList = Object.values(store.voiceAssets || {}).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    const totalBytes = assetsList.reduce((acc, a) => acc + (a.byteSize || 0), 0);
    const totalDurationSeconds = Number(
      assetsList.reduce((acc, a) => acc + (a.durationSeconds || 0), 0).toFixed(2)
    );

    res.json({
      config,
      languages: buildLanguageSettingsList(config),
      usage: store.voiceUsageStats || createDefaultVoiceUsageStats(),
      autoSync: store.autoSyncState || createDefaultAutoSyncState(),
      storage: {
        totalFiles: assetsList.length,
        totalBytes,
        totalDurationSeconds,
        assets: assetsList.slice(0, 100),
      },
      recentErrors: (store.voiceErrors || []).slice(0, 50),
    });
  });

  app.post('/api/admin/voice/config', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { enabledLanguages, primaryModel, voiceGenderDefault, autoSyncEnabled } = req.body ?? {};
    const store = ensureStore();
    const config = store.voiceConfig || createDefaultVoiceConfig();

    if (enabledLanguages && typeof enabledLanguages === 'object') {
      for (const lang of ['as', 'bn', 'hi', 'en'] as LanguageCode[]) {
        if (typeof (enabledLanguages as Record<string, unknown>)[lang] === 'boolean') {
          config.enabledLanguages[lang] = Boolean(
            (enabledLanguages as Record<string, unknown>)[lang]
          );
        }
      }
    }
    if (typeof primaryModel === 'string' && AVAILABLE_TTS_MODELS.includes(primaryModel)) {
      config.primaryModel = primaryModel;
      config.fallbackModels = AVAILABLE_TTS_MODELS.filter((m) => m !== primaryModel);
    }
    if (voiceGenderDefault === 'male' || voiceGenderDefault === 'female') {
      config.voiceGenderDefault = voiceGenderDefault;
    }
    if (typeof autoSyncEnabled === 'boolean') {
      config.autoSyncEnabled = autoSyncEnabled;
      if (store.autoSyncState) {
        store.autoSyncState.enabled = autoSyncEnabled;
      }
    }

    config.updatedAt = new Date().toISOString();
    store.voiceConfig = config;
    saveStore(store);

    res.json({
      config,
      languages: buildLanguageSettingsList(config),
      autoSync: store.autoSyncState || createDefaultAutoSyncState(),
    });
  });

  app.post('/api/admin/voice/sync-now', async (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { chapterId, language } = req.body ?? {};
    const targetLang = (
      typeof language === 'string' && VALID_ENGINE_VOICE_LANGS.has(language as LanguageCode)
        ? language
        : 'as'
    ) as LanguageCode;
    const syncState = await runHourlyAssameseSync({
      chapterId: typeof chapterId === 'string' && chapterId.trim() ? chapterId.trim() : undefined,
      language: targetLang,
      maxTargets: chapterId ? 1 : 2,
      maxClipsPerChapter: 6,
    });
    res.json({ autoSync: syncState });
  });

  app.post('/api/admin/voice/test-sample', async (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { text, language, voiceGender } = req.body ?? {};
    const selectedLang = (
      typeof language === 'string' && VALID_ENGINE_VOICE_LANGS.has(language as LanguageCode)
        ? language
        : 'as'
    ) as LanguageCode;
    const defaultTexts: Record<LanguageCode, string> = {
      as: 'নমস্কাৰ ছাত্ৰ-ছাত্ৰীসকল, আমাৰ সপোন ডিজিটেল শ্ৰেণীকোঠালৈ স্বাগতম।',
      bn: 'নমস্কার ছাত্র-ছাত্রীরা, আমার স্বপন ডিজিটাল শ্রেণিকক্ষে স্বাগতম।',
      hi: 'नमस्कार विद्यार्थियों, आमार सपोन डिजिटल कक्षा में आपका स्वागत है।',
      en: 'Hello students, welcome to the Amar Sapon digital classroom.',
    };
    const sampleText =
      typeof text === 'string' && text.trim().length >= 3
        ? text.trim().slice(0, 400)
        : defaultTexts[selectedLang];

    try {
      const result = await synthesizeOrGetCachedVoiceClip({
        text: sampleText,
        language: selectedLang,
        voiceGender: typeof voiceGender === 'string' ? voiceGender : 'female',
        teacherName: 'Amar Sapon Voice Narrator',
        forceRegenerate: true,
      });
      res.json(result);
    } catch (err) {
      const typed = err as Error & { status?: number; code?: string };
      res.status(typed.status || 500).json({
        error: typed.message || 'Voice test failed.',
        code: typed.code || 'GENERATION_FAILED',
      });
    }
  });

  app.post('/api/admin/voice/regenerate/:audioId', async (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const audioId = String(req.params.audioId || '').trim();
    const store = ensureStore();
    const existing = store.voiceAssets?.[audioId];
    if (!existing) {
      res.status(404).json({ error: 'Audio asset metadata not found.' });
      return;
    }
    try {
      const result = await synthesizeOrGetCachedVoiceClip({
        text: existing.textPreview,
        language: existing.language,
        voiceGender: existing.voiceGender,
        teacherName: existing.teacherName,
        chapterId: existing.chapterId,
        lessonId: existing.lessonId,
        forceRegenerate: true,
      });
      res.json(result);
    } catch (err) {
      const typed = err as Error & { status?: number; code?: string };
      res.status(typed.status || 500).json({
        error: typed.message || 'Audio regeneration failed.',
        code: typed.code || 'GENERATION_FAILED',
      });
    }
  });

  app.delete('/api/admin/voice/assets/:audioId', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const audioId = String(req.params.audioId || '').trim();
    const store = ensureStore();
    if (store.voiceAssets?.[audioId]) {
      const target = store.voiceAssets[audioId];
      delete store.voiceAssets[audioId];
      if (store.voiceClipIndex) {
        for (const [k, v] of Object.entries(store.voiceClipIndex)) {
          if (v === audioId || k.endsWith(`::${target.textHash}`)) {
            delete store.voiceClipIndex[k];
          }
        }
      }
      deleteWavAssetFromDisk(VOICE_AUDIO_DIR, audioId);
      saveStore(store);
    }
    res.json({ ok: true });
  });

  app.delete('/api/admin/voice/errors', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const store = ensureStore();
    store.voiceErrors = [];
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= ADMIN AI DATA STUDIO & CODE ASSISTANT ROUTES =================
  app.get('/api/admin/data-studio/catalog', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const store = ensureStore();
    const lessons = Object.entries(store.generatedLessons || {}).map(([key, lesson]) => ({
      key,
      chapterId: lesson.chapterId,
      chapterTitle: lesson.chapterTitle,
      track: lesson.track,
      classLabel: lesson.classLabel,
      subject: lesson.subject,
      languageName: lesson.languageName,
      stepCount: Array.isArray(lesson.stepByStepExplanation) ? lesson.stepByStepExplanation.length : 0,
      qaCount:
        (lesson.qa2Marks?.length || 0) +
        (lesson.qa3Marks?.length || 0) +
        (lesson.qa4Marks?.length || 0) +
        (lesson.mcqs?.length || 0) +
        (lesson.conceptQuestions?.length || 0) +
        (lesson.statementQuestions?.length || 0),
    }));
    res.json({
      lessons,
      patchLogCount: (store.adminPatchLogs || []).length,
    });
  });

  app.get('/api/admin/data-studio/lesson', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const chapterId = String(req.query.chapterId || '').trim();
    const languageRaw = String(req.query.language || 'as').trim();
    const language = (VALID_LANGS.has(languageRaw) ? languageRaw : 'as') as LanguageCode;
    if (!chapterId) {
      res.status(400).json({ error: 'chapterId query parameter is required.' });
      return;
    }
    const store = ensureStore();
    const key = `${chapterId}::${language}`;
    const existing = store.generatedLessons?.[key] || null;
    res.json({ key, lesson: existing });
  });

  app.post('/api/admin/data-studio/ai-generate', async (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    try {
      const {
        track,
        classLabel,
        subjectName,
        chapterId,
        chapterTitle,
        subtopics,
        language,
        mode,
        instruction,
        currentLessonJson,
      } = req.body ?? {};

      const selectedTrack =
        typeof track === 'string' && VALID_TRACKS.has(track) ? (track as ExamTrack) : 'SEBA';
      const selectedLang = (
        typeof language === 'string' && VALID_LANGS.has(language) ? language : 'as'
      ) as LanguageCode;
      const targetLanguageName = LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)';

      if (
        typeof chapterId !== 'string' ||
        chapterId.trim().length < 2 ||
        typeof chapterTitle !== 'string' ||
        chapterTitle.trim().length < 2
      ) {
        res.status(400).json({ error: 'Valid Chapter ID and Chapter Title are required.' });
        return;
      }

      const cleanClassLabel =
        typeof classLabel === 'string' && classLabel.trim() ? classLabel.trim().slice(0, 80) : 'Standard';
      const cleanSubject =
        typeof subjectName === 'string' && subjectName.trim() ? subjectName.trim().slice(0, 120) : 'Subject';
      const cleanInstruction =
        typeof instruction === 'string' ? instruction.trim().slice(0, 2000) : '';
      const cleanMode = mode === 'expand' || mode === 'rewrite' ? mode : 'generate';
      const topicList = Array.isArray(subtopics)
        ? subtopics.map((s) => String(s).trim()).filter(Boolean).slice(0, 12)
        : [];

      const includeSynonymsAntonyms = isEnglishOrAssameseMilSubject(cleanSubject, chapterId.trim());
      const englishStrict = isEnglishSubjectOnly(cleanSubject, chapterId.trim());
      const isMath = isMathSubject(cleanSubject, chapterId.trim());
      const fallbackInput = {
        chapterId: chapterId.trim(),
        chapterTitle: chapterTitle.trim(),
        subtopics: topicList,
        track: selectedTrack,
        classLabel: cleanClassLabel,
        subjectName: cleanSubject,
        language: selectedLang,
      };

      const existingSnapshot =
        currentLessonJson && typeof currentLessonJson === 'object'
          ? JSON.stringify(currentLessonJson).slice(0, 14000)
          : '';

      const answerLogicStudioSchema = {
        type: Type.OBJECT,
        properties: {
          whatQuestionAsks: { type: Type.STRING },
          requiredKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
          howAnswerIsFramed: { type: Type.STRING },
        },
        required: ['whatQuestionAsks', 'requiredKeyPoints', 'howAnswerIsFramed'],
      };
      const mathStepsStudioSchema = {
        type: Type.OBJECT,
        properties: {
          given: { type: Type.STRING },
          formulaOrRule: { type: Type.STRING },
          stepByStepSolution: { type: Type.ARRAY, items: { type: Type.STRING } },
          units: { type: Type.STRING },
          finalAnswer: { type: Type.STRING },
          practiceProblem: { type: Type.STRING },
        },
        required: ['given', 'formulaOrRule', 'stepByStepSolution', 'finalAnswer'],
      };

      const wordMeaningProperties = includeSynonymsAntonyms
        ? {
            id: { type: Type.STRING },
            term: { type: Type.STRING },
            englishWord: { type: Type.STRING },
            meaning: { type: Type.STRING },
            antonym: { type: Type.STRING },
            synonym: { type: Type.STRING },
            usageContext: { type: Type.STRING },
            examImportant: { type: Type.BOOLEAN },
          }
        : {
            id: { type: Type.STRING },
            term: { type: Type.STRING },
            englishWord: { type: Type.STRING },
            meaning: { type: Type.STRING },
            usageContext: { type: Type.STRING },
            examImportant: { type: Type.BOOLEAN },
          };

      const ai = getGeminiClient();
      const resp = await generateContentWithRetryAndFallback(
        ai,
        TEXT_MODEL_FALLBACK_CHAIN,
        (model) => ({
          model,
          contents: `Admin AI Data Studio Request (${cleanMode.toUpperCase()}) for আমাৰ সপোন:
- Track: ${selectedTrack}
- Class / Exam: ${cleanClassLabel}
- Subject: ${cleanSubject}
- Chapter ID: ${chapterId.trim()}
- Chapter / Topic Title: ${chapterTitle.trim()}
- Key Subtopics: ${topicList.join(', ') || chapterTitle.trim()}
- Target Language: ${targetLanguageName}
- Admin Instruction: ${cleanInstruction || 'Generate complete, thorough, student-friendly syllabus content, clear simpleIntuition, and full exam Q&As with answerLogic.'}
${existingSnapshot && cleanMode !== 'generate' ? `\nEXISTING LESSON DRAFT TO ${cleanMode.toUpperCase()}:\n${existingSnapshot}` : ''}

STRICT CONTENT RULES:
1. Never use a fictional Sir/Ma'am teacher character persona; write clean Voice-Narrated Slideshow + Full Study Guide content.
2. ${
            includeSynonymsAntonyms
              ? englishStrict
                ? 'Word Meanings MAY include Synonyms & Antonyms, and BOTH synonym and antonym MUST be written strictly in ENGLISH words only (even when meaning is in ' + targetLanguageName + ').'
                : 'Word Meanings MAY include Synonyms & Antonyms because this is Assamese MIL.'
              : 'STRICT POLICY: Do NOT include synonyms or antonyms in wordMeanings.'
          }
3. ${isMath ? 'MATHEMATICS SUBJECT: Every stepByStepExplanation and numerical Q&A MUST include structured mathSteps (given, formulaOrRule, stepByStepSolution[], units, finalAnswer, practiceProblem).' : 'Include clear simpleIntuition before formal concepts/rules in every stepByStepExplanation.'}
4. Every MCQ, Concept, Statement, and 2/3/4 Marks question MUST include "answerLogic" ({ whatQuestionAsks, requiredKeyPoints[], howAnswerIsFramed }).
5. ${cleanMode === 'expand' ? 'Preserve strong existing sections and ADD richer detail plus more unique Q&As across all sections.' : 'Return the complete, cohesive AITeachingLesson JSON object.'}`,
          config: {
            systemInstruction: `You are আমাৰ সপোন Admin AI Curriculum Studio. Output valid JSON strictly in ${targetLanguageName}.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                teacherIntro: { type: Type.STRING },
                wordMeanings: {
                  type: Type.ARRAY,
                  items: { type: Type.OBJECT, properties: wordMeaningProperties },
                },
                datesRulesAndFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
                lineByLineHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                boardExamTips: { type: Type.ARRAY, items: { type: Type.STRING } },
                stepByStepExplanation: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      heading: { type: Type.STRING },
                      simpleIntuition: { type: Type.STRING },
                      explanation: { type: Type.STRING },
                      ...(isMath ? { mathSteps: mathStepsStudioSchema } : {}),
                    },
                    required: ['heading', 'simpleIntuition', 'explanation'],
                  },
                },
                realLifeExamples: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyDefinitionsAndFormulas: { type: Type.ARRAY, items: { type: Type.STRING } },
                qa2Marks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      conclusion: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      examTip: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicStudioSchema,
                      ...(isMath ? { mathSteps: mathStepsStudioSchema } : {}),
                    },
                  },
                },
                qa3Marks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      conclusion: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      examTip: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicStudioSchema,
                      ...(isMath ? { mathSteps: mathStepsStudioSchema } : {}),
                    },
                  },
                },
                qa4Marks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      conclusion: { type: Type.STRING },
                      keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      examTip: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicStudioSchema,
                      ...(isMath ? { mathSteps: mathStepsStudioSchema } : {}),
                    },
                  },
                },
                mcqs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING },
                      distractorNote: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicStudioSchema,
                      ...(isMath ? { mathSteps: mathStepsStudioSchema } : {}),
                    },
                  },
                },
                conceptQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      corePrinciple: { type: Type.STRING },
                      answer: { type: Type.STRING },
                      examApplication: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicStudioSchema,
                      ...(isMath ? { mathSteps: mathStepsStudioSchema } : {}),
                    },
                  },
                },
                statementQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      style: { type: Type.STRING },
                      leadQuestion: { type: Type.STRING },
                      statements: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            label: { type: Type.STRING },
                            text: { type: Type.STRING },
                            isTrue: { type: Type.BOOLEAN },
                            verification: { type: Type.STRING },
                          },
                        },
                      },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      stepByStepExplanation: { type: Type.STRING },
                      difficulty: { type: Type.STRING },
                      topicTag: { type: Type.STRING },
                      answerLogic: answerLogicStudioSchema,
                    },
                  },
                },
              },
              required: ['teacherIntro', 'stepByStepExplanation', 'qa2Marks', 'mcqs'],
            },
          },
        })
      );

      const parsed = JSON.parse((resp.text ?? '{}').trim()) as Partial<AITeachingLesson>;
      const draftLesson = hydrateTeachingLessonWithFallback(
        {
          ...parsed,
          chapterId: chapterId.trim(),
          chapterTitle: chapterTitle.trim(),
          subject: cleanSubject,
          track: selectedTrack,
          classLabel: cleanClassLabel,
          languageName: targetLanguageName,
        },
        fallbackInput
      );

      res.json({ draftLesson });
    } catch (err) {
      const { status, message, retryable } = extractHttpErrorStatus(
        err,
        'AI Data Studio generation failed.'
      );
      console.error('Admin Data Studio AI generate error:', message);
      res.status(status).json({ error: message, retryable });
    }
  });

  app.post('/api/admin/data-studio/save', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { chapterId, language, lesson } = req.body ?? {};
    const selectedLang = (
      typeof language === 'string' && VALID_LANGS.has(language) ? language : 'as'
    ) as LanguageCode;

    if (
      typeof chapterId !== 'string' ||
      chapterId.trim().length < 2 ||
      !lesson ||
      typeof lesson !== 'object'
    ) {
      res.status(400).json({ error: 'Valid chapterId and lesson JSON object are required.' });
      return;
    }

    const raw = lesson as Partial<AITeachingLesson>;
    const cleanTrack =
      typeof raw.track === 'string' && VALID_TRACKS.has(raw.track)
        ? (raw.track as ExamTrack)
        : 'SEBA';
    const cleanSubject = String(raw.subject || 'Subject').trim().slice(0, 120);
    const cleanTitle = String(raw.chapterTitle || chapterId.trim()).trim().slice(0, 180);
    const cleanClass = String(raw.classLabel || 'Standard').trim().slice(0, 80);

    const hydrated = hydrateTeachingLessonWithFallback(
      {
        ...raw,
        chapterId: chapterId.trim(),
        chapterTitle: cleanTitle,
        subject: cleanSubject,
        track: cleanTrack,
        classLabel: cleanClass,
        languageName: LANGUAGE_NAMES[selectedLang] || 'Assamese (অসমীয়া)',
      },
      {
        chapterId: chapterId.trim(),
        chapterTitle: cleanTitle,
        track: cleanTrack,
        classLabel: cleanClass,
        subjectName: cleanSubject,
        language: selectedLang,
      }
    );

    const store = ensureStore();
    const savedKey = `${chapterId.trim()}::${selectedLang}`;
    store.generatedLessons[savedKey] = hydrated;
    if (store.pregeneratedChapterAudio && store.pregeneratedChapterAudio[savedKey]) {
      delete store.pregeneratedChapterAudio[savedKey];
    }

    const chapIdx = store.chapters.findIndex((c) => c.id === chapterId.trim());
    if (chapIdx !== -1 && hydrated.stepByStepExplanation?.[0]?.explanation) {
      store.chapters[chapIdx].notes = {
        ...store.chapters[chapIdx].notes,
        overview: hydrated.stepByStepExplanation[0].explanation.slice(0, 500),
        formulasAndRules:
          hydrated.keyDefinitionsAndFormulas?.length > 0
            ? hydrated.keyDefinitionsAndFormulas.slice(0, 6)
            : store.chapters[chapIdx].notes.formulasAndRules,
      };
    }

    saveStore(store);
    res.json({ lesson: hydrated, savedKey });
  });

  app.post('/api/admin/data-studio/import', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { payload, defaultLanguage } = req.body ?? {};
    const fallbackLang = (
      typeof defaultLanguage === 'string' && VALID_LANGS.has(defaultLanguage)
        ? defaultLanguage
        : 'as'
    ) as LanguageCode;

    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Valid JSON import payload is required.' });
      return;
    }

    const entries: Array<{ keyHint?: string; item: Partial<AITeachingLesson> }> = [];
    if (Array.isArray(payload)) {
      for (const item of payload.slice(0, 50)) {
        if (item && typeof item === 'object') entries.push({ item: item as Partial<AITeachingLesson> });
      }
    } else if (
      'lessons' in payload &&
      payload.lessons &&
      typeof payload.lessons === 'object' &&
      !Array.isArray(payload.lessons)
    ) {
      for (const [k, v] of Object.entries(payload.lessons as Record<string, unknown>).slice(0, 50)) {
        if (v && typeof v === 'object') {
          entries.push({ keyHint: k, item: v as Partial<AITeachingLesson> });
        }
      }
    } else {
      entries.push({ item: payload as Partial<AITeachingLesson> });
    }

    if (entries.length === 0) {
      res.status(400).json({ error: 'No valid lesson entries found in JSON payload.' });
      return;
    }

    const store = ensureStore();
    const importedKeys: string[] = [];

    for (const { keyHint, item } of entries) {
      const hintParts = keyHint ? keyHint.split('::') : [];
      const chapId = String(item.chapterId || hintParts[0] || '').trim();
      if (!chapId) continue;
      const hintLang = hintParts[1] && VALID_LANGS.has(hintParts[1]) ? (hintParts[1] as LanguageCode) : fallbackLang;
      const cleanTrack =
        typeof item.track === 'string' && VALID_TRACKS.has(item.track)
          ? (item.track as ExamTrack)
          : 'SEBA';
      const cleanSubject = String(item.subject || 'Subject').trim();
      const cleanTitle = String(item.chapterTitle || chapId).trim();
      const cleanClass = String(item.classLabel || 'Standard').trim();

      const hydrated = hydrateTeachingLessonWithFallback(
        {
          ...item,
          chapterId: chapId,
          chapterTitle: cleanTitle,
          subject: cleanSubject,
          track: cleanTrack,
          classLabel: cleanClass,
          languageName: LANGUAGE_NAMES[hintLang] || LANGUAGE_NAMES.as,
        },
        {
          chapterId: chapId,
          chapterTitle: cleanTitle,
          track: cleanTrack,
          classLabel: cleanClass,
          subjectName: cleanSubject,
          language: hintLang,
        }
      );
      const saveKey = `${chapId}::${hintLang}`;
      store.generatedLessons[saveKey] = hydrated;
      if (store.pregeneratedChapterAudio?.[saveKey]) {
        delete store.pregeneratedChapterAudio[saveKey];
      }
      importedKeys.push(saveKey);
    }

    if (importedKeys.length === 0) {
      res.status(400).json({ error: 'Could not find chapterId in imported JSON lessons.' });
      return;
    }

    saveStore(store);
    res.json({ importedCount: importedKeys.length, keys: importedKeys });
  });

  app.post('/api/admin/data-studio/reset', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { chapterId, language } = req.body ?? {};
    const selectedLang = (
      typeof language === 'string' && VALID_LANGS.has(language) ? language : 'as'
    ) as LanguageCode;
    if (typeof chapterId !== 'string' || !chapterId.trim()) {
      res.status(400).json({ error: 'chapterId is required.' });
      return;
    }
    const store = ensureStore();
    const key = `${chapterId.trim()}::${selectedLang}`;
    delete store.generatedLessons[key];
    if (store.pregeneratedChapterAudio?.[key]) {
      delete store.pregeneratedChapterAudio[key];
    }
    saveStore(store);
    res.json({ ok: true, resetKey: key });
  });

  app.get('/api/admin/code-assistant/logs', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const store = ensureStore();
    res.json({ logs: store.adminPatchLogs || [] });
  });

  app.post('/api/admin/code-assistant/logs', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { targetArea, summary, generatedPrompt } = req.body ?? {};
    if (
      typeof targetArea !== 'string' ||
      targetArea.trim().length < 2 ||
      typeof summary !== 'string' ||
      summary.trim().length < 3 ||
      typeof generatedPrompt !== 'string' ||
      generatedPrompt.trim().length < 5
    ) {
      res.status(400).json({ error: 'targetArea, summary, and generatedPrompt are required.' });
      return;
    }

    const entry: AdminPatchLogEntry = {
      id: `patch_${crypto.randomUUID().slice(0, 10)}`,
      targetArea: targetArea.trim().slice(0, 120),
      summary: summary.trim().slice(0, 600),
      generatedPrompt: generatedPrompt.trim().slice(0, 12000),
      createdAt: new Date().toISOString(),
      createdByEmail: admin.email,
    };

    const store = ensureStore();
    store.adminPatchLogs = [entry, ...(store.adminPatchLogs || [])].slice(0, 100);
    saveStore(store);
    res.status(201).json({ entry, logs: store.adminPatchLogs });
  });

  app.delete('/api/admin/code-assistant/logs/:id', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const targetId = String(req.params.id || '').trim();
    const store = ensureStore();
    store.adminPatchLogs = (store.adminPatchLogs || []).filter((l) => l.id !== targetId);
    saveStore(store);
    res.json({ ok: true });
  });

  // ================= EDUCATIONAL BLOG / STUDY ARTICLES ROUTES =================
  const VALID_BLOG_CATEGORIES = new Set<BlogCategory>([
    'Chapter Guide',
    'Exam Strategy',
    'Solved Practice Notes',
    'Vocational Skill Guide',
    'Notification & Syllabus',
  ]);

  const toCleanBlogSlug = (raw: string): string => {
    const base = String(raw || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
    return base || `amar-sapon-guide-${crypto.randomUUID().slice(0, 6)}`;
  };

  const userHasPaidAccess = (user: StoredUser | null): boolean =>
    Boolean(
      user &&
        (user.role === 'admin' ||
          (user.subscriptionTier !== 'free' && VALID_TIERS.has(user.subscriptionTier)))
    );

  const sanitizeBlogPostPreview = (post: BlogArticlePost, isLocked: boolean): BlogArticlePost => {
    if (!isLocked) {
      return { ...post, locked: false };
    }
    return {
      ...post,
      locked: true,
      headings: post.headings.slice(0, 1).map((h) => ({
        heading: h.heading,
        body: h.body.slice(0, 180) + (h.body.length > 180 ? '…' : ''),
      })),
      keyTakeaways: post.keyTakeaways.slice(0, 1),
      howToUnderstand: [],
    };
  };

  app.get('/api/blog/posts', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    const hasPaid = userHasPaidAccess(user);
    const trackFilter = typeof req.query.track === 'string' ? req.query.track.trim().toUpperCase() : '';
    const langFilter = typeof req.query.language === 'string' ? req.query.language.trim().toLowerCase() : '';
    const vocationalOnly = req.query.vocational === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const store = ensureStore();
    const allPosts = (store.blogPosts && store.blogPosts.length > 0 ? store.blogPosts : SEED_BLOG_POSTS).filter(
      (p) => p.published
    );

    const filtered = allPosts.filter((p) => {
      if (trackFilter && VALID_TRACKS.has(trackFilter) && p.track !== trackFilter) return false;
      if (langFilter && VALID_LANGS.has(langFilter) && p.language !== langFilter) return false;
      if (vocationalOnly && !p.isVocational) return false;
      if (q) {
        const hay = `${p.title} ${p.excerpt} ${p.subject} ${p.classLabel} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const posts = filtered.map((p) => {
      const isLocked = !p.isFreeSample && !hasPaid;
      return sanitizeBlogPostPreview(p, isLocked);
    });

    res.json({ posts });
  });

  app.get('/api/blog/posts/:slugOrId', (req: Request, res: Response) => {
    const slugOrId = String(req.params.slugOrId || '').trim();
    const user = getAuthenticatedUser(req);
    const hasPaid = userHasPaidAccess(user);
    const store = ensureStore();
    const allPosts = store.blogPosts && store.blogPosts.length > 0 ? store.blogPosts : SEED_BLOG_POSTS;
    const post = allPosts.find((p) => p.id === slugOrId || p.slug === slugOrId);

    if (!post || (!post.published && user?.role !== 'admin')) {
      res.status(404).json({ error: 'Study article not found.' });
      return;
    }

    if (!post.isFreeSample && !hasPaid) {
      res.status(403).json({
        error: 'This full study guide, solved notes, and PDF export require an active Pro subscription.',
        locked: true,
        post: sanitizeBlogPostPreview(post, true),
      });
      return;
    }

    res.json({ post: { ...post, locked: false } });
  });

  app.get('/api/admin/blog/posts', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const store = ensureStore();
    const posts = store.blogPosts && store.blogPosts.length > 0 ? store.blogPosts : SEED_BLOG_POSTS;
    res.json({ posts });
  });

  const validateAndBuildBlogPost = (
    body: Record<string, unknown>,
    existing?: BlogArticlePost
  ): { ok: true; post: BlogArticlePost } | { ok: false; error: string } => {
    const rawTitle = stripStrayTeacherNames(String(body.title || '').trim());
    if (rawTitle.length < 4 || rawTitle.length > 220) {
      return { ok: false, error: 'Article title must be between 4 and 220 characters.' };
    }
    const rawTrack = String(body.track || existing?.track || 'SEBA').trim().toUpperCase();
    const track = (VALID_TRACKS.has(rawTrack) ? rawTrack : 'SEBA') as ExamTrack;

    const rawLang = String(body.language || existing?.language || 'as').trim().toLowerCase();
    if (!VALID_LANGS.has(rawLang)) {
      return { ok: false, error: 'Medium must be one of as, hi, bn, or en.' };
    }
    const language = rawLang as LanguageCode;

    const rawCategory = String(body.category || existing?.category || 'Chapter Guide').trim();
    const category = (
      VALID_BLOG_CATEGORIES.has(rawCategory as BlogCategory) ? rawCategory : 'Chapter Guide'
    ) as BlogCategory;

    const classLabel = stripStrayTeacherNames(
      String(body.classLabel || existing?.classLabel || 'Class X (HSLC)').trim()
    ).slice(0, 80);
    const subject = stripStrayTeacherNames(
      String(body.subject || existing?.subject || 'General Study').trim()
    ).slice(0, 120);
    const excerpt = stripStrayTeacherNames(
      String(body.excerpt || existing?.excerpt || rawTitle).trim()
    ).slice(0, 480);
    const metaDescription = stripStrayTeacherNames(
      String(body.metaDescription || excerpt).trim()
    ).slice(0, 260);

    const rawHeadings = Array.isArray(body.headings) ? body.headings : existing?.headings || [];
    const headings = rawHeadings
      .slice(0, 15)
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          heading: stripStrayTeacherNames(String(obj.heading || '').trim()).slice(0, 180),
          body: stripStrayTeacherNames(String(obj.body || '').trim()).slice(0, 4000),
        };
      })
      .filter((h) => h.heading && h.body);

    if (headings.length === 0) {
      return { ok: false, error: 'At least one heading and content section is required.' };
    }

    const keyTakeaways = (Array.isArray(body.keyTakeaways) ? body.keyTakeaways : existing?.keyTakeaways || [])
      .map((t) => stripStrayTeacherNames(String(t || '').trim()).slice(0, 400))
      .filter(Boolean)
      .slice(0, 12);

    const rawHowTo = Array.isArray(body.howToUnderstand)
      ? body.howToUnderstand
      : existing?.howToUnderstand || [];
    const howToUnderstand = rawHowTo
      .slice(0, 8)
      .map((item) => {
        const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        return {
          prompt: stripStrayTeacherNames(String(obj.prompt || '').trim()).slice(0, 400),
          logicSteps: (Array.isArray(obj.logicSteps) ? obj.logicSteps : [])
            .map((s) => stripStrayTeacherNames(String(s || '').trim()).slice(0, 400))
            .filter(Boolean)
            .slice(0, 8),
          finalTakeaway: stripStrayTeacherNames(String(obj.finalTakeaway || '').trim()).slice(0, 400),
        };
      })
      .filter((item) => item.prompt && (item.logicSteps.length > 0 || item.finalTakeaway));

    const tags = (Array.isArray(body.tags) ? body.tags : existing?.tags || [])
      .map((t) => stripStrayTeacherNames(String(t || '').trim()).slice(0, 50))
      .filter(Boolean)
      .slice(0, 10);

    const wordCount = [excerpt, ...headings.map((h) => `${h.heading} ${h.body}`)]
      .join(' ')
      .split(/\s+/)
      .filter(Boolean).length;
    const computedMinutes = Math.max(2, Math.min(25, Math.ceil(wordCount / 140)));

    const nowIso = new Date().toISOString();
    const id = existing?.id || `blog_${crypto.randomUUID().slice(0, 10)}`;
    const slugSource = String(body.slug || existing?.slug || `${track}-${subject}-${rawTitle}`).trim();

    return {
      ok: true,
      post: {
        id,
        slug: toCleanBlogSlug(slugSource),
        title: rawTitle,
        metaDescription,
        excerpt,
        track,
        isVocational: Boolean(body.isVocational ?? existing?.isVocational ?? false),
        classLabel,
        subject,
        language,
        category,
        readingTimeMinutes:
          typeof body.readingTimeMinutes === 'number' && body.readingTimeMinutes > 0
            ? Math.min(30, Math.round(body.readingTimeMinutes))
            : computedMinutes,
        isFreeSample: typeof body.isFreeSample === 'boolean' ? body.isFreeSample : (existing?.isFreeSample ?? true),
        published: typeof body.published === 'boolean' ? body.published : (existing?.published ?? true),
        headings,
        keyTakeaways,
        howToUnderstand,
        linkedChapterId:
          typeof body.linkedChapterId === 'string' && body.linkedChapterId.trim()
            ? body.linkedChapterId.trim().slice(0, 120)
            : existing?.linkedChapterId,
        linkedChapterTitle:
          typeof body.linkedChapterTitle === 'string' && body.linkedChapterTitle.trim()
            ? stripStrayTeacherNames(body.linkedChapterTitle.trim()).slice(0, 180)
            : existing?.linkedChapterTitle,
        tags,
        authorLabel: 'আমাৰ সপোন Academic Desk',
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      },
    };
  };

  app.post('/api/admin/blog/posts', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const validated = validateAndBuildBlogPost((req.body ?? {}) as Record<string, unknown>);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const store = ensureStore();
    const current = store.blogPosts && store.blogPosts.length > 0 ? store.blogPosts : structuredClone(SEED_BLOG_POSTS);
    if (current.some((p) => p.slug === validated.post.slug)) {
      validated.post.slug = `${validated.post.slug}-${crypto.randomUUID().slice(0, 4)}`;
    }
    store.blogPosts = [validated.post, ...current];
    saveStore(store);
    res.status(201).json({ post: validated.post, posts: store.blogPosts });
  });

  app.put('/api/admin/blog/posts/:id', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const targetId = String(req.params.id || '').trim();
    const store = ensureStore();
    const current = store.blogPosts && store.blogPosts.length > 0 ? store.blogPosts : structuredClone(SEED_BLOG_POSTS);
    const idx = current.findIndex((p) => p.id === targetId);
    if (idx < 0) {
      res.status(404).json({ error: 'Blog post not found.' });
      return;
    }
    const validated = validateAndBuildBlogPost((req.body ?? {}) as Record<string, unknown>, current[idx]);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }
    current[idx] = validated.post;
    store.blogPosts = current;
    saveStore(store);
    res.json({ post: validated.post, posts: store.blogPosts });
  });

  app.delete('/api/admin/blog/posts/:id', (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const targetId = String(req.params.id || '').trim();
    const store = ensureStore();
    const current = store.blogPosts && store.blogPosts.length > 0 ? store.blogPosts : structuredClone(SEED_BLOG_POSTS);
    store.blogPosts = current.filter((p) => p.id !== targetId);
    saveStore(store);
    res.json({ ok: true, posts: store.blogPosts });
  });

  app.post('/api/admin/blog/ai-draft', async (req: Request, res: Response) => {
    const admin = requireAdmin(req, res);
    if (!admin) return;
    const { track, classLabel, subject, language, category, topicPrompt, isVocational } = req.body ?? {};
    const cleanTrack = (
      typeof track === 'string' && VALID_TRACKS.has(track.trim().toUpperCase())
        ? track.trim().toUpperCase()
        : 'SEBA'
    ) as ExamTrack;
    const cleanLang = (
      typeof language === 'string' && VALID_LANGS.has(language.trim().toLowerCase())
        ? language.trim().toLowerCase()
        : 'as'
    ) as LanguageCode;
    const cleanClass = String(classLabel || 'Class X (HSLC)').trim().slice(0, 80);
    const cleanSubject = String(subject || 'Science').trim().slice(0, 120);
    const cleanTopic = String(topicPrompt || `${cleanSubject} Complete Exam Guide`).trim().slice(0, 240);
    const cleanCategory = (
      typeof category === 'string' && VALID_BLOG_CATEGORIES.has(category as BlogCategory)
        ? category
        : isVocational
          ? 'Vocational Skill Guide'
          : 'Chapter Guide'
    ) as BlogCategory;
    const targetLangName = LANGUAGE_NAMES[cleanLang] || LANGUAGE_NAMES.as;

    const buildFallbackBlogDraft = () => ({
      title:
        cleanLang === 'as'
          ? `${cleanTrack} ${cleanClass} ${cleanSubject}: ${cleanTopic} (সহজ অধ্যয়ন টোকা)`
          : `${cleanTrack} ${cleanClass} ${cleanSubject}: ${cleanTopic} — Study Guide`,
      metaDescription: `${cleanTrack} ${cleanClass} ${cleanSubject} guide on ${cleanTopic} in ${targetLangName} with step-by-step solved practice notes.`,
      excerpt: `Structured ${cleanTrack} (${cleanClass}) study guide for ${cleanSubject} covering ${cleanTopic} with exam-scoring steps.`,
      headings: [
        {
          heading: cleanLang === 'as' ? '১. মূল ধাৰণা আৰু পাঠ্যক্ৰমৰ সাৰাংশ' : '1. Core Concepts & Syllabus Summary',
          body: `${cleanTopic} (${cleanSubject}, ${cleanClass}) — Write clear definitions, standard notation, and step-by-step reasoning aligned with the ${cleanTrack} exam blueprint.`,
        },
        {
          heading: cleanLang === 'as' ? '২. পৰীক্ষাৰ বাবে গুৰুত্বপূৰ্ণ সূত্ৰ আৰু পদ্ধতি' : '2. Key Formulas, Rules & Exam Writing Method',
          body: 'Present Given values, Formula/Rule, step-by-step working, correct SI units (where applicable), and a highlighted Final Answer for full examiner credit.',
        },
      ],
      keyTakeaways: [
        `Focus on core terminology and structured presentation for ${cleanTrack} ${cleanSubject}.`,
        'Review solved examples carefully using the "নিজে উত্তৰ বুজি লওক / How to Understand the Answer" breakdown.',
      ],
      howToUnderstand: [
        {
          prompt: `Practice Question on ${cleanTopic} (${cleanSubject})`,
          logicSteps: [
            'Step 1 (What the question asks): Identify the exact concept or formula tested.',
            'Step 2 (Apply rule/methodology): Substitute known facts or values systematically.',
            'Step 3 (Verify answer): Check units, keywords, and logical conclusion.',
          ],
          finalTakeaway: 'Write concise, well-labeled steps to score 100% marks.',
        },
      ],
      tags: [cleanTrack, cleanClass, cleanSubject, isVocational ? 'Vocational NSQF' : cleanCategory],
    });

    if (!process.env.GEMINI_API_KEY) {
      res.json({ draft: buildFallbackBlogDraft(), source: 'template' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const prompt = `Write an SEO-friendly, accurate educational blog article for the Indian education platform "আমাৰ সপোন (Amar Sapon)".
Target Track: ${cleanTrack}${isVocational ? ' (NSQF Vocational Elective)' : ''}
Class/Stage: ${cleanClass}
Subject: ${cleanSubject}
Category: ${cleanCategory}
Topic / Title Hint: ${cleanTopic}
Target Language: ${targetLangName} (Write title, metaDescription, excerpt, headings, keyTakeaways, and howToUnderstand strictly in ${targetLangName}; use clear English terms in brackets only where academically standard).

CRITICAL RULES:
- Never mention any fictional teacher or person name (such as Anamika, Sir, or Ma'am).
- If the subject is Mathematics or Physics/Chemistry numericals, include Given -> Formula -> Step-by-Step -> Units -> Final Answer inside howToUnderstand.
- For howToUnderstand, include 1 or 2 high-yield exam questions explaining "নিজে উত্তৰ বুজি লওক / How to Understand the Answer".
- Keep explanations crisp, student-friendly, and exam-oriented.`;

      const result = await generateContentWithRetryAndFallback(ai, TEXT_MODEL_FALLBACK_CHAIN, (model) => ({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              metaDescription: { type: Type.STRING },
              excerpt: { type: Type.STRING },
              headings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    heading: { type: Type.STRING },
                    body: { type: Type.STRING },
                  },
                  required: ['heading', 'body'],
                },
              },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              howToUnderstand: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    prompt: { type: Type.STRING },
                    logicSteps: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    finalTakeaway: { type: Type.STRING },
                  },
                  required: ['prompt', 'logicSteps', 'finalTakeaway'],
                },
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['title', 'metaDescription', 'excerpt', 'headings', 'keyTakeaways', 'howToUnderstand', 'tags'],
          },
        },
      }));

      const parsed = JSON.parse(result.text || '{}') as Record<string, unknown>;
      if (!parsed.title || !Array.isArray(parsed.headings) || parsed.headings.length === 0) {
        res.json({ draft: buildFallbackBlogDraft(), source: 'template' });
        return;
      }
      res.json({ draft: parsed, source: 'gemini' });
    } catch {
      res.json({ draft: buildFallbackBlogDraft(), source: 'template' });
    }
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server middleware error:', err.message);
    res.status(400).json({ error: 'Invalid request payload.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isProductionRuntime =
    process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

  let usedViteMiddleware = false;
  if (!isProductionRuntime) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      usedViteMiddleware = true;
    } catch (viteErr) {
      console.warn(
        'Vite dev middleware unavailable, falling back to built dist/ assets:',
        viteErr instanceof Error ? viteErr.message : String(viteErr)
      );
    }
  }

  if (!usedViteMiddleware) {
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    app.get('*', (_req: Request, res: Response) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(503).send('Application build not found. Run npm run build first.');
      }
    });
  }

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`আমাৰ সপোন (Amar Sapon) running on http://0.0.0.0:${PORT}`);

    // Automated Every-1-Hour Assamese Voice & Recorded Video Pre-Generation Scheduler
    setInterval(() => {
      const cfg = ensureStore().voiceConfig;
      if (cfg?.autoSyncEnabled !== false && process.env.GEMINI_API_KEY) {
        void runHourlyAssameseSync({ language: 'as', maxTargets: 2, maxClipsPerChapter: 6 });
      }
    }, AUTO_SYNC_INTERVAL_MS);

    // Non-blocking initial warmup 8s after boot if no Assamese pregenerated chapter exists yet
    setTimeout(() => {
      const s = ensureStore();
      const hasPregeneratedAs = Object.keys(s.pregeneratedChapterAudio || {}).some((k) =>
        k.endsWith('::as')
      );
      if (s.voiceConfig?.autoSyncEnabled !== false && !hasPregeneratedAs && process.env.GEMINI_API_KEY) {
        void runHourlyAssameseSync({ language: 'as', maxTargets: 1, maxClipsPerChapter: 4 });
      }
    }, 8000);
  });

  httpServer.on('error', (err) => {
    console.error('HTTP server failed to bind port:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
