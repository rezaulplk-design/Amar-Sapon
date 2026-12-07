import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GoogleGenAI } from '@google/genai';
import {
  getSpeechChunkLimit,
  normalizeTextForSpeech,
  splitSpeechChunks,
} from '../src/utils/speechTextNormalizer.ts';
import type {
  AITeachingLesson,
  AutoSyncSchedulerState,
  LanguageCode,
  VoiceAssetRecord,
  VoiceEngineConfig,
  VoiceErrorCode,
  VoiceErrorRecord,
  VoiceGender,
  VoiceLanguageSetting,
  VoiceUsageStats,
} from '../src/types/edu.ts';

export const AUTO_SYNC_INTERVAL_MS = 60 * 60 * 1000; // Every 1 Hour

export const SUPPORTED_VOICE_LANGUAGES: Array<{
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
  providerSupported: boolean;
}> = [
  {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া (Assamese)',
    bcp47: 'as-IN',
    providerSupported: true,
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা (Bengali)',
    bcp47: 'bn-IN',
    providerSupported: true,
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी (Hindi)',
    bcp47: 'hi-IN',
    providerSupported: true,
  },
  {
    code: 'en',
    name: 'English',
    nativeName: 'English (India)',
    bcp47: 'en-IN',
    providerSupported: true,
  },
];

export const VALID_ENGINE_VOICE_LANGS = new Set<LanguageCode>(['as', 'bn', 'hi', 'en']);

export const AVAILABLE_TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-3.8-flash-tts',
];

export function createDefaultVoiceConfig(): VoiceEngineConfig {
  return {
    provider: 'gemini-tts',
    primaryModel: 'gemini-3.8-flash-lite-tts',
    fallbackModels: ['gemini-3.8-flash-tts'],
    voiceGenderDefault: 'female',
    enabledLanguages: {
      as: true,
      bn: true,
      hi: true,
      en: true,
    },
    autoSyncEnabled: true,
    autoSyncIntervalMs: AUTO_SYNC_INTERVAL_MS,
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultVoiceUsageStats(): VoiceUsageStats {
  return {
    totalTtsRequests: 0,
    cacheHits: 0,
    failedRequests: 0,
    totalCharactersSynthesized: 0,
    estimatedCostUsd: 0,
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function createDefaultAutoSyncState(): AutoSyncSchedulerState {
  const now = Date.now();
  return {
    enabled: true,
    isRunning: false,
    intervalMs: AUTO_SYNC_INTERVAL_MS,
    lastRunAt: null,
    nextRunAt: new Date(now + AUTO_SYNC_INTERVAL_MS).toISOString(),
    lastDurationMs: 0,
    lastSummary: 'Auto-sync scheduled every 1 hour for Assamese voice & Recorded Video lessons.',
    generatedLessonsCount: 0,
    generatedAudioClipsCount: 0,
    recentChapters: [],
  };
}

export function isSafeAudioId(id: string): boolean {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{4,128}$/.test(id);
}

export function ensureVoiceAudioDir(voiceAudioDir: string): void {
  if (!fs.existsSync(voiceAudioDir)) {
    fs.mkdirSync(voiceAudioDir, { recursive: true });
  }
}

export function resolveSafeAudioFilePath(voiceAudioDir: string, rawAudioId: string): string | null {
  const cleanId = rawAudioId.replace(/\.wav$/i, '').trim();
  if (!isSafeAudioId(cleanId)) return null;
  const baseResolved = path.resolve(voiceAudioDir);
  const filePath = path.resolve(baseResolved, `${cleanId}.wav`);
  if (!filePath.startsWith(baseResolved + path.sep)) {
    return null;
  }
  return filePath;
}

export function computeTextHash(normalizedText: string): string {
  return crypto.createHash('sha256').update(normalizedText, 'utf8').digest('hex').slice(0, 24);
}

export function computeClipLookupKey(
  language: LanguageCode,
  gender: VoiceGender,
  normalizedText: string
): string {
  return `${language}::${gender}::${computeTextHash(normalizedText)}`;
}

export function computeDeterministicAudioId(params: {
  language: LanguageCode;
  gender: VoiceGender;
  provider: string;
  normalizedText: string;
}): string {
  const digest = crypto
    .createHash('sha256')
    .update(
      `${params.provider}::${params.language}::${params.gender}::${params.normalizedText}`,
      'utf8'
    )
    .digest('hex')
    .slice(0, 24);
  return `aud_${params.language}_${digest}`;
}

export function parseWavDurationSeconds(buf: Buffer): number {
  if (
    buf.length < 44 ||
    buf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    buf.subarray(8, 12).toString('ascii') !== 'WAVE'
  ) {
    return 0;
  }
  const byteRate = buf.readUInt32LE(28) || 48000;
  let dataSize = buf.length - 44;
  // Walk chunks safely to locate exact 'data' chunk size if extra metadata subchunks exist
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, Math.max(0, buf.length - (offset + 8)));
      break;
    }
    if (chunkSize === 0 || offset + 8 + chunkSize > buf.length) break;
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  if (byteRate <= 0) return 0;
  return Number(Math.max(0.1, dataSize / byteRate).toFixed(2));
}

export function ensureWavBufferAndMeta(
  rawBase64: string,
  rawMimeType?: string
): {
  wavBuffer: Buffer;
  base64: string;
  durationSeconds: number;
  byteSize: number;
  sampleRate: number;
} {
  const rawBuf = Buffer.from(rawBase64, 'base64');
  if (
    rawBuf.length >= 44 &&
    rawBuf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    rawBuf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    const sampleRate = rawBuf.readUInt32LE(24) || 24000;
    const durationSeconds = parseWavDurationSeconds(rawBuf);
    return {
      wavBuffer: rawBuf,
      base64: rawBase64,
      durationSeconds,
      byteSize: rawBuf.length,
      sampleRate,
    };
  }

  const rateMatch = (rawMimeType || '').match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) || 24000 : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = rawBuf.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 4, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 4, 'ascii');
  header.write('fmt ', 12, 4, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 4, 'ascii');
  header.writeUInt32LE(dataSize, 40);

  const wavBuffer = Buffer.concat([header, rawBuf]);
  const durationSeconds = Number(Math.max(0.1, dataSize / Math.max(1, byteRate)).toFixed(2));
  return {
    wavBuffer,
    base64: wavBuffer.toString('base64'),
    durationSeconds,
    byteSize: wavBuffer.length,
    sampleRate,
  };
}

export function writeWavAssetToDisk(
  voiceAudioDir: string,
  audioId: string,
  wavBuffer: Buffer
): boolean {
  ensureVoiceAudioDir(voiceAudioDir);
  const targetPath = resolveSafeAudioFilePath(voiceAudioDir, audioId);
  if (!targetPath) return false;
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, wavBuffer);
  fs.renameSync(tmpPath, targetPath);
  return true;
}

export function readWavAssetFromDisk(voiceAudioDir: string, audioId: string): Buffer | null {
  const targetPath = resolveSafeAudioFilePath(voiceAudioDir, audioId);
  if (!targetPath || !fs.existsSync(targetPath)) return null;
  try {
    return fs.readFileSync(targetPath);
  } catch {
    return null;
  }
}

export function deleteWavAssetFromDisk(voiceAudioDir: string, audioId: string): boolean {
  const targetPath = resolveSafeAudioFilePath(voiceAudioDir, audioId);
  if (!targetPath || !fs.existsSync(targetPath)) return false;
  try {
    fs.unlinkSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

export function buildLanguageSettingsList(config: VoiceEngineConfig): VoiceLanguageSetting[] {
  return SUPPORTED_VOICE_LANGUAGES.map((item) => ({
    ...item,
    enabled: Boolean(config.enabledLanguages?.[item.code] ?? true),
  }));
}

const ALLOWED_TTS_MODEL_SET = new Set(AVAILABLE_TTS_MODELS);

export function buildModelChainFromConfig(config: VoiceEngineConfig): string[] {
  const list = [config.primaryModel, ...(config.fallbackModels || []), ...AVAILABLE_TTS_MODELS];
  const filtered = Array.from(
    new Set(
      list
        .map((m) => (typeof m === 'string' ? m.trim() : ''))
        .filter((m) => m.length > 0 && ALLOWED_TTS_MODEL_SET.has(m))
    )
  );
  return filtered.length > 0 ? filtered : [...AVAILABLE_TTS_MODELS];
}

type GenResp = Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>;

export type TtsRetryRunner = (
  ai: GoogleGenAI,
  models: string[],
  buildRequest: (
    model: string
  ) => Parameters<GoogleGenAI['models']['generateContent']>[0],
  options?: { maxPrimaryRetries?: number; maxFallbackRetries?: number }
) => Promise<GenResp>;

export async function synthesizeSpeechViaProvider(params: {
  ai: GoogleGenAI;
  retryRunner: TtsRetryRunner;
  config: VoiceEngineConfig;
  text: string;
  language: LanguageCode;
  gender: VoiceGender;
  teacherName: string;
}): Promise<{
  wavBuffer: Buffer;
  base64: string;
  durationSeconds: number;
  byteSize: number;
  modelUsed: string;
}> {
  const { ai, retryRunner, config, text, language, gender, teacherName } = params;
  const modelChain = buildModelChainFromConfig(config);

  const langLabelMap: Record<LanguageCode, string> = {
    en: 'English',
    as: 'Assamese (অসমীয়া)',
    hi: 'Hindi (हिन्दी)',
    bn: 'Bengali (বাংলা)',
  };

  const speechStyleByLanguage: Record<LanguageCode, string> = {
    en: 'Sweet, clear, calm, melodic Indian-English female classroom narrator speaking strictly in English at a gentle, natural cadence (never harsh or rushed, and never mentioning any person or teacher names).',
    as: 'Sweet, clear, pleasant, melodic native Assamese (অসমীয়া, Assam, India) female classroom narrator speaking pure, authentic Assamese with warm intonation, natural pauses at দাড়ি (।) and commas, and zero language switching or fictional names.',
    hi: 'Sweet, clear, calm, melodic native Hindi (हिन्दी, India) female classroom narrator speaking standard Hindi at a gentle, natural cadence with warm clarity and zero language switching or fictional names.',
    bn: 'Sweet, clear, pleasant, melodic native Bengali (বাংলা, India & Bangladesh) female classroom narrator speaking authentic standard Bengali with warm articulation, natural pauses at দাড়ি (।) and commas, and zero language switching or fictional names.',
  };

  // Always prefer female voices ('Zephyr' for English, 'Kore' for Assamese/Hindi/Bangla)
  const voiceName = gender === 'male' ? 'Charon' : language === 'en' ? 'Zephyr' : 'Kore';
  const styleDirective = speechStyleByLanguage[language];
  const framedPromptText =
    language === 'en'
      ? text
      : language === 'bn'
        ? `Read aloud every word of the following Bengali (বাংলা) classroom narration in a sweet, clear, calm female narrator voice with authentic Bengali pronunciation (never translate, skip words, or switch language):\n${text}`
        : `Read aloud the following ${langLabelMap[language]} text clearly in a sweet, calm, pleasant female narrator voice (speak strictly in ${langLabelMap[language]} without translating or adding commentary):\n${text}`;

  const contentsPlain = [
    {
      role: 'user',
      parts: [{ text: framedPromptText }],
    },
  ];

  let response: GenResp;
  let modelUsed = modelChain[0] || 'gemini-3.8-flash-lite-tts';

  try {
    response = await retryRunner(
      ai,
      modelChain,
      (model) => {
        modelUsed = model;
        const supportsSpeechMetadata = model.startsWith('gemini-3.8-');
        const contents = supportsSpeechMetadata
          ? [
              {
                role: 'user',
                parts: [
                  {
                    text,
                    speechMetadata: { style: styleDirective },
                  },
                ],
              },
            ]
          : contentsPlain;
        return {
          model,
          contents: contents as unknown as Parameters<
            GoogleGenAI['models']['generateContent']
          >[0]['contents'],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        };
      },
      { maxPrimaryRetries: 1, maxFallbackRetries: 0 }
    );
  } catch (primaryTtsErr) {
    const errMsg = primaryTtsErr instanceof Error ? primaryTtsErr.message : String(primaryTtsErr);
    if (
      errMsg.includes('speechMetadata') ||
      errMsg.includes('speechConfig') ||
      errMsg.includes('INVALID_ARGUMENT')
    ) {
      try {
        response = await retryRunner(
          ai,
          modelChain,
          (model) => {
            modelUsed = model;
            return {
              model,
              contents: contentsPlain,
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            };
          },
          { maxPrimaryRetries: 0, maxFallbackRetries: 0 }
        );
      } catch (secondaryTtsErr) {
        const secMsg =
          secondaryTtsErr instanceof Error ? secondaryTtsErr.message : String(secondaryTtsErr);
        if (secMsg.includes('speechConfig') || secMsg.includes('INVALID_ARGUMENT')) {
          response = await retryRunner(
            ai,
            modelChain,
            (model) => {
              modelUsed = model;
              return {
                model,
                contents: contentsPlain,
                config: {
                  responseModalities: ['AUDIO'],
                },
              };
            },
            { maxPrimaryRetries: 0, maxFallbackRetries: 0 }
          );
        } else {
          throw secondaryTtsErr;
        }
      }
    } else {
      throw primaryTtsErr;
    }
  }

  let candidateParts = response.candidates?.[0]?.content?.parts || [];
  let inlinePart = candidateParts.find((p) => Boolean(p?.inlineData?.data))?.inlineData;
  let base64Audio = inlinePart?.data;

  if (!base64Audio) {
    try {
      const retryResp = await retryRunner(
        ai,
        modelChain,
        (model) => {
          modelUsed = model;
          return {
            model,
            contents: [{ role: 'user', parts: [{ text }] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName } },
              },
            },
          };
        },
        { maxPrimaryRetries: 0, maxFallbackRetries: 0 }
      );
      candidateParts = retryResp.candidates?.[0]?.content?.parts || [];
      inlinePart = candidateParts.find((p) => Boolean(p?.inlineData?.data))?.inlineData;
      base64Audio = inlinePart?.data;
    } catch {
      // handled cleanly below
    }
  }

  if (!base64Audio) {
    throw new Error('AI voice returned empty audio data.');
  }

  const wavMeta = ensureWavBufferAndMeta(base64Audio, inlinePart?.mimeType);
  return {
    ...wavMeta,
    modelUsed,
  };
}

export function extractAssameseLessonChunks(
  lesson: AITeachingLesson,
  maxClips = 12
): string[] {
  const rawNarrations: string[] = [];

  if (lesson.chapterTitle && lesson.teacherIntro) {
    rawNarrations.push(`${lesson.chapterTitle}. ${lesson.teacherIntro}`);
  }
  for (let i = 0; i < Math.min(4, lesson.stepByStepExplanation.length); i++) {
    const step = lesson.stepByStepExplanation[i];
    rawNarrations.push(`স্তৰ ${i + 1}: ${step.heading}। ${step.explanation}`);
  }
  if (lesson.keyDefinitionsAndFormulas.length > 0) {
    rawNarrations.push(
      `পৰীক্ষাৰ বাবে মূল সূত্ৰ আৰু টিপ্‌ছ: ${lesson.keyDefinitionsAndFormulas.slice(0, 3).join('। ')}`
    );
  }
  if (lesson.mcqs.length > 0) {
    const mcq = lesson.mcqs[0];
    const letter = ['A', 'B', 'C', 'D'][mcq.correctIndex] || 'A';
    const ansText = mcq.options[mcq.correctIndex] || '';
    rawNarrations.push(
      `বহুবিকল্পীয় প্ৰশ্ন 1: ${mcq.question}। সঠিক উত্তৰ হৈছে বিকল্প ${letter}, ${ansText}। ${mcq.explanation}`
    );
  }
  if (lesson.qa2Marks.length > 0) {
    const qa = lesson.qa2Marks[0];
    rawNarrations.push(`অনুশীলনী 2 নম্বৰৰ প্ৰশ্ন 1: ${qa.question}। উত্তৰ: ${qa.answer}`);
  }

  const out: string[] = [];
  const seen = new Set<string>();
  const chunkLimit = getSpeechChunkLimit('as');
  for (const raw of rawNarrations) {
    const normalized = normalizeTextForSpeech(raw, 'as').slice(0, 1150).trim();
    const chunks = splitSpeechChunks(normalized, chunkLimit);
    for (const chunk of chunks) {
      const clean = chunk.trim();
      if (clean.length < 2 || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
      if (out.length >= maxClips) return out;
    }
  }
  return out;
}

export function recordVoiceError(
  errors: VoiceErrorRecord[],
  entry: {
    code: VoiceErrorCode | string;
    language: string;
    chapterId?: string;
    message: string;
    model?: string;
  }
): VoiceErrorRecord[] {
  const next: VoiceErrorRecord = {
    id: `verr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    code: entry.code,
    language: entry.language,
    ...(entry.chapterId ? { chapterId: entry.chapterId } : {}),
    message: String(entry.message || 'Voice error').slice(0, 320),
    ...(entry.model ? { model: entry.model } : {}),
    createdAt: new Date().toISOString(),
  };
  return [next, ...errors].slice(0, 150);
}

export function estimateTtsCostUsd(charCount: number): number {
  // Approximate educational flash TTS pricing estimate (~$0.000015 per char)
  return Number((charCount * 0.000015).toFixed(5));
}

export function buildVoiceAssetRecord(params: {
  audioId: string;
  language: LanguageCode;
  chapterId?: string;
  lessonId?: string;
  voiceProvider: string;
  voiceModel: string;
  voiceGender: VoiceGender;
  teacherName: string;
  durationSeconds: number;
  byteSize: number;
  normalizedText: string;
  firebaseStorageUrl?: string;
}): VoiceAssetRecord {
  const now = new Date().toISOString();
  return {
    audioId: params.audioId,
    language: params.language,
    ...(params.chapterId ? { chapterId: params.chapterId } : {}),
    ...(params.lessonId ? { lessonId: params.lessonId } : {}),
    voiceProvider: params.voiceProvider,
    voiceModel: params.voiceModel,
    voiceGender: params.voiceGender,
    teacherName: params.teacherName,
    audioUrl: `/api/voice/audio/${params.audioId}.wav`,
    ...(params.firebaseStorageUrl ? { firebaseStorageUrl: params.firebaseStorageUrl } : {}),
    durationSeconds: params.durationSeconds,
    format: 'audio/wav',
    byteSize: params.byteSize,
    textPreview: params.normalizedText.slice(0, 160),
    textHash: computeTextHash(params.normalizedText),
    status: 'ready',
    createdAt: now,
    updatedAt: now,
  };
}
