import { SpeechLanguageCode } from '../types/edu';
import { logVoiceErrorToFirestore, saveVoiceAssetMetadataToFirestore } from '../lib/firebase';
import { fetchAIWithRetry } from './aiFetch';
import { getCachedVoiceClipFirst, saveVoiceClipToCacheAndFirestore } from './cacheStorage';
import {
  getSpeechChunkLimit,
  hasIndicScript,
  normalizeTextForSpeech,
  splitSpeechChunks,
} from './speechTextNormalizer';

const DEFAULT_NARRATOR_NAME = 'Amar Sapon Voice Narrator';
const DEFAULT_NARRATOR_AVATAR = 'slideshow';
const DEFAULT_VOICE_GENDER: 'male' | 'female' = 'female';

export type AudioPlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export type AudioTrackMode = 'recorded' | 'live' | 'lesson' | 'general';

export interface MediumVoiceTrackProfile {
  language: SpeechLanguageCode;
  label: string;
  primaryLocale: string;
  locales: string[];
  baseRate: number;
  pitchMale: number;
  pitchFemale: number;
  chunkLimit: number;
}

export const MEDIUM_VOICE_TRACKS: Record<SpeechLanguageCode, MediumVoiceTrackProfile> = {
  as: {
    language: 'as',
    label: 'অসমীয়া (Assamese)',
    primaryLocale: 'as-IN',
    locales: ['as-in', 'as'],
    baseRate: 0.91,
    pitchMale: 0.98,
    pitchFemale: 1.08,
    chunkLimit: 145,
  },
  hi: {
    language: 'hi',
    label: 'हिन्दी (Hindi)',
    primaryLocale: 'hi-IN',
    locales: ['hi-in', 'hi'],
    baseRate: 0.92,
    pitchMale: 0.98,
    pitchFemale: 1.08,
    chunkLimit: 185,
  },
  bn: {
    language: 'bn',
    label: 'বাংলা (Bengali)',
    primaryLocale: 'bn-BD',
    locales: ['bn-bd', 'bn-in', 'bn'],
    baseRate: 0.91,
    pitchMale: 0.98,
    pitchFemale: 1.08,
    chunkLimit: 145,
  },
  en: {
    language: 'en',
    label: 'English',
    primaryLocale: 'en-IN',
    locales: ['en-in', 'en-gb', 'en-us', 'en'],
    baseRate: 0.94,
    pitchMale: 0.98,
    pitchFemale: 1.07,
    chunkLimit: 195,
  },
};

export function getMediumVoiceTrackProfile(language: SpeechLanguageCode): MediumVoiceTrackProfile {
  return MEDIUM_VOICE_TRACKS[language] || MEDIUM_VOICE_TRACKS.as;
}

export interface AudioStatusSnapshot {
  id: string | null;
  state: AudioPlaybackState;
  engine: 'gemini-tts' | 'speech-synthesis' | 'caption-sync' | null;
  trackMode?: AudioTrackMode;
  language?: SpeechLanguageCode;
  voiceLabel?: string;
  usedFallbackVoice?: boolean;
  nativeVoiceMissing?: boolean;
  chunkIndex?: number;
  totalChunks?: number;
  chunks?: string[];
  activeChunkIndex?: number;
  activeChunkText?: string;
  elapsedSec?: number;
  totalDurationSec?: number;
  progressRatio?: number;
  downloadAudioId?: string;
  downloadUrl?: string;
  errorCode?: string;
  canRetry?: boolean;
  canContinue?: boolean;
  isMuted?: boolean;
  isSpeaking?: boolean;
  speechEnergy?: number;
  boundaryCharIndex?: number;
  boundaryLength?: number;
  boundaryTick?: number;
  message: string;
}

export interface BrowserVoiceInfo {
  language: SpeechLanguageCode;
  supported: boolean;
  matchType: 'native' | 'indic-fallback' | 'missing';
  voiceLabel: string;
  targetLocale: string;
  statusNote: string;
}

interface SpeechResumeContext {
  chunks: string[];
  nextChunkIdx: number;
  voice: SpeechSynthesisVoice | null;
  targetLocale: string;
  resumeFromCurrentChunk: () => void;
}

interface WebAudioChunkContext {
  buffer: AudioBuffer;
  source: AudioBufferSourceNode | null;
  startedAt: number;
  offsetSec: number;
  onChunkDone: (outcome: 'ended' | 'aborted' | 'failed') => void;
}

interface PlayAudioParamsSnapshot {
  id: string;
  text: string;
  language: SpeechLanguageCode;
  trackMode?: AudioTrackMode;
  subject?: string;
  teacherName?: string;
  voiceGender?: 'male' | 'female';
  playbackRate?: number;
  onStatus: (snapshot: AudioStatusSnapshot) => void;
  onFinished?: () => void;
  allowCaptionSyncFallback?: boolean;
  instantFallbackOnColdCache?: boolean;
  startAtChunk?: number;
}

interface ActiveSession {
  token: number;
  trackMode: AudioTrackMode;
  modeEpoch: number;
  mediumEpoch: number;
  id: string;
  language: SpeechLanguageCode;
  subject?: string;
  teacherName?: string;
  voiceGender: 'male' | 'female';
  playbackRate: number;
  audioEl: HTMLAudioElement | null;
  objectUrl: string | null;
  webAudioCtx: WebAudioChunkContext | null;
  abortController: AbortController | null;
  captionTimerId: number | null;
  captionRemainingMs: number;
  captionStartedAt: number;
  captionFallbackFn: ((idx: number) => void) | null;
  keepAliveTimerId: number | null;
  progressTimerId: number | null;
  activeUtterance: SpeechSynthesisUtterance | null;
  engine: 'gemini-tts' | 'speech-synthesis' | 'caption-sync' | null;
  voiceLabel?: string;
  usedFallbackVoice?: boolean;
  nativeVoiceMissing?: boolean;
  chunkIndex?: number;
  totalChunks?: number;
  chunks?: string[];
  chunkDurationsSec: number[];
  chunkAudioIds: Array<string | undefined>;
  chunkAudioUrls: Array<string | undefined>;
  chunkBase64Map: Record<number, string>;
  activeChunkIndex?: number;
  activeChunkText?: string;
  elapsedSec: number;
  totalDurationSec: number;
  progressRatio: number;
  downloadAudioId?: string;
  downloadUrl?: string;
  errorCode?: string;
  canRetry?: boolean;
  canContinue?: boolean;
  speechCtx: SpeechResumeContext | null;
  isPaused: boolean;
  isSpeakingNow: boolean;
  speechEnergy: number;
  boundaryCharIndex?: number;
  boundaryLength?: number;
  boundaryTick: number;
  sourceParams: PlayAudioParamsSnapshot;
  jumpRequestedIdx: number | null;
  onStatus: (snapshot: AudioStatusSnapshot) => void;
  onFinished?: () => void;
}

// Valid 46-byte silent PCM WAV data URI used to unlock mobile iOS Safari / Android Chrome audio synchronously
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sessionCounter = 0;
let activeSession: ActiveSession | null = null;
let lastRecoverableErrorSession: {
  params: PlayAudioParamsSnapshot;
  failedChunkIndex: number;
  totalChunks: number;
} | null = null;
let sharedAudioContext: AudioContext | null = null;
let sharedGainNode: GainNode | null = null;
let sharedAnalyserNode: AnalyserNode | null = null;
let sharedAnalyserData: Uint8Array<ArrayBuffer> | null = null;
let persistentAudioEl: HTMLAudioElement | null = null;
let globalAudioMuted = false;

interface CachedVoiceVoiceEntry {
  audioBase64: string;
  mimeType: string;
  audioId?: string;
  audioUrl?: string;
  durationSeconds?: number;
}

// Client-side per-medium bounded TTS audio cache & per-mode/medium abort epochs
const ttsCacheByMedium: Record<SpeechLanguageCode, Map<string, CachedVoiceVoiceEntry>> = {
  as: new Map(),
  hi: new Map(),
  bn: new Map(),
  en: new Map(),
};
const inflightPreloadsByMedium: Record<
  SpeechLanguageCode,
  Map<string, Promise<CachedVoiceVoiceEntry | null>>
> = {
  as: new Map(),
  hi: new Map(),
  bn: new Map(),
  en: new Map(),
};
const mediumCooldownUntil: Record<SpeechLanguageCode, number> = {
  as: 0,
  hi: 0,
  bn: 0,
  en: 0,
};
const modeEpochCounters: Record<AudioTrackMode, number> = {
  recorded: 0,
  live: 0,
  lesson: 0,
  general: 0,
};
const mediumEpochCounters: Record<SpeechLanguageCode, number> = {
  as: 0,
  hi: 0,
  bn: 0,
  en: 0,
};

function getMediumCache(language: SpeechLanguageCode): Map<string, CachedVoiceVoiceEntry> {
  return ttsCacheByMedium[language] || ttsCacheByMedium.as;
}

function getMediumInflight(
  language: SpeechLanguageCode
): Map<string, Promise<CachedVoiceVoiceEntry | null>> {
  return inflightPreloadsByMedium[language] || inflightPreloadsByMedium.as;
}

function isSessionValid(session: ActiveSession | null, token: number): boolean {
  if (!session || activeSession?.token !== token) return false;
  return (
    modeEpochCounters[session.trackMode] === session.modeEpoch &&
    mediumEpochCounters[session.language] === session.mediumEpoch
  );
}

let clientTtsNetworkQueue: Promise<void> = Promise.resolve();
let lastClientTtsFetchAt = 0;
let activeInteractiveTtsCount = 0;

async function enqueueClientTtsNetwork<T>(fn: () => Promise<T>, minGapMs = 260): Promise<T> {
  const prev = clientTtsNetworkQueue;
  let release!: () => void;
  clientTtsNetworkQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    const gap = Date.now() - lastClientTtsFetchAt;
    if (gap < minGapMs) {
      await new Promise((resolve) => window.setTimeout(resolve, minGapMs - gap));
    }
    lastClientTtsFetchAt = Date.now();
    return await fn();
  } finally {
    release();
  }
}

let cachedVoiceEngineStatus: {
  fetchedAt: number;
  enabledLanguages: Record<string, boolean>;
} | null = null;

function buildClipCacheKey(
  language: SpeechLanguageCode,
  chunkText: string,
  subject?: string,
  voiceGender: 'male' | 'female' = 'female',
  trackMode: AudioTrackMode = 'general'
): string {
  return `${language}::${trackMode}::${subject || 'general'}::${voiceGender}::${chunkText}`;
}

function buildVoiceStoreSubject(subject?: string, voiceGender: 'male' | 'female' = 'female'): string {
  const base = (subject || 'general').trim();
  return `${base}_${voiceGender}`;
}

export function getActiveAudioMuted(): boolean {
  return globalAudioMuted;
}

export function setActiveAudioMuted(muted: boolean): boolean {
  globalAudioMuted = Boolean(muted);
  if (persistentAudioEl) {
    try {
      persistentAudioEl.muted = globalAudioMuted;
    } catch {
      // ignore
    }
  }
  if (activeSession?.audioEl) {
    try {
      activeSession.audioEl.muted = globalAudioMuted;
    } catch {
      // ignore
    }
  }
  if (sharedGainNode && sharedAudioContext) {
    try {
      sharedGainNode.gain.setValueAtTime(
        globalAudioMuted ? 0 : 1,
        sharedAudioContext.currentTime
      );
    } catch {
      sharedGainNode.gain.value = globalAudioMuted ? 0 : 1;
    }
  }
  if (activeSession) {
    const s = activeSession;
    const isActuallySpeaking = Boolean(!globalAudioMuted && !s.isPaused && s.isSpeakingNow);
    s.speechEnergy = isActuallySpeaking ? Math.max(0.28, s.speechEnergy || 0.48) : 0;
    notify(s, {
      state: s.isPaused ? 'paused' : s.engine ? (s.isSpeakingNow ? 'playing' : 'loading') : 'loading',
      engine: s.engine,
      isMuted: globalAudioMuted,
      isSpeaking: isActuallySpeaking,
      speechEnergy: s.speechEnergy,
      message: s.isPaused
        ? getLocalizedStatus(
            s.language,
            'paused',
            undefined,
            formatChunkProgress(s.chunkIndex, s.totalChunks)
          )
        : s.engine === 'gemini-tts'
          ? getLocalizedStatus(
              s.language,
              s.isSpeakingNow ? 'playing_ai' : 'loading',
              undefined,
              formatChunkProgress(s.chunkIndex, s.totalChunks)
            )
          : s.engine === 'caption-sync'
            ? getLocalizedStatus(
                s.language,
                s.nativeVoiceMissing ? 'playing_caption_missing_voice' : 'playing_caption_sync',
                undefined,
                formatChunkProgress(s.chunkIndex, s.totalChunks)
              )
            : getLocalizedStatus(
                s.language,
                s.usedFallbackVoice ? 'playing_fallback' : 'playing_browser',
                s.voiceLabel,
                formatChunkProgress(s.chunkIndex, s.totalChunks)
              ),
    });
  }
  return globalAudioMuted;
}

export function setActiveAudioPlaybackRate(rate: number): void {
  const safeRate = Math.max(0.75, Math.min(2, Number.isFinite(rate) ? rate : 1));
  if (!activeSession) return;
  activeSession.playbackRate = safeRate;
  if (activeSession.audioEl) {
    try {
      activeSession.audioEl.playbackRate = safeRate;
    } catch {
      // ignore playbackRate error on unready element
    }
  }
  if (activeSession.webAudioCtx?.source) {
    try {
      activeSession.webAudioCtx.source.playbackRate.value = safeRate;
    } catch {
      // ignore
    }
  }
}

function estimateChunkDurationSec(text: string): number {
  return Number(Math.max(1.8, Math.min(18, (text || '').length * 0.068)).toFixed(2));
}

function computeWavDurationFromBase64(base64: string): number {
  try {
    const bytes = base64ToUint8Array(base64);
    if (bytes.length < 44) return 2.5;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const byteRate = view.getUint32(28, true) || 48000;
    const dataSize = Math.max(0, bytes.length - 44);
    return Number(Math.max(0.2, dataSize / Math.max(1, byteRate)).toFixed(2));
  } catch {
    return 3.0;
  }
}

function syncSessionTiming(session: ActiveSession, currentChunkOffsetSec = 0): void {
  const durations = session.chunkDurationsSec || [];
  const total = durations.reduce((acc, d) => acc + (d > 0 ? d : 2.5), 0);
  const idx = Math.max(0, Math.min(session.activeChunkIndex ?? 0, Math.max(0, durations.length - 1)));
  let before = 0;
  for (let i = 0; i < idx; i++) {
    before += durations[i] > 0 ? durations[i] : 2.5;
  }
  const currentDur = durations[idx] > 0 ? durations[idx] : 2.5;
  const elapsed = Math.min(total, before + Math.min(currentDur, Math.max(0, currentChunkOffsetSec)));
  session.totalDurationSec = Number(total.toFixed(1));
  session.elapsedSec = Number(elapsed.toFixed(1));
  session.progressRatio = total > 0 ? Math.max(0, Math.min(1, elapsed / total)) : 0;
  session.downloadAudioId = session.chunkAudioIds[idx];
  session.downloadUrl = session.chunkAudioUrls[idx];
}

function computeWordBoundsAtRatio(
  text: string,
  ratio: number
): { charIndex: number; length: number } | null {
  if (!text) return null;
  const clamped = Math.max(0, Math.min(0.999, ratio));
  const rawPos = Math.floor(clamped * text.length);
  let start = rawPos;
  while (start > 0 && !/\s/.test(text[start - 1])) {
    start -= 1;
  }
  while (start < text.length && /\s/.test(text[start])) {
    start += 1;
  }
  if (start >= text.length) return null;
  let end = start;
  while (end < text.length && !/\s/.test(text[end])) {
    end += 1;
  }
  return { charIndex: start, length: Math.max(1, end - start) };
}

function readWebAudioSpeechEnergy(fallbackTimeSec = 0): number {
  if (globalAudioMuted) return 0;
  if (sharedAnalyserNode && sharedAnalyserData) {
    try {
      sharedAnalyserNode.getByteTimeDomainData(sharedAnalyserData);
      let sumSquares = 0;
      for (let i = 0; i < sharedAnalyserData.length; i++) {
        const normalized = (sharedAnalyserData[i] - 128) / 128;
        sumSquares += normalized * normalized;
      }
      const rms = Math.sqrt(sumSquares / sharedAnalyserData.length);
      if (rms > 0.004) {
        return Number(Math.min(1, Math.max(0.18, rms * 4.2)).toFixed(2));
      }
      return 0.06;
    } catch {
      // fallback below
    }
  }
  const wave = 0.45 + 0.35 * Math.abs(Math.sin(fallbackTimeSec * 7.2));
  return Number(Math.min(1, Math.max(0.2, wave)).toFixed(2));
}

function notify(
  session: ActiveSession | null,
  partial: Omit<AudioStatusSnapshot, 'id' | 'language'>
) {
  if (!session || !isSessionValid(session, session.token)) return;
  const effectiveEngine = partial.engine !== undefined ? partial.engine : session.engine;
  const isSpeaking = Boolean(
    partial.state === 'playing' &&
      !globalAudioMuted &&
      !session.isPaused &&
      (partial.isSpeaking !== undefined ? partial.isSpeaking : session.isSpeakingNow) &&
      (effectiveEngine === 'gemini-tts' || effectiveEngine === 'speech-synthesis')
  );
  const rawEnergy = isSpeaking
    ? partial.speechEnergy !== undefined
      ? partial.speechEnergy
      : session.speechEnergy || 0.48
    : 0;

  session.onStatus({
    id: partial.state === 'idle' ? null : session.id,
    trackMode: session.trackMode,
    language: session.language,
    voiceLabel: session.voiceLabel,
    usedFallbackVoice: session.usedFallbackVoice,
    nativeVoiceMissing: session.nativeVoiceMissing,
    chunkIndex: session.chunkIndex,
    totalChunks: session.totalChunks,
    chunks: session.chunks,
    activeChunkIndex: session.activeChunkIndex,
    activeChunkText: session.activeChunkText,
    elapsedSec: session.elapsedSec,
    totalDurationSec: session.totalDurationSec,
    progressRatio: session.progressRatio,
    downloadAudioId: session.downloadAudioId,
    downloadUrl: session.downloadUrl,
    errorCode: session.errorCode,
    canRetry: session.canRetry,
    canContinue: session.canContinue,
    isMuted: globalAudioMuted,
    isSpeaking,
    speechEnergy: Number(Math.max(0, Math.min(1, rawEnergy)).toFixed(2)),
    boundaryCharIndex: session.boundaryCharIndex,
    boundaryLength: session.boundaryLength,
    boundaryTick: session.boundaryTick,
    ...partial,
    ...(isSpeaking ? {} : { isSpeaking: false, speechEnergy: 0 }),
  });
}

function getMediumDisplayLabel(lang: SpeechLanguageCode): string {
  return getMediumVoiceTrackProfile(lang).label;
}

function getRetryLocale(lang: SpeechLanguageCode): 'en' | 'as' | 'hi' | 'bn' {
  return lang;
}

function formatChunkProgress(chunkIndex?: number, totalChunks?: number): string {
  if (!totalChunks || totalChunks <= 1 || !chunkIndex) return '';
  return ` (${chunkIndex}/${totalChunks})`;
}

function getLocalizedStatus(
  lang: SpeechLanguageCode,
  key:
    | 'loading'
    | 'playing_ai'
    | 'playing_browser'
    | 'playing_fallback'
    | 'playing_caption_sync'
    | 'playing_caption_missing_voice'
    | 'paused'
    | 'playback_error'
    | 'blocked',
  extra?: string,
  progressSuffix = ''
): string {
  const mediumLabel = getMediumDisplayLabel(lang);
  switch (key) {
    case 'loading':
      if (lang === 'as') return `${mediumLabel} অডিঅ’ সাজু কৰা হৈছে${progressSuffix}...`;
      if (lang === 'hi') return `${mediumLabel} ऑडियो तैयार किया जा रहा है${progressSuffix}...`;
      if (lang === 'bn') return `${mediumLabel} অডিও প্রস্তুত করা হচ্ছে${progressSuffix}...`;
      return `Preparing ${mediumLabel} voice${progressSuffix}...`;

    case 'playing_ai':
      if (lang === 'as') return `অসমীয়া AI কণ্ঠ চলি আছে · ${mediumLabel}${progressSuffix}`;
      if (lang === 'hi') return `AI आवाज़ चल रही है · ${mediumLabel}${progressSuffix}`;
      if (lang === 'bn') return `বাংলা AI কণ্ঠ চলছে · ${mediumLabel}${progressSuffix}`;
      return `Playing AI English voice · ${mediumLabel}${progressSuffix}`;

    case 'playing_browser':
      if (lang === 'as') return `অসমীয়া ভইচত পঢ়া হৈছে (${extra || 'as-IN'})${progressSuffix}`;
      if (lang === 'hi') return `${mediumLabel} आवाज़ में पढ़ा जा रहा है (${extra || 'Voice'})${progressSuffix}`;
      if (lang === 'bn') return `বাংলা ভয়েসে পড়া হচ্ছে (${extra || 'bn-BD / bn-IN'})${progressSuffix}`;
      return `Speaking ${mediumLabel} (${extra || 'Browser Voice'})${progressSuffix}`;

    case 'playing_fallback':
      if (lang === 'as') {
        return `অসমীয়া কণ্ঠত (${extra || 'as-IN'}) পঢ়া হৈছে${progressSuffix}`;
      }
      if (lang === 'hi') {
        return `${mediumLabel} आवाज़ (${extra || 'hi-IN'}) में पढ़ा जा रहा है${progressSuffix}`;
      }
      if (lang === 'bn') {
        return `বাংলা ভয়েসে (${extra || 'bn-IN / bn-BD'}) পড়া হচ্ছে${progressSuffix}`;
      }
      return `Speaking ${mediumLabel} (${extra || 'en-IN'})${progressSuffix}`;

    case 'playing_caption_sync':
      if (lang === 'as') {
        return `অসমীয়া · AI ও ডিভাইচ ভইচ সাময়িকভাৱে ব্যস্ত, লাইভ হোৱাইটবৰ্ড ও কেপচন চিন্ক হৈ চলি আছে${progressSuffix}`;
      }
      if (lang === 'hi') {
        return `${mediumLabel} · AI आवाज़ अस्थायी रूप से व्यस्त है, लाइव कैप्शन सिंक मोड में क्लास चल रही है${progressSuffix}`;
      }
      if (lang === 'bn') {
        return `${mediumLabel} · AI ও ডিভাইস ভয়েস সাময়িকভাবে ব্যস্ত, লাইভ ক্যাপশন সিঙ্ক মোডে চলছে${progressSuffix}`;
      }
      return `${mediumLabel} · AI voice temporarily busy — continuing with live synced captions${progressSuffix}`;

    case 'playing_caption_missing_voice':
      if (lang === 'as') {
        return `অসমীয়া · নেটিভ ভইচ অনুপলব্ধ, লাইভ অসমীয়া কেপচন ও ব’ৰ্ড চিন্ক হৈ আছে${progressSuffix}`;
      }
      if (lang === 'hi') {
        return `${mediumLabel} · कैप्शन व टेक्स्ट स्क्रीन पर सिंक हैं${progressSuffix}`;
      }
      if (lang === 'bn') {
        return `${mediumLabel} · নেটিভ ভয়েস অনুপলব্ধ, লাইভ বাংলা ক্যাপশন ও বোর্ড সিঙ্ক চলছে${progressSuffix}`;
      }
      return `${mediumLabel} · On-screen live captions synchronized${progressSuffix}`;

    case 'paused':
      if (lang === 'as') return `${mediumLabel} অডিঅ’ বিৰতি দিয়া হৈছে${progressSuffix}`;
      if (lang === 'hi') return `${mediumLabel} ऑडियो रोका गया है (Paused)${progressSuffix}`;
      if (lang === 'bn') return `${mediumLabel} অডিও বিরতিতে আছে (Paused)${progressSuffix}`;
      return `${mediumLabel} audio paused${progressSuffix}`;

    case 'playback_error':
      if (lang === 'as') {
        return `${mediumLabel} AI অডিঅ’ সাজু কৰোঁতে পলম হৈছে — অনুগ্ৰহ কৰি Retry টিপক।`;
      }
      if (lang === 'hi') {
        return `${mediumLabel} ऑडियो प्ले नहीं हो सका — कृपया Retry पर क्लिक करें।`;
      }
      if (lang === 'bn') {
        return `${mediumLabel} অডিও চালানো যায়নি — অনুগ্রহ করে Retry চাপুন।`;
      }
      return `Could not generate ${mediumLabel} audio right now — click Retry to try again.`;

    case 'blocked':
      if (lang === 'as') return 'ব্ৰাউজাৰে অডিঅ’ বন্ধ কৰিছে — পুনৰ Retry বা Play টিপক।';
      if (lang === 'hi') return 'ब्राउज़र ने ऑडियो रोका है — कृपया दोबारा Retry या Play दबाएं।';
      if (lang === 'bn') return 'ব্রাউজার অডিও ব্লক করেছে — আবার Retry বা Play চাপুন।';
      return 'Browser blocked autoplay — please click Retry or Play again.';
  }
}

function stopWebAudioSource(ctx: WebAudioChunkContext | null): void {
  if (!ctx?.source) return;
  try {
    ctx.source.onended = null;
    ctx.source.stop();
    ctx.source.disconnect();
  } catch {
    // ignore already-stopped AudioBufferSourceNode
  }
  ctx.source = null;
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
      sharedGainNode = null;
      sharedAnalyserNode = null;
      sharedAnalyserData = null;
    }
    if (!sharedGainNode) {
      sharedGainNode = sharedAudioContext.createGain();
      sharedGainNode.gain.value = globalAudioMuted ? 0 : 1;
      sharedAnalyserNode = sharedAudioContext.createAnalyser();
      sharedAnalyserNode.fftSize = 128;
      sharedAnalyserData = new Uint8Array(new ArrayBuffer(sharedAnalyserNode.fftSize));
      sharedGainNode.connect(sharedAnalyserNode);
      sharedAnalyserNode.connect(sharedAudioContext.destination);
    }
    return sharedAudioContext;
  } catch {
    return null;
  }
}

function getOrCreatePersistentAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!persistentAudioEl) {
      persistentAudioEl = new Audio();
      persistentAudioEl.preload = 'auto';
      (persistentAudioEl as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    }
    return persistentAudioEl;
  } catch {
    return null;
  }
}

/**
 * Unlocks AudioContext and blesses the reusable HTMLAudioElement synchronously inside
 * a user click/tap gesture so Android Chrome and iOS Safari allow playback even after
 * async API calls (TTS generation or Live Doubt answers).
 */
export function primeBrowserAudioPlayback(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;

  const ctx = getOrCreateAudioContext();
  if (ctx) {
    try {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const silentBuf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(sharedGainNode || ctx.destination);
      src.start(0);
    } catch {
      // ignore silent buffer unlock issues
    }
  }

  const el = getOrCreatePersistentAudioElement();
  if (el) {
    try {
      // Only prime with silent WAV if nothing is actively playing on it
      if (el.paused || !el.src || el.src === SILENT_WAV_DATA_URI) {
        el.onended = null;
        el.onerror = null;
        el.muted = globalAudioMuted;
        el.volume = 1;
        el.src = SILENT_WAV_DATA_URI;
        const p = el.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {});
        }
      }
    } catch {
      // ignore silent element prime error
    }
  }

  return el;
}

export function stopAudioForMode(mode: AudioTrackMode): void {
  modeEpochCounters[mode] += 1;
  if (activeSession?.trackMode === mode) {
    stopAllAppAudio();
  }
}

export function stopAudioForMedium(language: SpeechLanguageCode): void {
  mediumEpochCounters[language] += 1;
  if (activeSession?.language === language) {
    stopAllAppAudio();
  }
}

export function stopAllAppAudio(): void {
  const prev = activeSession;
  activeSession = null;
  sessionCounter += 1;

  if (prev) {
    if (prev.captionTimerId !== null) {
      window.clearTimeout(prev.captionTimerId);
      prev.captionTimerId = null;
    }
    if (prev.keepAliveTimerId !== null) {
      window.clearInterval(prev.keepAliveTimerId);
      prev.keepAliveTimerId = null;
    }
    if (prev.progressTimerId !== null) {
      window.clearInterval(prev.progressTimerId);
      prev.progressTimerId = null;
    }
    if (prev.abortController) {
      prev.abortController.abort();
      prev.abortController = null;
    }
    stopWebAudioSource(prev.webAudioCtx);
    prev.webAudioCtx = null;
    prev.activeUtterance = null;
    prev.speechCtx = null;
    prev.captionFallbackFn = null;
    prev.isSpeakingNow = false;
    prev.speechEnergy = 0;
    prev.boundaryCharIndex = undefined;
    prev.boundaryLength = undefined;
    prev.boundaryTick = 0;
    if (prev.audioEl) {
      try {
        prev.audioEl.onplaying = null;
        prev.audioEl.onwaiting = null;
        prev.audioEl.onpause = null;
        prev.audioEl.onended = null;
        prev.audioEl.onerror = null;
        prev.audioEl.pause();
        prev.audioEl.currentTime = 0;
      } catch {
        // ignore cleanup error
      }
      prev.audioEl = null;
    }
    if (prev.objectUrl) {
      try {
        URL.revokeObjectURL(prev.objectUrl);
      } catch {
        // ignore revoke error
      }
      prev.objectUrl = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech cancel error
      }
    }
    prev.onStatus({
      id: null,
      state: 'idle',
      engine: null,
      trackMode: prev.trackMode,
      language: prev.language,
      isMuted: globalAudioMuted,
      isSpeaking: false,
      speechEnergy: 0,
      boundaryTick: 0,
      message: '',
    });
  } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function jumpToActiveSentence(targetChunkIdx: number): void {
  if (!activeSession) return;
  const session = activeSession;
  const chunks = session.chunks || [];
  if (chunks.length === 0) return;
  const clamped = Math.max(0, Math.min(chunks.length - 1, Math.floor(targetChunkIdx)));

  if (session.engine === 'gemini-tts') {
    const wasPaused = session.isPaused;
    session.jumpRequestedIdx = clamped;
    session.isPaused = false;
    const hadSource = Boolean(session.webAudioCtx?.source);
    const pendingCtx = session.webAudioCtx;
    stopWebAudioSource(session.webAudioCtx);
    session.webAudioCtx = null;
    if (wasPaused && pendingCtx && !hadSource) {
      pendingCtx.onChunkDone('ended');
      return;
    }
    if (session.audioEl) {
      try {
        const handler = session.audioEl.onended;
        session.audioEl.pause();
        session.audioEl.currentTime = 0;
        if (typeof handler === 'function') {
          handler.call(session.audioEl, new Event('ended'));
        }
      } catch {
        // ignore
      }
    }
    return;
  }

  void playTextAudio({
    ...session.sourceParams,
    playbackRate: session.playbackRate,
    forceRestart: true,
    startAtChunk: clamped,
  });
}

export function previousActiveSentence(): void {
  if (!activeSession) return;
  const cur = activeSession.activeChunkIndex ?? 0;
  jumpToActiveSentence(Math.max(0, cur - 1));
}

export function nextActiveSentence(): void {
  if (!activeSession) return;
  const cur = activeSession.activeChunkIndex ?? 0;
  const max = Math.max(0, (activeSession.chunks?.length || 1) - 1);
  jumpToActiveSentence(Math.min(max, cur + 1));
}

export function seekActiveAudioProgress(ratio: number): void {
  if (!activeSession || !activeSession.chunks || activeSession.chunks.length === 0) return;
  const clampedRatio = Math.max(0, Math.min(1, ratio));
  const total = activeSession.totalDurationSec || activeSession.chunks.length * 3;
  const targetTime = clampedRatio * total;
  let accum = 0;
  for (let i = 0; i < activeSession.chunkDurationsSec.length; i++) {
    const dur = activeSession.chunkDurationsSec[i] || 3;
    if (accum + dur >= targetTime || i === activeSession.chunkDurationsSec.length - 1) {
      jumpToActiveSentence(i);
      return;
    }
    accum += dur;
  }
}

export async function retryActiveAudioFromFailedChunk(): Promise<void> {
  if (!lastRecoverableErrorSession) return;
  const snap = lastRecoverableErrorSession;
  await playTextAudio({
    ...snap.params,
    forceRestart: true,
    startAtChunk: snap.failedChunkIndex,
  });
}

export async function continueActiveAudioAfterError(): Promise<void> {
  if (!lastRecoverableErrorSession) return;
  const snap = lastRecoverableErrorSession;
  const nextIdx = Math.min(snap.totalChunks, snap.failedChunkIndex + 1);
  if (nextIdx >= snap.totalChunks) {
    lastRecoverableErrorSession = null;
    snap.params.onStatus({
      id: null,
      state: 'idle',
      engine: null,
      language: snap.params.language,
      message: '',
    });
    snap.params.onFinished?.();
    return;
  }
  await playTextAudio({
    ...snap.params,
    forceRestart: true,
    startAtChunk: nextIdx,
  });
}

export async function downloadActiveAudioWav(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const session = activeSession;
  if (!session) return false;

  const chunks = session.chunks || [];
  const collectedBuffers: Uint8Array[] = [];
  let sampleRate = 24000;

  for (let i = 0; i < chunks.length; i++) {
    const b64 = session.chunkBase64Map[i];
    if (!b64) continue;
    const raw = base64ToUint8Array(b64);
    if (raw.length > 44 && raw[0] === 0x52 && raw[1] === 0x49) {
      const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
      sampleRate = view.getUint32(24, true) || 24000;
      collectedBuffers.push(raw.subarray(44));
    }
  }

  let downloadHref: string | null = null;
  let shouldRevoke = false;

  if (collectedBuffers.length > 0) {
    const totalDataBytes = collectedBuffers.reduce((acc, b) => acc + b.length, 0);
    const header = new ArrayBuffer(44);
    const dv = new DataView(header);
    const writeStr = (off: number, str: string) => {
      for (let i = 0; i < str.length; i++) dv.setUint8(off + i, str.charCodeAt(i));
    };
    const byteRate = sampleRate * 2;
    writeStr(0, 'RIFF');
    dv.setUint32(4, 36 + totalDataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, 1, true);
    dv.setUint32(24, sampleRate, true);
    dv.setUint32(28, byteRate, true);
    dv.setUint16(32, 2, true);
    dv.setUint16(34, 16, true);
    writeStr(36, 'data');
    dv.setUint32(40, totalDataBytes, true);

    const blobParts: BlobPart[] = [header];
    for (const pcm of collectedBuffers) {
      const ab = pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength) as ArrayBuffer;
      blobParts.push(ab);
    }
    const blob = new Blob(blobParts, { type: 'audio/wav' });
    downloadHref = URL.createObjectURL(blob);
    shouldRevoke = true;
  } else if (session.downloadUrl) {
    downloadHref = `${session.downloadUrl}${session.downloadUrl.includes('?') ? '&' : '?'}download=1`;
  }

  if (!downloadHref) return false;
  const link = document.createElement('a');
  link.href = downloadHref;
  link.download = `amar-sapon-${session.language}-${session.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}.wav`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (shouldRevoke) {
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(downloadHref!);
      } catch {
        // ignore
      }
    }, 4000);
  }
  return true;
}

export function pauseActiveAudio(): void {
  if (!activeSession) return;
  const session = activeSession;
  const progress = formatChunkProgress(session.chunkIndex, session.totalChunks);
  session.isSpeakingNow = false;
  session.speechEnergy = 0;

  if (session.progressTimerId !== null) {
    window.clearInterval(session.progressTimerId);
    session.progressTimerId = null;
  }

  if (session.engine === 'gemini-tts') {
    if (session.webAudioCtx?.source && sharedAudioContext) {
      const elapsed =
        Math.max(0, sharedAudioContext.currentTime - session.webAudioCtx.startedAt) *
        (session.playbackRate || 1);
      session.webAudioCtx.offsetSec = Math.min(
        session.webAudioCtx.buffer.duration,
        session.webAudioCtx.offsetSec + elapsed
      );
      stopWebAudioSource(session.webAudioCtx);
      session.isPaused = true;
      notify(session, {
        state: 'paused',
        engine: 'gemini-tts',
        isSpeaking: false,
        speechEnergy: 0,
        message: getLocalizedStatus(session.language, 'paused', undefined, progress),
      });
      return;
    }

    if (session.audioEl && !session.audioEl.paused) {
      session.audioEl.pause();
      session.isPaused = true;
      notify(session, {
        state: 'paused',
        engine: 'gemini-tts',
        isSpeaking: false,
        speechEnergy: 0,
        message: getLocalizedStatus(session.language, 'paused', undefined, progress),
      });
    }
  } else if (
    session.engine === 'speech-synthesis' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    try {
      window.speechSynthesis.pause();
      session.isPaused = true;
      notify(session, {
        state: 'paused',
        engine: 'speech-synthesis',
        isSpeaking: false,
        speechEnergy: 0,
        message: getLocalizedStatus(session.language, 'paused', undefined, progress),
      });
    } catch {
      stopAllAppAudio();
    }
  } else if (session.engine === 'caption-sync') {
    if (session.captionTimerId !== null) {
      window.clearTimeout(session.captionTimerId);
      session.captionTimerId = null;
    }
    const elapsed = Math.max(0, Date.now() - session.captionStartedAt);
    session.captionRemainingMs = Math.max(600, session.captionRemainingMs - elapsed);
    session.isPaused = true;
    notify(session, {
      state: 'paused',
      engine: 'caption-sync',
      isSpeaking: false,
      speechEnergy: 0,
      message: getLocalizedStatus(session.language, 'paused', undefined, progress),
    });
  }
}

function startWebAudioBufferFromOffset(
  session: ActiveSession,
  webCtx: WebAudioChunkContext
): boolean {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  const source = ctx.createBufferSource();
  source.buffer = webCtx.buffer;
  source.playbackRate.value = Math.max(0.75, Math.min(2, session.playbackRate || 1));
  if (sharedGainNode) {
    sharedGainNode.gain.value = globalAudioMuted ? 0 : 1;
    source.connect(sharedGainNode);
  } else {
    source.connect(ctx.destination);
  }
  webCtx.source = source;
  webCtx.startedAt = ctx.currentTime;

  source.onended = () => {
    if (activeSession?.token !== session.token) {
      webCtx.onChunkDone('aborted');
      return;
    }
    if (session.isPaused) {
      return;
    }
    webCtx.onChunkDone('ended');
  };

  source.start(0, Math.max(0, webCtx.offsetSec));
  return true;
}

export async function resumeActiveAudio(): Promise<void> {
  if (!activeSession) return;
  const session = activeSession;
  const progress = formatChunkProgress(session.chunkIndex, session.totalChunks);

  if (session.engine === 'gemini-tts') {
    if (session.webAudioCtx) {
      session.isPaused = false;
      const started = startWebAudioBufferFromOffset(session, session.webAudioCtx);
      if (started) {
        session.isSpeakingNow = true;
        session.speechEnergy = globalAudioMuted ? 0 : 0.48;
        if (session.progressTimerId !== null) {
          window.clearInterval(session.progressTimerId);
        }
        const activeIdx = session.activeChunkIndex ?? 0;
        const activeChunkText = session.chunks?.[activeIdx] || '';
        session.progressTimerId = window.setInterval(() => {
          if (activeSession?.token !== session.token || session.isPaused || !session.webAudioCtx || !sharedAudioContext) {
            return;
          }
          const played =
            session.webAudioCtx.offsetSec +
            Math.max(0, sharedAudioContext.currentTime - session.webAudioCtx.startedAt) *
              (session.playbackRate || 1);
          const dur = Math.max(0.4, session.webAudioCtx.buffer.duration || estimateChunkDurationSec(activeChunkText));
          const bounds = computeWordBoundsAtRatio(activeChunkText, played / dur);
          if (bounds) {
            if (session.boundaryCharIndex !== bounds.charIndex) {
              session.boundaryTick += 1;
            }
            session.boundaryCharIndex = bounds.charIndex;
            session.boundaryLength = bounds.length;
          }
          session.speechEnergy = readWebAudioSpeechEnergy(played);
          syncSessionTiming(session, played);
          notify(session, {
            state: 'playing',
            engine: 'gemini-tts',
            isSpeaking: !globalAudioMuted,
            speechEnergy: session.speechEnergy,
            message: getLocalizedStatus(session.language, 'playing_ai', undefined, progress),
          });
        }, 120);

        notify(session, {
          state: 'playing',
          engine: 'gemini-tts',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: getLocalizedStatus(session.language, 'playing_ai', undefined, progress),
        });
        return;
      }
    }

    if (session.audioEl) {
      try {
        await session.audioEl.play();
        session.isPaused = false;
        session.isSpeakingNow = true;
        session.speechEnergy = globalAudioMuted ? 0 : 0.48;
        notify(session, {
          state: 'playing',
          engine: 'gemini-tts',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: getLocalizedStatus(session.language, 'playing_ai', undefined, progress),
        });
      } catch {
        session.isSpeakingNow = false;
        session.speechEnergy = 0;
        notify(session, {
          state: 'error',
          engine: null,
          isSpeaking: false,
          speechEnergy: 0,
          canRetry: true,
          message: getLocalizedStatus(session.language, 'blocked'),
        });
      }
    }
  } else if (
    session.engine === 'speech-synthesis' &&
    typeof window !== 'undefined' &&
    'speechSynthesis' in window
  ) {
    try {
      const synth = window.speechSynthesis;
      session.isPaused = false;
      const resumedMsg = session.usedFallbackVoice
        ? getLocalizedStatus(session.language, 'playing_fallback', session.voiceLabel, progress)
        : getLocalizedStatus(session.language, 'playing_browser', session.voiceLabel, progress);

      if (synth.paused) {
        synth.resume();
        session.isSpeakingNow = true;
        session.speechEnergy = globalAudioMuted ? 0 : 0.5;
        notify(session, {
          state: 'playing',
          engine: 'speech-synthesis',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: resumedMsg,
        });
      } else {
        session.isSpeakingNow = false;
        notify(session, {
          state: 'loading',
          engine: 'speech-synthesis',
          isSpeaking: false,
          speechEnergy: 0,
          message: resumedMsg,
        });
      }
      window.setTimeout(() => {
        if (activeSession?.token !== session.token || session.isPaused) return;
        if (!synth.speaking && !synth.pending && session.speechCtx) {
          session.speechCtx.resumeFromCurrentChunk();
        }
      }, 220);
    } catch {
      // ignore
    }
  } else if (session.engine === 'caption-sync') {
    const token = session.token;
    session.isPaused = false;
    session.isSpeakingNow = false;
    session.speechEnergy = 0;
    session.captionStartedAt = Date.now();
    notify(session, {
      state: 'playing',
      engine: 'caption-sync',
      isSpeaking: false,
      speechEnergy: 0,
      canRetry: true,
      message: session.nativeVoiceMissing
        ? getLocalizedStatus(session.language, 'playing_caption_missing_voice', undefined, progress)
        : getLocalizedStatus(session.language, 'playing_caption_sync', undefined, progress),
    });

    const currentZeroIdx = Math.max(0, (session.activeChunkIndex ?? 0));
    session.captionTimerId = window.setTimeout(() => {
      if (activeSession?.token !== token) return;
      if (session.captionFallbackFn) {
        session.captionFallbackFn(currentZeroIdx + 1);
      } else {
        activeSession = null;
        session.onStatus({
          id: null,
          state: 'idle',
          engine: null,
          language: session.language,
          isSpeaking: false,
          speechEnergy: 0,
          message: '',
        });
        session.onFinished?.();
      }
    }, session.captionRemainingMs);
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/\s+/g, '');
  const binaryString = window.atob(clean);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function base64ToWavBlobUrl(base64: string, mimeType: string): string {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

async function getAvailableVoices(timeoutMs = 500): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const synth = window.speechSynthesis;
  const initial = synth.getVoices();
  if (initial.length > 0) return initial;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    synth.addEventListener?.('voiceschanged', finish);
    window.setTimeout(finish, timeoutMs);
  });
}

function isBengaliVoice(lang: string, name: string): boolean {
  return (
    lang === 'bn' ||
    lang.startsWith('bn-') ||
    name.includes('bengali') ||
    name.includes('bangla') ||
    name.includes('বাংলা') ||
    name.includes('tanishaa') ||
    name.includes('bashkar')
  );
}

export function selectBestVoice(
  voices: Pick<SpeechSynthesisVoice, 'name' | 'lang'>[],
  language: SpeechLanguageCode,
  allowLatinFallback: boolean,
  voiceGender: 'male' | 'female' = 'female'
): {
  voice: SpeechSynthesisVoice | null;
  matchType: 'native' | 'indic-fallback' | 'missing';
  usedFallback: boolean;
  label: string;
  targetLocale: string;
  isKnownMale?: boolean;
} {
  // STRICT MEDIUM LOCK POLICY:
  // - Assamese ('as') strictly matches Assamese voices ('as-in', 'as', Assamese name hints) — NEVER Hindi, Bangla, or English.
  // - Bengali ('bn') strictly matches Bangla voices ('bn-bd', 'bn-in', 'bn', Bengali/Bangla name hints) — NEVER Hindi, Assamese, or English.
  // - Hindi ('hi') strictly matches Hindi voices ('hi-in', 'hi', Hindi name hints).
  // - English ('en') strictly matches English voices ('en-in', 'en-gb', 'en-us', 'en') — NEVER non-English OS voices.
  const indicPrefs: Record<SpeechLanguageCode, string[]> = {
    as: [...MEDIUM_VOICE_TRACKS.as.locales],
    hi: [...MEDIUM_VOICE_TRACKS.hi.locales],
    bn: [...MEDIUM_VOICE_TRACKS.bn.locales],
    en: [...MEDIUM_VOICE_TRACKS.en.locales],
  };

  const prefs = [...(indicPrefs[language] || indicPrefs.en)];

  const nativePrefixes: Record<SpeechLanguageCode, string[]> = {
    as: ['as'],
    bn: ['bn'],
    hi: ['hi'],
    en: ['en'],
  };

  const nameHints: Record<string, string[]> = {
    as: ['assamese', 'অসমীয়া', 'অসমীয়া'],
    'as-in': ['assamese', 'অসমীয়া', 'অসমীয়া'],
    bn: ['bengali', 'bangla', 'বাংলা', 'tanishaa', 'bashkar'],
    'bn-bd': ['bangladesh', 'bengali (bangladesh)', 'bangla (bangladesh)'],
    'bn-in': ['bengali (india)', 'bangla (india)', 'india bengali', 'tanishaa', 'bashkar'],
    hi: ['hindi', 'हिन्दी', 'swara', 'kalpana', 'lekha', 'madhur', 'hemant'],
    'hi-in': ['hindi', 'हिन्दी', 'swara', 'kalpana', 'lekha', 'madhur', 'hemant'],
    'en-in': ['india', 'neerja', 'heera', 'veena', 'kajal', 'aditi', 'rishi'],
  };

  const femaleVoiceNames = [
    'kajal',
    'swara',
    'heera',
    'kalpana',
    'neerja',
    'tanishaa',
    'lekha',
    'veena',
    'aditi',
    'meera',
    'priya',
    'nisha',
    'samantha',
    'aria',
    'jenny',
    'zira',
    'hazel',
    'libby',
    'sonia',
    'maisie',
    'victoria',
    'karen',
    'moira',
    'tessa',
    'fiona',
    'kate',
    'serena',
    'shelley',
    'sandy',
    'flo',
    'grandma',
    '-x-hia',
    '-x-hic',
    '-x-bna',
    '-x-ena',
    '-x-enc',
    '-x-iom',
  ];

  const maleVoiceNames = [
    'rishi',
    'madhur',
    'hemant',
    'bashkar',
    'prabhat',
    'arjun',
    'david',
    'mark',
    'george',
    'daniel',
    'ryan',
    'aaron',
    'alex',
    'albert',
    'arthur',
    'bruce',
    'eddy',
    'fred',
    'gordon',
    'grandpa',
    'junior',
    'ralph',
    'reed',
    'rocko',
    'christopher',
    'andrew',
    'brian',
    'eric',
    'steffan',
    'roger',
    'oliver',
    'thomas',
    'james',
    'john',
    'michael',
    'william',
    'liam',
    '-x-end',
    '-x-hie',
    '-x-hid',
    '-x-bnd',
    '-x-iol',
  ];

  const femaleTokenRegex = /\b(?:female|woman|girl|ms|mrs|baideo)\b/i;
  const maleTokenRegex = /\b(?:male|man|boy|guy|mr|sir)\b/i;

  const normalized = voices
    .map((v) => {
      const name = (v.name || '').toLowerCase();
      const lang = (v.lang || '').toLowerCase().replace('_', '-');
      const isFemaleHint =
        femaleTokenRegex.test(name) || femaleVoiceNames.some((hint) => name.includes(hint));
      const isMaleHint =
        !isFemaleHint &&
        (maleTokenRegex.test(name) || maleVoiceNames.some((hint) => name.includes(hint)));
      return {
        voice: v as SpeechSynthesisVoice,
        lang,
        name,
        isFemaleHint,
        isMaleHint,
      };
    });

  const findCandidateMatches = (pref: string) => {
    const exactMatches = normalized.filter((item) => item.lang === pref);
    if (exactMatches.length > 0) return exactMatches;

    const prefixMatches = normalized.filter(
      (item) => item.lang.startsWith(`${pref}-`) || item.lang === pref
    );
    if (prefixMatches.length > 0) return prefixMatches;

    const hints = nameHints[pref];
    if (hints) {
      const allowedLangPrefixes = nativePrefixes[language];
      return normalized.filter((item) => {
        if (pref === 'bn' || pref === 'bn-bd' || pref === 'bn-in') {
          return isBengaliVoice(item.lang, item.name) && hints.some((h) => item.name.includes(h));
        }
        const matchesLangFamily =
          !item.lang || allowedLangPrefixes.some((p) => item.lang === p || item.lang.startsWith(`${p}-`));
        return matchesLangFamily && hints.some((h) => item.name.includes(h));
      });
    }
    return [];
  };

  const toVoiceResult = (picked: (typeof normalized)[number], fallbackLocale: string) => ({
    voice: picked.voice,
    matchType: 'native' as const,
    usedFallback: false,
    label: `${picked.voice.name} · ${picked.voice.lang}`,
    targetLocale: picked.voice.lang || fallbackLocale,
    isKnownMale: picked.isMaleHint,
  });

  if (voiceGender === 'male') {
    for (const pref of prefs) {
      const matches = findCandidateMatches(pref);
      const male = matches.find((m) => m.isMaleHint) || matches.find((m) => !m.isFemaleHint) || matches[0];
      if (male) return toVoiceResult(male, pref);
    }
  } else {
    // Pass 1: Strictly prefer female voices across ALL preferred locales before any neutral/male fallback
    for (const pref of prefs) {
      const matches = findCandidateMatches(pref);
      const female = matches.find((m) => m.isFemaleHint);
      if (female) return toVoiceResult(female, pref);
    }
    // Pass 2: Neutral (non-male) voices across preferred locales
    for (const pref of prefs) {
      const matches = findCandidateMatches(pref);
      const neutral = matches.find((m) => !m.isMaleHint);
      if (neutral) return toVoiceResult(neutral, pref);
    }
    // Pass 3: Last resort only if zero female or neutral voice exists
    for (const pref of prefs) {
      const matches = findCandidateMatches(pref);
      if (matches[0]) return toVoiceResult(matches[0], pref);
    }
  }

  if (allowLatinFallback && language === 'en') {
    const englishOnly = normalized.filter(
      (item) => item.lang === 'en' || item.lang.startsWith('en-')
    );
    const pickedEn =
      voiceGender === 'male'
        ? englishOnly.find((m) => m.isMaleHint) || englishOnly.find((m) => !m.isFemaleHint) || englishOnly[0]
        : englishOnly.find((m) => m.isFemaleHint) || englishOnly.find((m) => !m.isMaleHint) || englishOnly[0];
    if (pickedEn) {
      return toVoiceResult(pickedEn, 'en-IN');
    }
  }

  const defaultLocale = getMediumVoiceTrackProfile(language).primaryLocale;

  return {
    voice: null,
    matchType: 'missing',
    usedFallback: true,
    label: defaultLocale,
    targetLocale: defaultLocale,
    isKnownMale: false,
  };
}

/**
 * Inspects strict medium-locked voice readiness for the selected Medium.
 */
export async function inspectVoiceAvailability(language: SpeechLanguageCode): Promise<BrowserVoiceInfo> {
  const mediumLabel = getMediumDisplayLabel(language);
  const voices = await getAvailableVoices(300);
  const selection = selectBestVoice(voices, language, language === 'en');

  let statusNote = '';
  if (selection.matchType === 'native') {
    if (language === 'as') statusNote = `অসমীয়া ভয়েচ সাজু (${selection.label})`;
    else if (language === 'hi') statusNote = `हिन्दी आवाज़ तैयार (${selection.label})`;
    else if (language === 'bn') statusNote = `বাংলা ভয়েস প্রস্তুত (${selection.label})`;
    else statusNote = `English voice ready (${selection.label})`;
  } else {
    if (language === 'as') {
      statusNote = `অসমীয়া AI অডিঅ’ ও লাইভ কেপচন সাজু`;
    } else if (language === 'hi') {
      statusNote = `${mediumLabel} AI ऑडियो व लाइव कैप्शन तैयार है`;
    } else if (language === 'bn') {
      statusNote = `${mediumLabel} AI অডিও ও লাইভ ক্যাপশন প্রস্তুত`;
    } else {
      statusNote = `AI English voice engine & captions ready`;
    }
  }

  return {
    language,
    supported: selection.matchType !== 'missing',
    matchType: selection.matchType,
    voiceLabel: selection.label,
    targetLocale: selection.targetLocale,
    statusNote,
  };
}

async function speakWithBrowserSynthesis(
  session: ActiveSession,
  allChunks: string[],
  startChunkIdx: number
): Promise<{ ok: boolean; missingNativeVoice: boolean }> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { ok: false, missingNativeVoice: true };
  }

  const synth = window.speechSynthesis;
  const voices = await getAvailableVoices();
  if (!isSessionValid(session, session.token)) {
    return { ok: false, missingNativeVoice: false };
  }
  if (voices.length === 0) {
    return { ok: false, missingNativeVoice: true };
  }

  const chunksToSpeak = allChunks.slice(startChunkIdx);
  if (chunksToSpeak.length === 0) {
    return { ok: false, missingNativeVoice: false };
  }

  const containsIndic = hasIndicScript(chunksToSpeak.join(' '));
  // Never let an English voice read Bangla or Hindi script/lessons awkwardly
  const allowLatinFallback = session.language === 'en' && !containsIndic;
  const { voice, matchType, usedFallback, label, targetLocale, isKnownMale } = selectBestVoice(
    voices,
    session.language,
    allowLatinFallback,
    session.voiceGender
  );

  if (!voice || matchType === 'missing') {
    return { ok: false, missingNativeVoice: true };
  }

  session.engine = 'speech-synthesis';
  session.voiceLabel = label;
  session.usedFallbackVoice = usedFallback;
  session.nativeVoiceMissing = false;
  session.isPaused = false;
  session.chunks = allChunks;
  session.totalChunks = allChunks.length;
  session.activeChunkIndex = startChunkIdx;
  session.chunkIndex = startChunkIdx + 1;
  session.activeChunkText = allChunks[startChunkIdx];

  return new Promise<{ ok: boolean; missingNativeVoice: boolean }>((resolve) => {
    let curGlobalIdx = startChunkIdx;
    let startedAny = false;
    let chunkWatchdog: number | null = null;
    let settled = false;

    const clearKeepAlive = () => {
      if (session.keepAliveTimerId !== null) {
        window.clearInterval(session.keepAliveTimerId);
        session.keepAliveTimerId = null;
      }
    };

    session.keepAliveTimerId = window.setInterval(() => {
      if (!isSessionValid(session, session.token) || session.isPaused) return;
      try {
        if (synth.speaking && !synth.paused) {
          synth.resume();
        }
      } catch {
        // ignore keep-alive error
      }
    }, 7500);

    const finish = (ok: boolean, missingNativeVoice = false) => {
      if (settled) return;
      settled = true;
      if (chunkWatchdog !== null) {
        window.clearTimeout(chunkWatchdog);
        chunkWatchdog = null;
      }
      clearKeepAlive();
      session.activeUtterance = null;
      session.speechCtx = null;
      resolve({ ok, missingNativeVoice });
    };

    const armChunkWatchdog = (globalIdx: number, chunkLen: number, extensionsLeft: number) => {
      if (chunkWatchdog !== null) {
        window.clearTimeout(chunkWatchdog);
      }
      const speedFactor = 1 / Math.max(0.75, session.playbackRate || 1);
      const estChunkTimeoutMs = Math.max(11500, Math.min(28000, Math.round(chunkLen * 165 * speedFactor)));
      chunkWatchdog = window.setTimeout(() => {
        if (!isSessionValid(session, session.token) || session.isPaused) return;

        if (startedAny && (synth.speaking || synth.pending) && extensionsLeft > 0) {
          armChunkWatchdog(globalIdx, chunkLen, extensionsLeft - 1);
          return;
        }

        if (!startedAny) {
          try {
            synth.cancel();
          } catch {
            // ignore
          }
          finish(false, false);
        } else {
          try {
            synth.cancel();
          } catch {
            // ignore
          }
          window.setTimeout(() => {
            speakChunkAt(globalIdx + 1);
          }, 40);
        }
      }, estChunkTimeoutMs);
    };

    const speakChunkAt = (globalIdx: number) => {
      if (chunkWatchdog !== null) {
        window.clearTimeout(chunkWatchdog);
        chunkWatchdog = null;
      }
      if (!isSessionValid(session, session.token)) {
        finish(false);
        return;
      }
      if (session.isPaused) {
        return;
      }
      if (globalIdx >= allChunks.length) {
        if (activeSession?.token === session.token) {
          activeSession = null;
          clearKeepAlive();
          session.activeUtterance = null;
          session.isSpeakingNow = false;
          session.speechEnergy = 0;
          session.boundaryCharIndex = undefined;
          session.boundaryLength = undefined;
          session.onStatus({
            id: null,
            state: 'idle',
            engine: null,
            language: session.language,
            isMuted: globalAudioMuted,
            isSpeaking: false,
            speechEnergy: 0,
            boundaryTick: 0,
            message: '',
          });
          session.onFinished?.();
        }
        finish(true);
        return;
      }

      curGlobalIdx = globalIdx;
      const chunk = allChunks[globalIdx];
      session.activeChunkIndex = globalIdx;
      session.chunkIndex = globalIdx + 1;
      session.activeChunkText = chunk;
      session.isSpeakingNow = false;
      session.speechEnergy = 0;
      session.boundaryCharIndex = undefined;
      session.boundaryLength = undefined;
      if (session.speechCtx) {
        session.speechCtx.nextChunkIdx = globalIdx + 1;
      }

      const progress = formatChunkProgress(globalIdx + 1, allChunks.length);
      const speakingMessage = usedFallback
        ? getLocalizedStatus(session.language, 'playing_fallback', label, progress)
        : getLocalizedStatus(session.language, 'playing_browser', label, progress);

      notify(session, {
        state: 'loading',
        engine: 'speech-synthesis',
        isSpeaking: false,
        speechEnergy: 0,
        message: getLocalizedStatus(session.language, 'loading', label, progress),
      });

      const mediumTrack = getMediumVoiceTrackProfile(session.language);
      const utter = new SpeechSynthesisUtterance(chunk);
      utter.voice = voice;
      utter.lang = targetLocale;
      utter.volume = globalAudioMuted ? 0 : 1;
      const baseSpeechRate = Math.max(0.9, Math.min(0.95, mediumTrack.baseRate));
      utter.rate = Math.min(
        2,
        Math.max(0.75, Number((baseSpeechRate * (session.playbackRate || 1)).toFixed(2)))
      );
      const targetFemalePitch = Math.max(1.06, Math.min(1.12, mediumTrack.pitchFemale));
      utter.pitch =
        session.voiceGender === 'male'
          ? mediumTrack.pitchMale
          : isKnownMale
            ? 1.12
            : targetFemalePitch;

      session.activeUtterance = utter;

      let chunkCompleted = false;
      let localElapsedTimer: number | null = null;
      let chunkStartedAtMs = 0;
      const clearChunkTimers = () => {
        if (localElapsedTimer !== null) {
          window.clearInterval(localElapsedTimer);
          localElapsedTimer = null;
        }
      };

      armChunkWatchdog(globalIdx, chunk.length, 2);

      utter.onstart = () => {
        if (activeSession?.token !== session.token) return;
        startedAny = true;
        chunkStartedAtMs = Date.now();
        session.isPaused = false;
        session.isSpeakingNow = !globalAudioMuted;
        session.speechEnergy = globalAudioMuted ? 0 : 0.52;
        session.boundaryTick += 1;
        const firstWord = computeWordBoundsAtRatio(chunk, 0);
        if (firstWord) {
          session.boundaryCharIndex = firstWord.charIndex;
          session.boundaryLength = firstWord.length;
        }
        notify(session, {
          state: 'playing',
          engine: 'speech-synthesis',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: speakingMessage,
        });

        clearChunkTimers();
        const estDurSec = Math.max(0.8, estimateChunkDurationSec(chunk) / Math.max(0.75, session.playbackRate || 1));
        localElapsedTimer = window.setInterval(() => {
          if (chunkCompleted || activeSession?.token !== session.token || session.isPaused) return;
          const elapsedInChunkSec = Math.max(0, (Date.now() - chunkStartedAtMs) / 1000);
          const ratio = Math.min(0.98, elapsedInChunkSec / estDurSec);
          session.isSpeakingNow = !globalAudioMuted;
          session.speechEnergy = globalAudioMuted
            ? 0
            : Number((0.42 + 0.36 * Math.abs(Math.sin(elapsedInChunkSec * 7.5))).toFixed(2));
          if (typeof session.boundaryCharIndex !== 'number') {
            const estBounds = computeWordBoundsAtRatio(chunk, ratio);
            if (estBounds) {
              session.boundaryCharIndex = estBounds.charIndex;
              session.boundaryLength = estBounds.length;
            }
          }
          syncSessionTiming(session, elapsedInChunkSec);
          notify(session, {
            state: 'playing',
            engine: 'speech-synthesis',
            isSpeaking: !globalAudioMuted,
            speechEnergy: session.speechEnergy,
            message: speakingMessage,
          });
        }, 160);
      };

      utter.onboundary = (ev) => {
        if (chunkCompleted || activeSession?.token !== session.token || session.isPaused) return;
        const charIdx = Math.max(0, Math.min(chunk.length - 1, ev.charIndex || 0));
        let wordLen = typeof ev.charLength === 'number' && ev.charLength > 0 ? ev.charLength : 0;
        if (!wordLen) {
          let end = charIdx;
          while (end < chunk.length && !/\s/.test(chunk[end])) {
            end += 1;
          }
          wordLen = Math.max(1, end - charIdx);
        }
        session.isSpeakingNow = !globalAudioMuted;
        session.boundaryCharIndex = charIdx;
        session.boundaryLength = wordLen;
        session.boundaryTick += 1;
        session.speechEnergy = globalAudioMuted
          ? 0
          : Number((0.55 + ((session.boundaryTick % 4) * 0.1)).toFixed(2));
        const ratio = charIdx / Math.max(1, chunk.length);
        syncSessionTiming(session, ratio * estimateChunkDurationSec(chunk));
        notify(session, {
          state: 'playing',
          engine: 'speech-synthesis',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: speakingMessage,
        });
      };

      utter.onpause = () => {
        if (chunkCompleted || activeSession?.token !== session.token) return;
        session.isPaused = true;
        session.isSpeakingNow = false;
        session.speechEnergy = 0;
        notify(session, {
          state: 'paused',
          engine: 'speech-synthesis',
          isSpeaking: false,
          speechEnergy: 0,
          message: getLocalizedStatus(session.language, 'paused', undefined, progress),
        });
      };

      utter.onresume = () => {
        if (chunkCompleted || activeSession?.token !== session.token) return;
        session.isPaused = false;
        session.isSpeakingNow = !globalAudioMuted;
        session.boundaryTick += 1;
        session.speechEnergy = globalAudioMuted ? 0 : 0.52;
        notify(session, {
          state: 'playing',
          engine: 'speech-synthesis',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: speakingMessage,
        });
      };

      utter.onend = () => {
        if (chunkCompleted) return;
        chunkCompleted = true;
        clearChunkTimers();
        session.isSpeakingNow = false;
        session.speechEnergy = 0;
        if (!isSessionValid(session, session.token)) {
          finish(false);
          return;
        }
        if (session.isPaused) return;
        // Brief async handoff prevents Android/Chromium from silently dropping sequential utterances
        window.setTimeout(() => {
          if (!isSessionValid(session, session.token) || session.isPaused) return;
          speakChunkAt(globalIdx + 1);
        }, 25);
      };

      utter.onerror = (ev) => {
        if (chunkCompleted) return;
        chunkCompleted = true;
        clearChunkTimers();
        session.isSpeakingNow = false;
        session.speechEnergy = 0;
        if (!isSessionValid(session, session.token)) {
          finish(false);
          return;
        }
        if (ev.error === 'interrupted' || ev.error === 'canceled') {
          if (!session.isPaused) {
            finish(false);
          }
          return;
        }
        if (!startedAny && globalIdx === startChunkIdx) {
          finish(false);
          return;
        }
        speakChunkAt(globalIdx + 1);
      };

      try {
        synth.speak(utter);
      } catch {
        clearChunkTimers();
        finish(false);
      }
    };

    session.speechCtx = {
      chunks: allChunks,
      nextChunkIdx: startChunkIdx,
      voice,
      targetLocale,
      resumeFromCurrentChunk: () => {
        try {
          synth.cancel();
        } catch {
          // ignore
        }
        window.setTimeout(() => {
          speakChunkAt(curGlobalIdx);
        }, 45);
      },
    };

    try {
      synth.cancel();
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      speakChunkAt(startChunkIdx);
    }, 45);
  });
}

function runTimedCaptionFallback(
  session: ActiveSession,
  chunks: string[],
  startChunkIndex: number,
  missingNativeVoice: boolean
): void {
  if (!isSessionValid(session, session.token)) return;
  const safeChunks = chunks.length > 0 ? chunks : [''];
  const token = session.token;

  session.engine = 'caption-sync';
  session.isPaused = false;
  session.isSpeakingNow = false;
  session.speechEnergy = 0;
  session.boundaryCharIndex = undefined;
  session.boundaryLength = undefined;
  session.nativeVoiceMissing = missingNativeVoice;
  session.chunks = safeChunks;
  session.totalChunks = safeChunks.length;
  session.canRetry = true;

  const stepChunkAt = (idx: number) => {
    if (!isSessionValid(session, token)) return;
    if (idx >= safeChunks.length) {
      activeSession = null;
      session.captionTimerId = null;
      session.captionFallbackFn = null;
      session.onStatus({
        id: null,
        state: 'idle',
        engine: null,
        language: session.language,
        isMuted: globalAudioMuted,
        isSpeaking: false,
        speechEnergy: 0,
        boundaryTick: 0,
        message: '',
      });
      session.onFinished?.();
      return;
    }

    const chunkText = safeChunks[idx];
    const baseDurationMs = Math.max(2400, Math.min(7200, chunkText.length * 64));
    const durationMs = Math.max(
      1400,
      Math.round(baseDurationMs / Math.max(0.75, Math.min(2, session.playbackRate || 1)))
    );
    session.activeChunkIndex = idx;
    session.chunkIndex = idx + 1;
    session.activeChunkText = chunkText;
    session.captionRemainingMs = durationMs;
    session.captionStartedAt = Date.now();
    session.isSpeakingNow = false;
    session.speechEnergy = 0;

    const progress = formatChunkProgress(idx + 1, safeChunks.length);
    notify(session, {
      state: 'playing',
      engine: 'caption-sync',
      isSpeaking: false,
      speechEnergy: 0,
      canRetry: true,
      message: missingNativeVoice
        ? getLocalizedStatus(session.language, 'playing_caption_missing_voice', undefined, progress)
        : getLocalizedStatus(session.language, 'playing_caption_sync', undefined, progress),
    });

    session.captionTimerId = window.setTimeout(() => {
      if (!isSessionValid(session, token) || session.isPaused) return;
      stepChunkAt(idx + 1);
    }, durationMs);
  };

  session.captionFallbackFn = stepChunkAt;
  stepChunkAt(Math.max(0, Math.min(startChunkIndex, safeChunks.length - 1)));
}

async function checkServerLanguageEnabled(language: SpeechLanguageCode): Promise<{
  allowed: boolean;
  reason?: string;
}> {
  const now = Date.now();
  if (cachedVoiceEngineStatus && now - cachedVoiceEngineStatus.fetchedAt < 15000) {
    const enabled = cachedVoiceEngineStatus.enabledLanguages[language];
    return enabled === false
      ? { allowed: false, reason: 'Selected language is currently disabled by administrator.' }
      : { allowed: true };
  }
  try {
    const resp = await fetch('/api/voice/status');
    if (resp.ok) {
      const data = (await resp.json()) as { enabledLanguages?: Record<string, boolean> };
      if (data.enabledLanguages) {
        cachedVoiceEngineStatus = { fetchedAt: now, enabledLanguages: data.enabledLanguages };
        if (data.enabledLanguages[language] === false) {
          return {
            allowed: false,
            reason: 'Selected language is currently disabled by administrator.',
          };
        }
      }
    }
  } catch {
    // non-fatal status check fallback
  }
  return { allowed: true };
}

async function resolvePrebuiltServerClips(params: {
  texts: string[];
  language: SpeechLanguageCode;
  voiceGender: 'male' | 'female';
}): Promise<
  Array<{
    index: number;
    audioId: string;
    audioUrl?: string;
    durationSeconds: number;
    ready: boolean;
  }>
> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    const resp = await fetch('/api/voice/resolve-clips', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: params.language,
        voiceGender: params.voiceGender,
        texts: params.texts.slice(0, 32),
      }),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      clips?: Array<{
        index: number;
        audioId: string;
        audioUrl?: string;
        durationSeconds: number;
        ready: boolean;
      }>;
    };
    return Array.isArray(json.clips) ? json.clips : [];
  } catch {
    return [];
  }
}

async function arrayBufferToBase64(ab: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(ab);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

async function fetchOrLoadVoiceClip(params: {
  chunkText: string;
  language: SpeechLanguageCode;
  trackMode?: AudioTrackMode;
  subject?: string;
  teacherName?: string;
  teacherAvatar?: string;
  voiceGender: 'male' | 'female';
  pregeneratedAudioUrl?: string;
  pregeneratedAudioId?: string;
  pregeneratedDurationSec?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
  allowNetworkFetch?: boolean;
  isPreload?: boolean;
}): Promise<CachedVoiceVoiceEntry | null> {
  const trackMode: AudioTrackMode = params.trackMode || 'general';
  const mediumCache = getMediumCache(params.language);
  const mediumInflight = getMediumInflight(params.language);
  const clipCacheKey = buildClipCacheKey(
    params.language,
    params.chunkText,
    params.subject,
    params.voiceGender,
    trackMode
  );
  const cached = mediumCache.get(clipCacheKey);
  if (cached) return cached;

  const storeSubject = buildVoiceStoreSubject(params.subject, params.voiceGender);
  const persistentHit = await getCachedVoiceClipFirst({
    language: params.language,
    text: params.chunkText,
    subject: storeSubject,
  });
  if (persistentHit?.audioBase64) {
    const clip: CachedVoiceVoiceEntry = {
      audioBase64: persistentHit.audioBase64,
      mimeType: persistentHit.mimeType || 'audio/wav',
      audioId: persistentHit.audioId,
      audioUrl: persistentHit.audioUrl,
      durationSeconds:
        persistentHit.durationSeconds || computeWavDurationFromBase64(persistentHit.audioBase64),
    };
    if (mediumCache.size >= 100) {
      const oldestKey = mediumCache.keys().next().value;
      if (oldestKey) mediumCache.delete(oldestKey);
    }
    mediumCache.set(clipCacheKey, clip);
    return clip;
  }

  if (params.allowNetworkFetch === false) {
    return null;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  const existingInflight = mediumInflight.get(clipCacheKey);
  if (existingInflight) {
    return existingInflight;
  }

  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  params.signal?.addEventListener('abort', onParentAbort, { once: true });
  const timeoutId = window.setTimeout(() => controller.abort(), params.timeoutMs ?? 14000);

  const requestPromise = (async (): Promise<CachedVoiceVoiceEntry | null> => {
    try {
      // Fast Path: if server already has pre-generated WAV on disk, download static WAV directly (0 ms Gemini latency)
      if (params.pregeneratedAudioUrl) {
        try {
          const wavResp = await fetch(params.pregeneratedAudioUrl, { signal: controller.signal });
          if (wavResp.ok) {
            const ab = await wavResp.arrayBuffer();
            if (ab.byteLength > 44) {
              const b64 = await arrayBufferToBase64(ab);
              const durationSeconds =
                params.pregeneratedDurationSec || computeWavDurationFromBase64(b64);
              const clip: CachedVoiceVoiceEntry = {
                audioBase64: b64,
                mimeType: 'audio/wav',
                audioId: params.pregeneratedAudioId,
                audioUrl: params.pregeneratedAudioUrl,
                durationSeconds,
              };
              mediumCache.set(clipCacheKey, clip);
              void saveVoiceClipToCacheAndFirestore({
                language: params.language,
                text: params.chunkText,
                mimeType: clip.mimeType,
                audioBase64: clip.audioBase64,
                audioId: clip.audioId,
                audioUrl: clip.audioUrl,
                durationSeconds: clip.durationSeconds,
                subject: storeSubject,
                teacherName: params.teacherName || DEFAULT_NARRATOR_NAME,
                teacherAvatar: params.teacherAvatar || DEFAULT_NARRATOR_AVATAR,
              });
              window.clearTimeout(timeoutId);
              params.signal?.removeEventListener('abort', onParentAbort);
              return clip;
            }
          }
        } catch {
          // fall through to /api/ai/tts
        }
      }

      if (Date.now() < (mediumCooldownUntil[params.language] || 0)) {
        window.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onParentAbort);
        return null;
      }

      if (params.isPreload && activeInteractiveTtsCount > 0) {
        window.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onParentAbort);
        return null;
      }

      if (!params.isPreload) {
        activeInteractiveTtsCount += 1;
      }

      let ttsResp: {
        ok: boolean;
        status: number;
        data: {
          audioBase64?: string;
          mimeType?: string;
          audioId?: string;
          audioUrl?: string;
          durationSeconds?: number;
          code?: string;
          error?: string;
        };
      };
      try {
        ttsResp = await enqueueClientTtsNetwork(async () => {
          if (Date.now() < (mediumCooldownUntil[params.language] || 0) || controller.signal.aborted) {
            return { ok: false, status: 429, data: {} };
          }
          if (params.isPreload && activeInteractiveTtsCount > 0) {
            return { ok: false, status: 429, data: {} };
          }
          return fetchAIWithRetry<{
            audioBase64?: string;
            mimeType?: string;
            audioId?: string;
            audioUrl?: string;
            durationSeconds?: number;
            code?: string;
            error?: string;
          }>(
            '/api/ai/tts',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                text: params.chunkText,
                language: params.language,
                voiceGender: params.voiceGender,
                teacherName: params.teacherName || DEFAULT_NARRATOR_NAME,
              }),
              signal: controller.signal,
            },
            { language: getRetryLocale(params.language), maxRetries: 0, silentRetryStatus: true }
          );
        }, params.isPreload ? 400 : 240);
      } finally {
        if (!params.isPreload) {
          activeInteractiveTtsCount = Math.max(0, activeInteractiveTtsCount - 1);
        }
      }

      window.clearTimeout(timeoutId);
      params.signal?.removeEventListener('abort', onParentAbort);

      if (!ttsResp.ok && (ttsResp.status === 429 || ttsResp.status === 503)) {
        mediumCooldownUntil[params.language] = Date.now() + (ttsResp.status === 429 ? 15_000 : 8_000);
        return null;
      }

      const { ok, data } = ttsResp;

      if (ok && data.audioBase64) {
        const clip: CachedVoiceVoiceEntry = {
          audioBase64: data.audioBase64,
          mimeType: data.mimeType || 'audio/wav',
          audioId: data.audioId,
          audioUrl: data.audioUrl,
          durationSeconds: data.durationSeconds || computeWavDurationFromBase64(data.audioBase64),
        };
        if (mediumCache.size >= 100) {
          const oldestKey = mediumCache.keys().next().value;
          if (oldestKey) mediumCache.delete(oldestKey);
        }
        mediumCache.set(clipCacheKey, clip);
        void saveVoiceClipToCacheAndFirestore({
          language: params.language,
          text: params.chunkText,
          mimeType: clip.mimeType,
          audioBase64: clip.audioBase64,
          audioId: clip.audioId,
          audioUrl: clip.audioUrl,
          durationSeconds: clip.durationSeconds,
          subject: storeSubject,
          teacherName: params.teacherName || DEFAULT_NARRATOR_NAME,
          teacherAvatar: params.teacherAvatar || DEFAULT_NARRATOR_AVATAR,
        });
        if (clip.audioId && clip.audioUrl) {
          void saveVoiceAssetMetadataToFirestore({
            audioId: clip.audioId,
            language: params.language,
            voiceProvider: 'gemini-tts',
            voiceModel: 'gemini-3.8-flash-lite-tts',
            voiceGender: params.voiceGender,
            teacherName: params.teacherName || DEFAULT_NARRATOR_NAME,
            audioUrl: clip.audioUrl,
            durationSeconds: clip.durationSeconds || 2,
            byteSize: Math.round((clip.audioBase64.length * 3) / 4),
            textHash: clip.audioId,
            textPreview: params.chunkText.slice(0, 160),
          });
        }
        return clip;
      }
      return null;
    } catch {
      window.clearTimeout(timeoutId);
      params.signal?.removeEventListener('abort', onParentAbort);
      return null;
    } finally {
      mediumInflight.delete(clipCacheKey);
    }
  })();

  mediumInflight.set(clipCacheKey, requestPromise);
  return requestPromise;
}

export async function preloadAudioSegment(params: {
  text: string;
  language: SpeechLanguageCode;
  trackMode?: AudioTrackMode;
  subject?: string;
  teacherName?: string;
  teacherAvatar?: string;
  voiceGender?: 'male' | 'female';
  maxChunks?: number;
}): Promise<boolean> {
  const normalized = normalizeTextForSpeech(params.text, params.language);
  if (!normalized) return false;
  const maxChunkLen = getSpeechChunkLimit(params.language);
  const chunks = splitSpeechChunks(normalized, maxChunkLen).slice(0, params.maxChunks ?? 1);
  if (chunks.length === 0) return false;
  const gender = params.voiceGender || DEFAULT_VOICE_GENDER;
  let allReady = true;
  for (const chunk of chunks) {
    if (Date.now() < (mediumCooldownUntil[params.language] || 0)) {
      allReady = false;
      break;
    }
    const clip = await fetchOrLoadVoiceClip({
      chunkText: chunk,
      language: params.language,
      trackMode: params.trackMode,
      subject: params.subject,
      teacherName: params.teacherName,
      teacherAvatar: params.teacherAvatar,
      voiceGender: gender,
      timeoutMs: 14000,
      isPreload: true,
    });
    if (!clip) allReady = false;
  }
  return allReady;
}

export async function pregenerateLessonAudioClips(
  segments: Array<{ text: string; label?: string }>,
  options: {
    language: SpeechLanguageCode;
    trackMode?: AudioTrackMode;
    subject?: string;
    teacherName?: string;
    teacherAvatar?: string;
    voiceGender?: 'male' | 'female';
    onProgress?: (done: number, total: number, currentLabel?: string) => void;
    signal?: AbortSignal;
  }
): Promise<{ generated: number; cachedHits: number; failed: number }> {
  const trackMode: AudioTrackMode = options.trackMode || 'recorded';
  const gender = options.voiceGender || DEFAULT_VOICE_GENDER;
  const maxChunkLen = getSpeechChunkLimit(options.language);
  const workItems: Array<{ chunk: string; label?: string }> = [];
  const seenChunks = new Set<string>();

  for (const seg of segments) {
    const norm = normalizeTextForSpeech(seg.text, options.language);
    if (!norm) continue;
    for (const chunk of splitSpeechChunks(norm, maxChunkLen)) {
      if (!seenChunks.has(chunk)) {
        seenChunks.add(chunk);
        workItems.push({ chunk, label: seg.label });
      }
    }
  }

  const mediumCache = getMediumCache(options.language);
  let generated = 0;
  let cachedHits = 0;
  let failed = 0;
  const total = workItems.length;
  options.onProgress?.(0, total);

  for (let idx = 0; idx < workItems.length; idx++) {
    if (options.signal?.aborted) break;
    const item = workItems[idx];
    const cacheKey = buildClipCacheKey(
      options.language,
      item.chunk,
      options.subject,
      gender,
      trackMode
    );
    const alreadyMem = mediumCache.has(cacheKey);
    const localOnly = alreadyMem
      ? mediumCache.get(cacheKey)!
      : await fetchOrLoadVoiceClip({
          chunkText: item.chunk,
          language: options.language,
          trackMode,
          subject: options.subject,
          teacherName: options.teacherName,
          teacherAvatar: options.teacherAvatar,
          voiceGender: gender,
          allowNetworkFetch: false,
        });

    if (localOnly) {
      cachedHits += 1;
    } else {
      if (Date.now() < (mediumCooldownUntil[options.language] || 0)) {
        failed += 1;
      } else {
        const netClip = await fetchOrLoadVoiceClip({
          chunkText: item.chunk,
          language: options.language,
          trackMode,
          subject: options.subject,
          teacherName: options.teacherName,
          teacherAvatar: options.teacherAvatar,
          voiceGender: gender,
          signal: options.signal,
          timeoutMs: 16000,
        });
        if (netClip) {
          generated += 1;
          await new Promise((resolve) => window.setTimeout(resolve, 300));
        } else {
          failed += 1;
        }
      }
    }

    options.onProgress?.(idx + 1, total, item.label);
  }

  return { generated, cachedHits, failed };
}

async function fetchGeminiTtsClip(
  chunkText: string,
  language: SpeechLanguageCode,
  session: ActiveSession,
  chunkIdx: number,
  timeoutMs = 14000
): Promise<CachedVoiceVoiceEntry | null> {
  const backoffDelays = [900];

  for (let attempt = 0; attempt <= 1; attempt++) {
    if (!isSessionValid(session, session.token)) return null;
    if (
      Date.now() < (mediumCooldownUntil[language] || 0) &&
      !session.chunkAudioUrls[chunkIdx]
    ) {
      return null;
    }

    const controller = new AbortController();
    const prevController = session.abortController;
    session.abortController = controller;
    const onParentAbort = () => controller.abort();
    prevController?.signal.addEventListener('abort', onParentAbort, { once: true });

    const clip = await fetchOrLoadVoiceClip({
      chunkText,
      language,
      trackMode: session.trackMode,
      subject: session.subject,
      teacherName: session.teacherName,
      voiceGender: session.voiceGender,
      pregeneratedAudioId: session.chunkAudioIds[chunkIdx],
      pregeneratedAudioUrl: session.chunkAudioUrls[chunkIdx],
      pregeneratedDurationSec: session.chunkDurationsSec[chunkIdx],
      signal: controller.signal,
      timeoutMs,
    });

    prevController?.signal.removeEventListener('abort', onParentAbort);
    if (!isSessionValid(session, session.token)) return null;
    if (clip) {
      if (clip.durationSeconds) {
        session.chunkDurationsSec[chunkIdx] = clip.durationSeconds;
      }
      if (clip.audioId) {
        session.chunkAudioIds[chunkIdx] = clip.audioId;
      }
      if (clip.audioUrl) {
        session.chunkAudioUrls[chunkIdx] = clip.audioUrl;
      }
      session.chunkBase64Map[chunkIdx] = clip.audioBase64;
      syncSessionTiming(session, 0);
      return clip;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return null;
    }
    if (Date.now() < (mediumCooldownUntil[language] || 0)) {
      return null;
    }
    if (attempt < 1) {
      await new Promise((resolve) => window.setTimeout(resolve, backoffDelays[attempt]));
    }
  }
  return null;
}

export async function playTextAudio(params: {
  id: string;
  text: string;
  language: SpeechLanguageCode;
  trackMode?: AudioTrackMode;
  subject?: string;
  teacherName?: string;
  voiceGender?: 'male' | 'female';
  playbackRate?: number;
  onStatus: (snapshot: AudioStatusSnapshot) => void;
  onFinished?: () => void;
  forceRestart?: boolean;
  allowCaptionSyncFallback?: boolean;
  instantFallbackOnColdCache?: boolean;
  startAtChunk?: number;
}): Promise<void> {
  const trackMode: AudioTrackMode = params.trackMode || 'general';
  const normalizedFullText = normalizeTextForSpeech(params.text, params.language);
  if (!normalizedFullText) return;

  // Toggle pause/resume only if clicking the exact same active item, trackMode, and language (unless forceRestart)
  if (
    !params.forceRestart &&
    activeSession &&
    activeSession.id === params.id &&
    activeSession.language === params.language &&
    activeSession.trackMode === trackMode
  ) {
    if (activeSession.isPaused) {
      await resumeActiveAudio();
    } else {
      pauseActiveAudio();
    }
    return;
  }

  // Stop any previous overlapping playback cleanly, then unlock/bless mobile audio synchronously
  stopAllAppAudio();
  const unlockedAudioEl = primeBrowserAudioPlayback();

  const token = ++sessionCounter;
  const modeEpoch = modeEpochCounters[trackMode];
  const mediumEpoch = mediumEpochCounters[params.language];
  const abortController = new AbortController();

  const geminiChunks = splitSpeechChunks(normalizedFullText, getSpeechChunkLimit(params.language));
  if (geminiChunks.length === 0) return;

  const langCheck = await checkServerLanguageEnabled(params.language);
  if (!langCheck.allowed) {
    params.onStatus({
      id: params.id,
      state: 'error',
      engine: null,
      trackMode,
      language: params.language,
      errorCode: 'LANGUAGE_DISABLED',
      canRetry: false,
      canContinue: false,
      message: langCheck.reason || 'Language is not supported or disabled by Admin.',
    });
    return;
  }

  const voiceGender: 'male' | 'female' = params.voiceGender || DEFAULT_VOICE_GENDER;
  const playbackRate = Math.max(0.75, Math.min(2, params.playbackRate ?? 1));
  const initialDurations = geminiChunks.map((c) => estimateChunkDurationSec(c));
  const startIdx = Math.max(
    0,
    Math.min(geminiChunks.length - 1, Math.floor(params.startAtChunk ?? 0))
  );

  const session: ActiveSession = {
    token,
    trackMode,
    modeEpoch,
    mediumEpoch,
    id: params.id,
    language: params.language,
    subject: params.subject,
    teacherName: params.teacherName || DEFAULT_NARRATOR_NAME,
    voiceGender,
    playbackRate,
    audioEl: unlockedAudioEl,
    objectUrl: null,
    webAudioCtx: null,
    abortController,
    captionTimerId: null,
    captionRemainingMs: 0,
    captionStartedAt: 0,
    captionFallbackFn: null,
    keepAliveTimerId: null,
    progressTimerId: null,
    activeUtterance: null,
    engine: null,
    chunkIndex: startIdx + 1,
    totalChunks: geminiChunks.length,
    chunks: geminiChunks,
    chunkDurationsSec: initialDurations,
    chunkAudioIds: new Array(geminiChunks.length).fill(undefined),
    chunkAudioUrls: new Array(geminiChunks.length).fill(undefined),
    chunkBase64Map: {},
    activeChunkIndex: startIdx,
    activeChunkText: geminiChunks[startIdx],
    elapsedSec: 0,
    totalDurationSec: Number(initialDurations.reduce((a, b) => a + b, 0).toFixed(1)),
    progressRatio: 0,
    canRetry: false,
    canContinue: false,
    speechCtx: null,
    isPaused: false,
    isSpeakingNow: false,
    speechEnergy: 0,
    boundaryCharIndex: undefined,
    boundaryLength: undefined,
    boundaryTick: 0,
    sourceParams: { ...params, trackMode },
    jumpRequestedIdx: null,
    onStatus: params.onStatus,
    onFinished: params.onFinished,
  };
  activeSession = session;
  lastRecoverableErrorSession = null;
  syncSessionTiming(session, 0);

  const mediumCache = getMediumCache(params.language);
  const startChunkKey = buildClipCacheKey(
    params.language,
    geminiChunks[startIdx],
    params.subject,
    voiceGender,
    trackMode
  );
  const hasSyncMemHit = mediumCache.has(startChunkKey);
  if (!hasSyncMemHit && !params.instantFallbackOnColdCache) {
    notify(session, {
      state: 'loading',
      engine: null,
      message: getLocalizedStatus(
        params.language,
        'loading',
        undefined,
        formatChunkProgress(startIdx + 1, geminiChunks.length)
      ),
    });
  }

  // Batch check server for pregenerated WAV assets so Recorded Video & cached audio start immediately
  const prebuiltClips = await resolvePrebuiltServerClips({
    texts: geminiChunks,
    language: params.language,
    voiceGender,
  });
  if (!isSessionValid(session, token)) return;

  for (const clipMeta of prebuiltClips) {
    if (clipMeta.index >= 0 && clipMeta.index < geminiChunks.length && clipMeta.ready) {
      session.chunkAudioIds[clipMeta.index] = clipMeta.audioId;
      session.chunkAudioUrls[clipMeta.index] = clipMeta.audioUrl;
      if (clipMeta.durationSeconds > 0) {
        session.chunkDurationsSec[clipMeta.index] = clipMeta.durationSeconds;
      }
    }
  }
  syncSessionTiming(session, 0);

  const handleTotalFailure = (missingNativeVoice: boolean, fromChunkIndex = 0) => {
    if (!isSessionValid(session, token)) return;
    if (params.allowCaptionSyncFallback) {
      runTimedCaptionFallback(session, geminiChunks, fromChunkIndex, missingNativeVoice);
      return;
    }
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    const errorCode = isOffline ? 'OFFLINE' : 'GENERATION_FAILED';
    const message = isOffline
      ? 'Internet connection unavailable. Check connection and tap Retry.'
      : getLocalizedStatus(params.language, 'playback_error');

    lastRecoverableErrorSession = {
      params: { ...params, trackMode },
      failedChunkIndex: fromChunkIndex,
      totalChunks: geminiChunks.length,
    };

    void logVoiceErrorToFirestore({
      code: errorCode,
      language: params.language,
      message,
    });

    activeSession = null;
    session.onStatus({
      id: params.id,
      state: 'error',
      engine: null,
      trackMode,
      language: params.language,
      nativeVoiceMissing: missingNativeVoice,
      chunks: geminiChunks,
      activeChunkIndex: fromChunkIndex,
      activeChunkText: geminiChunks[fromChunkIndex],
      elapsedSec: session.elapsedSec,
      totalDurationSec: session.totalDurationSec,
      progressRatio: session.progressRatio,
      errorCode,
      canRetry: true,
      canContinue: fromChunkIndex + 1 < geminiChunks.length,
      message,
    });
  };

  const fallbackRemainder = async (fromChunkIndex: number) => {
    if (!isSessionValid(session, token)) return;
    if (fromChunkIndex >= geminiChunks.length) {
      activeSession = null;
      session.onStatus({
        id: null,
        state: 'idle',
        engine: null,
        language: params.language,
        message: '',
      });
      session.onFinished?.();
      return;
    }

    const result = await speakWithBrowserSynthesis(session, geminiChunks, fromChunkIndex);
    if (!result.ok && isSessionValid(session, token)) {
      handleTotalFailure(result.missingNativeVoice, fromChunkIndex);
    }
  };

  const playChunkViaWebAudio = async (
    audioBase64: string,
    chunkIdx: number
  ): Promise<'ended' | 'aborted' | 'failed'> => {
    const ctx = getOrCreateAudioContext();
    if (!ctx || !isSessionValid(session, token)) return 'failed';
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const bytes = base64ToUint8Array(audioBase64);
      const copyBuffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer;
      const decodedBuffer = await ctx.decodeAudioData(copyBuffer);
      if (!isSessionValid(session, token)) return 'aborted';

      session.chunkDurationsSec[chunkIdx] = Number(decodedBuffer.duration.toFixed(2));
      syncSessionTiming(session, 0);

      return await new Promise<'ended' | 'aborted' | 'failed'>((resolve) => {
        let settled = false;
        const finishChunk = (outcome: 'ended' | 'aborted' | 'failed') => {
          if (settled) return;
          settled = true;
          if (session.progressTimerId !== null) {
            window.clearInterval(session.progressTimerId);
            session.progressTimerId = null;
          }
          stopWebAudioSource(session.webAudioCtx);
          session.webAudioCtx = null;
          resolve(outcome);
        };

        const webCtx: WebAudioChunkContext = {
          buffer: decodedBuffer,
          source: null,
          startedAt: 0,
          offsetSec: 0,
          onChunkDone: finishChunk,
        };
        session.webAudioCtx = webCtx;

        const started = startWebAudioBufferFromOffset(session, webCtx);
        if (!started) {
          finishChunk('failed');
          return;
        }

        const chunkText = geminiChunks[chunkIdx] || '';
        session.isSpeakingNow = !globalAudioMuted;
        session.speechEnergy = readWebAudioSpeechEnergy(0);
        session.boundaryTick += 1;
        const initBounds = computeWordBoundsAtRatio(chunkText, 0);
        if (initBounds) {
          session.boundaryCharIndex = initBounds.charIndex;
          session.boundaryLength = initBounds.length;
        }

        if (session.progressTimerId !== null) {
          window.clearInterval(session.progressTimerId);
        }
        session.progressTimerId = window.setInterval(() => {
          if (!isSessionValid(session, token) || session.isPaused || !session.webAudioCtx || !sharedAudioContext) {
            return;
          }
          const played =
            session.webAudioCtx.offsetSec +
            Math.max(0, sharedAudioContext.currentTime - session.webAudioCtx.startedAt) *
              (session.playbackRate || 1);
          const dur = Math.max(0.4, decodedBuffer.duration || estimateChunkDurationSec(chunkText));
          const bounds = computeWordBoundsAtRatio(chunkText, played / dur);
          if (bounds) {
            if (session.boundaryCharIndex !== bounds.charIndex) {
              session.boundaryTick += 1;
            }
            session.boundaryCharIndex = bounds.charIndex;
            session.boundaryLength = bounds.length;
          }
          session.isSpeakingNow = !globalAudioMuted;
          session.speechEnergy = readWebAudioSpeechEnergy(played);
          syncSessionTiming(session, played);
          notify(session, {
            state: 'playing',
            engine: 'gemini-tts',
            isSpeaking: !globalAudioMuted,
            speechEnergy: session.speechEnergy,
            message: getLocalizedStatus(
              params.language,
              'playing_ai',
              undefined,
              formatChunkProgress(chunkIdx + 1, geminiChunks.length)
            ),
          });
        }, 120);

        notify(session, {
          state: 'playing',
          engine: 'gemini-tts',
          isSpeaking: !globalAudioMuted,
          speechEnergy: session.speechEnergy,
          message: getLocalizedStatus(
            params.language,
            'playing_ai',
            undefined,
            formatChunkProgress(chunkIdx + 1, geminiChunks.length)
          ),
        });
      });
    } catch {
      session.webAudioCtx = null;
      session.isSpeakingNow = false;
      session.speechEnergy = 0;
      return 'failed';
    }
  };

  const playSingleWavChunk = async (
    audioBase64: string,
    mimeType: string,
    chunkIdx: number
  ): Promise<'ended' | 'aborted' | 'failed'> => {
    if (!isSessionValid(session, token)) return 'aborted';

    session.engine = 'gemini-tts';
    session.voiceLabel =
      params.language === 'as'
        ? 'আমাৰ সপোন · অসমীয়া AI কণ্ঠ'
        : `আমাৰ সপোন · ${getMediumDisplayLabel(params.language)}`;
    session.usedFallbackVoice = false;
    session.nativeVoiceMissing = false;
    session.chunks = geminiChunks;
    session.activeChunkIndex = chunkIdx;
    session.chunkIndex = chunkIdx + 1;
    session.totalChunks = geminiChunks.length;
    session.activeChunkText = geminiChunks[chunkIdx];
    session.canRetry = false;
    session.canContinue = false;
    session.errorCode = undefined;
    session.isPaused = false;
    session.isSpeakingNow = false;
    session.speechEnergy = 0;
    session.boundaryCharIndex = undefined;
    session.boundaryLength = undefined;
    syncSessionTiming(session, 0);

    if (unlockedAudioEl) {
      const htmlOutcome = await new Promise<'ended' | 'aborted' | 'failed'>((resolve) => {
        if (activeSession?.token !== token) {
          resolve('aborted');
          return;
        }

        if (session.objectUrl) {
          try {
            URL.revokeObjectURL(session.objectUrl);
          } catch {
            // ignore
          }
          session.objectUrl = null;
        }

        const blobUrl = base64ToWavBlobUrl(audioBase64, mimeType || 'audio/wav');
        session.objectUrl = blobUrl;

        let settled = false;
        const chunkText = geminiChunks[chunkIdx] || '';
        const done = (outcome: 'ended' | 'aborted' | 'failed') => {
          if (settled) return;
          settled = true;
          session.isSpeakingNow = false;
          session.speechEnergy = 0;
          if (session.progressTimerId !== null) {
            window.clearInterval(session.progressTimerId);
            session.progressTimerId = null;
          }
          unlockedAudioEl.onplaying = null;
          unlockedAudioEl.onwaiting = null;
          unlockedAudioEl.onpause = null;
          unlockedAudioEl.onended = null;
          unlockedAudioEl.onerror = null;
          if (session.objectUrl === blobUrl) {
            try {
              URL.revokeObjectURL(blobUrl);
            } catch {
              // ignore
            }
            session.objectUrl = null;
          }
          resolve(outcome);
        };

        const emitPlayingTelemetry = () => {
          if (settled || activeSession?.token !== token || session.isPaused) return;
          const dur =
            Number.isFinite(unlockedAudioEl.duration) && unlockedAudioEl.duration > 0
              ? unlockedAudioEl.duration
              : estimateChunkDurationSec(chunkText);
          if (Number.isFinite(unlockedAudioEl.duration) && unlockedAudioEl.duration > 0) {
            session.chunkDurationsSec[chunkIdx] = Number(unlockedAudioEl.duration.toFixed(2));
          }
          const curTime = unlockedAudioEl.currentTime || 0;
          const bounds = computeWordBoundsAtRatio(chunkText, curTime / Math.max(0.4, dur));
          if (bounds) {
            if (session.boundaryCharIndex !== bounds.charIndex) {
              session.boundaryTick += 1;
            }
            session.boundaryCharIndex = bounds.charIndex;
            session.boundaryLength = bounds.length;
          }
          session.isSpeakingNow = !globalAudioMuted && !unlockedAudioEl.paused && !unlockedAudioEl.ended;
          session.speechEnergy = session.isSpeakingNow
            ? Number((0.44 + 0.4 * Math.abs(Math.sin(curTime * 8.4))).toFixed(2))
            : 0;
          syncSessionTiming(session, curTime);
          notify(session, {
            state: 'playing',
            engine: 'gemini-tts',
            isSpeaking: session.isSpeakingNow,
            speechEnergy: session.speechEnergy,
            message: getLocalizedStatus(
              params.language,
              'playing_ai',
              undefined,
              formatChunkProgress(chunkIdx + 1, geminiChunks.length)
            ),
          });
        };

        unlockedAudioEl.onplaying = () => {
          if (settled || activeSession?.token !== token || session.isPaused) return;
          session.isSpeakingNow = !globalAudioMuted;
          session.boundaryTick += 1;
          if (session.progressTimerId === null) {
            session.progressTimerId = window.setInterval(emitPlayingTelemetry, 120);
          }
          emitPlayingTelemetry();
        };

        unlockedAudioEl.onwaiting = () => {
          if (settled || activeSession?.token !== token || session.isPaused) return;
          session.isSpeakingNow = false;
          session.speechEnergy = 0;
          notify(session, {
            state: 'loading',
            engine: 'gemini-tts',
            isSpeaking: false,
            speechEnergy: 0,
            message: getLocalizedStatus(
              params.language,
              'loading',
              undefined,
              formatChunkProgress(chunkIdx + 1, geminiChunks.length)
            ),
          });
        };

        unlockedAudioEl.onpause = () => {
          if (settled || activeSession?.token !== token) return;
          session.isSpeakingNow = false;
          session.speechEnergy = 0;
        };

        unlockedAudioEl.onended = () => {
          if (activeSession?.token !== token) {
            done('aborted');
            return;
          }
          done('ended');
        };

        unlockedAudioEl.onerror = () => {
          if (activeSession?.token !== token) {
            done('aborted');
            return;
          }
          done('failed');
        };

        unlockedAudioEl.src = blobUrl;
        unlockedAudioEl.currentTime = 0;
        unlockedAudioEl.muted = globalAudioMuted;
        unlockedAudioEl.playbackRate = Math.max(0.75, Math.min(2, session.playbackRate || 1));

        unlockedAudioEl
          .play()
          .then(() => {
            if (activeSession?.token !== token) {
              done('aborted');
              return;
            }
            unlockedAudioEl.playbackRate = Math.max(0.75, Math.min(2, session.playbackRate || 1));
            if (session.progressTimerId !== null) {
              window.clearInterval(session.progressTimerId);
            }
            session.progressTimerId = window.setInterval(emitPlayingTelemetry, 120);
            if (!unlockedAudioEl.paused && unlockedAudioEl.readyState >= 2) {
              emitPlayingTelemetry();
            }
          })
          .catch(() => {
            done('failed');
          });
      });

      if (htmlOutcome === 'ended' || htmlOutcome === 'aborted') {
        return htmlOutcome;
      }
    }

    return playChunkViaWebAudio(audioBase64, chunkIdx);
  };

  // Instant-start check ONLY if browser natively supports the selected medium (never skip Gemini TTS to wrong language!)
  let firstClipOverride: CachedVoiceVoiceEntry | null = null;
  if (params.instantFallbackOnColdCache && !session.chunkAudioUrls[startIdx]) {
    if (hasSyncMemHit) {
      firstClipOverride = mediumCache.get(startChunkKey) || null;
    } else {
      const localCheckPromise = fetchOrLoadVoiceClip({
        chunkText: geminiChunks[startIdx],
        language: params.language,
        trackMode,
        subject: params.subject,
        teacherName: session.teacherName,
        voiceGender,
        allowNetworkFetch: false,
      });
      const timedLocalHit = await Promise.race([
        localCheckPromise,
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 160)),
      ]);
      if (!isSessionValid(session, token)) return;
      if (timedLocalHit) {
        firstClipOverride = timedLocalHit;
      } else {
        const voices = await getAvailableVoices(150);
        if (!isSessionValid(session, token)) return;
        const nativeVoiceCheck = selectBestVoice(
          voices,
          params.language,
          params.language === 'en' && !hasIndicScript(normalizedFullText),
          voiceGender
        );
        if (nativeVoiceCheck.voice && nativeVoiceCheck.matchType === 'native') {
          void preloadAudioSegment({
            text: normalizedFullText,
            language: params.language,
            trackMode,
            subject: params.subject,
            teacherName: session.teacherName,
            voiceGender,
            maxChunks: Math.min(2, geminiChunks.length),
          });
          await fallbackRemainder(startIdx);
          return;
        }
      }
    }
  }

  let nextPrefetchPromise: Promise<CachedVoiceVoiceEntry | null> | null = firstClipOverride
    ? Promise.resolve(firstClipOverride)
    : fetchGeminiTtsClip(geminiChunks[startIdx], params.language, session, startIdx);

  let i = startIdx;
  while (i < geminiChunks.length) {
    if (!isSessionValid(session, token)) return;

    const clip = await (nextPrefetchPromise ||
      fetchGeminiTtsClip(geminiChunks[i], params.language, session, i));
    nextPrefetchPromise = null;

    if (!isSessionValid(session, token)) return;

    if (session.jumpRequestedIdx !== null) {
      const jumped = session.jumpRequestedIdx;
      session.jumpRequestedIdx = null;
      i = jumped;
      continue;
    }

    if (!clip) {
      await fallbackRemainder(i);
      return;
    }

    session.chunkBase64Map[i] = clip.audioBase64;
    if (clip.audioId) session.chunkAudioIds[i] = clip.audioId;
    if (clip.audioUrl) session.chunkAudioUrls[i] = clip.audioUrl;

    if (i + 1 < geminiChunks.length) {
      const nextKey = buildClipCacheKey(
        params.language,
        geminiChunks[i + 1],
        params.subject,
        voiceGender,
        trackMode
      );
      if (!mediumCache.has(nextKey)) {
        nextPrefetchPromise = fetchGeminiTtsClip(
          geminiChunks[i + 1],
          params.language,
          session,
          i + 1,
          14000
        );
      }
    }

    const outcome = await playSingleWavChunk(clip.audioBase64, clip.mimeType, i);
    if (outcome === 'aborted' || activeSession?.token !== token) {
      return;
    }
    if (session.jumpRequestedIdx !== null) {
      const jumped = session.jumpRequestedIdx;
      session.jumpRequestedIdx = null;
      nextPrefetchPromise = null;
      i = jumped;
      continue;
    }
    if (outcome === 'failed') {
      await fallbackRemainder(i);
      return;
    }
    i += 1;
  }

  if (activeSession?.token === token) {
    activeSession = null;
    session.isSpeakingNow = false;
    session.speechEnergy = 0;
    session.boundaryCharIndex = undefined;
    session.boundaryLength = undefined;
    session.onStatus({
      id: null,
      state: 'idle',
      engine: null,
      language: params.language,
      isMuted: globalAudioMuted,
      isSpeaking: false,
      speechEnergy: 0,
      boundaryTick: 0,
      elapsedSec: session.totalDurationSec,
      totalDurationSec: session.totalDurationSec,
      progressRatio: 1,
      message: '',
    });
    session.onFinished?.();
  }
}

