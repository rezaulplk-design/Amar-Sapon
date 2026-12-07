import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LANGUAGES } from '../data/translations';
import type {
  CachedPresentationScene,
  LanguageCode,
  PresentationSceneGroup,
  SpeechLanguageCode,
} from '../types/edu';
import {
  AudioStatusSnapshot,
  AudioTrackMode,
  BrowserVoiceInfo,
  continueActiveAudioAfterError,
  downloadActiveAudioWav,
  getActiveAudioMuted,
  getMediumVoiceTrackProfile,
  inspectVoiceAvailability,
  jumpToActiveSentence,
  MEDIUM_VOICE_TRACKS,
  MediumVoiceTrackProfile,
  nextActiveSentence,
  pauseActiveAudio,
  playTextAudio,
  pregenerateLessonAudioClips,
  preloadAudioSegment,
  previousActiveSentence,
  primeBrowserAudioPlayback,
  resumeActiveAudio,
  retryActiveAudioFromFailedChunk,
  seekActiveAudioProgress,
  setActiveAudioMuted,
  setActiveAudioPlaybackRate,
  stopAllAppAudio,
  stopAudioForMedium,
  stopAudioForMode,
} from '../utils/audioPlayer';
import {
  getSpeechChunkLimit,
  normalizeTextForSpeech,
  splitSpeechChunks,
} from '../utils/speechTextNormalizer';

export type { AudioStatusSnapshot, AudioTrackMode, BrowserVoiceInfo, MediumVoiceTrackProfile };
export {
  getMediumVoiceTrackProfile,
  MEDIUM_VOICE_TRACKS,
  stopAudioForMedium,
  stopAudioForMode,
};

export type VoicePlaybackPose = 'speaking' | 'listening' | 'paused' | 'idle';

export type ControllerSectionFilter = 'all' | PresentationSceneGroup;

export interface ControllerJumpRequest {
  slideId?: string;
  sourceItemId?: string;
  sceneGroup?: ControllerSectionFilter;
  autoPlay?: boolean;
  nonce: number;
}

export const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 2] as const;

const ALLOWED_CLASSROOM_LANGUAGES = new Set<LanguageCode>(['as', 'hi', 'bn', 'en']);

export const STAGE_LANGUAGE_OPTIONS: Array<{ code: LanguageCode; nativeName: string }> =
  LANGUAGES.filter((lang) => ALLOWED_CLASSROOM_LANGUAGES.has(lang.code)).map((lang) => ({
    code: lang.code,
    nativeName: lang.nativeName,
  }));

export const IDLE_AUDIO_STATUS: AudioStatusSnapshot = {
  id: null,
  state: 'idle',
  engine: null,
  isSpeaking: false,
  speechEnergy: 0,
  boundaryTick: 0,
  message: '',
};

export function formatAudioClock(sec?: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function normalizeClassroomSpeechText(
  text: string,
  language: SpeechLanguageCode
): string {
  return normalizeTextForSpeech(text, language);
}

export function splitClassroomSpeechChunks(
  normalizedText: string,
  maxChunkLength?: number,
  language?: SpeechLanguageCode
): string[] {
  const limit = language
    ? getMediumVoiceTrackProfile(language).chunkLimit || getSpeechChunkLimit(language)
    : maxChunkLength ?? 195;
  return splitSpeechChunks(normalizedText, limit);
}

export async function inspectClassroomVoice(
  language: SpeechLanguageCode
): Promise<BrowserVoiceInfo> {
  return inspectVoiceAvailability(language);
}

export async function preloadClassroomVoice(params: {
  text: string;
  language: SpeechLanguageCode;
  trackMode?: AudioTrackMode;
  subject?: string;
  teacherName?: string;
  teacherAvatar?: string;
  voiceGender?: 'male' | 'female';
  maxChunks?: number;
}): Promise<boolean> {
  return preloadAudioSegment({ ...params, voiceGender: 'female' });
}

export async function pregenerateClassroomLessonVoice(
  segments: Array<{ text: string; label?: string }>,
  options: {
    language: SpeechLanguageCode;
    trackMode?: AudioTrackMode;
    subject?: string;
    teacherName?: string;
    teacherAvatar?: string;
    voiceGender?: 'male' | 'female';
    signal?: AbortSignal;
    onProgress?: (done: number, total: number, currentLabel?: string) => void;
  }
): Promise<{ generated: number; cachedHits: number; failed: number }> {
  return pregenerateLessonAudioClips(segments, { ...options, voiceGender: 'female' });
}

export async function speakClassroomNarration(params: {
  id: string;
  text: string;
  language: SpeechLanguageCode;
  trackMode?: AudioTrackMode;
  subject?: string;
  teacherName?: string;
  voiceGender?: 'male' | 'female';
  playbackRate?: number;
  forceRestart?: boolean;
  allowCaptionSyncFallback?: boolean;
  instantFallbackOnColdCache?: boolean;
  startAtChunk?: number;
  onStatus: (snapshot: AudioStatusSnapshot) => void;
  onFinished?: () => void;
}): Promise<void> {
  return playTextAudio({ ...params, voiceGender: 'female' });
}

export function pauseClassroomVoice(): void {
  pauseActiveAudio();
}

export async function resumeClassroomVoice(): Promise<void> {
  return resumeActiveAudio();
}

export function stopClassroomVoice(): void {
  stopAllAppAudio();
}

export function stopClassroomVoiceForMode(mode: AudioTrackMode): void {
  stopAudioForMode(mode);
}

export function stopClassroomVoiceForMedium(language: SpeechLanguageCode): void {
  stopAudioForMedium(language);
}

export function jumpClassroomSentence(chunkIndex: number): void {
  jumpToActiveSentence(chunkIndex);
}

export function previousClassroomSentence(): void {
  previousActiveSentence();
}

export function nextClassroomSentence(): void {
  nextActiveSentence();
}

export function seekClassroomProgress(ratio: number): void {
  seekActiveAudioProgress(ratio);
}

export async function retryClassroomAudio(): Promise<void> {
  return retryActiveAudioFromFailedChunk();
}

export async function continueClassroomAudio(): Promise<void> {
  return continueActiveAudioAfterError();
}

export async function downloadClassroomAudioWav(): Promise<boolean> {
  return downloadActiveAudioWav();
}

export function setClassroomAudioMuted(muted: boolean): void {
  setActiveAudioMuted(muted);
}

export function getClassroomAudioMuted(): boolean {
  return getActiveAudioMuted();
}

export function setClassroomPlaybackRate(rate: number): void {
  setActiveAudioPlaybackRate(rate);
}

export function primeClassroomAudio(): void {
  primeBrowserAudioPlayback();
}

export interface UseClassroomVoiceControllerParams {
  modePrefix: 'recorded' | 'live';
  chapterId: string;
  subject: string;
  stageVoiceLang: LanguageCode;
  voiceGender?: 'male' | 'female';
  allSlides: CachedPresentationScene[];
  jumpRequest?: ControllerJumpRequest | null;
  isListeningHint?: boolean;
  customCaptionText?: string | null;
  onChapterOrLanguageReset?: () => void;
}

export function useClassroomVoiceController({
  modePrefix,
  chapterId,
  subject,
  stageVoiceLang,
  allSlides,
  jumpRequest,
  isListeningHint = false,
  customCaptionText = null,
  onChapterOrLanguageReset,
}: UseClassroomVoiceControllerParams) {
  const voiceGender: 'female' = 'female';
  const [sectionFilter, setSectionFilter] = useState<ControllerSectionFilter>('all');
  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [autoAdvanceEnabled, setAutoAdvanceEnabled] = useState<boolean>(true);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => getClassroomAudioMuted());
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [revealAllNotes, setRevealAllNotes] = useState<boolean>(false);
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>(IDLE_AUDIO_STATUS);
  const [voiceInfo, setVoiceInfo] = useState<BrowserVoiceInfo | null>(null);
  const [downloadingWav, setDownloadingWav] = useState<boolean>(false);

  const advanceTimerRef = useRef<number | null>(null);
  const lastHandledJumpNonceRef = useRef<number>(0);
  const autoAdvanceRef = useRef<boolean>(autoAdvanceEnabled);
  autoAdvanceRef.current = autoAdvanceEnabled;

  const playbackRateRef = useRef<number>(playbackRate);
  playbackRateRef.current = playbackRate;

  const lastCustomClipRef = useRef<{ id: string; text: string } | null>(null);
  const onResetRef = useRef(onChapterOrLanguageReset);
  onResetRef.current = onChapterOrLanguageReset;

  const visibleSlides = useMemo(() => {
    if (sectionFilter === 'all') return allSlides;
    return allSlides.filter((s) => s.sceneGroup === sectionFilter);
  }, [allSlides, sectionFilter]);

  const visibleSlidesRef = useRef<CachedPresentationScene[]>(visibleSlides);
  visibleSlidesRef.current = visibleSlides;

  const safeIndex = Math.min(slideIndex, Math.max(0, visibleSlides.length - 1));
  const currentSlide = visibleSlides[safeIndex] || allSlides[0];

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    clearAdvanceTimer();
    stopClassroomVoiceForMode(modePrefix);
    setIsPlaying(false);
    setAudioStatus({ ...IDLE_AUDIO_STATUS, trackMode: modePrefix, isMuted: getClassroomAudioMuted() });
  }, [clearAdvanceTimer, modePrefix]);

  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      stopClassroomVoiceForMode(modePrefix);
    };
  }, [clearAdvanceTimer, modePrefix]);

  // Reset playback cleanly whenever chapter, language medium, or teacher changes
  useEffect(() => {
    setSlideIndex(0);
    setRevealAllNotes(false);
    lastCustomClipRef.current = null;
    onResetRef.current?.();
    stopPlayback();

    let cancelled = false;
    const refreshVoice = () => {
      void inspectClassroomVoice(stageVoiceLang).then((info) => {
        if (!cancelled) setVoiceInfo(info);
      });
    };
    refreshVoice();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoice);
      return () => {
        cancelled = true;
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoice);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [chapterId, stageVoiceLang, stopPlayback]);

  // Preload current slide audio gently after brief debounce (next slide/chunk prefetches sequentially during playback)
  useEffect(() => {
    if (!currentSlide?.spokenNarration || isPlaying) return;
    const timerId = window.setTimeout(() => {
      void preloadClassroomVoice({
        text: currentSlide.spokenNarration,
        language: stageVoiceLang,
        trackMode: modePrefix,
        subject,
        teacherName: 'Amar Sapon Voice Narrator',
        teacherAvatar: 'slideshow',
        voiceGender,
        maxChunks: 1,
      });
    }, 350);
    return () => window.clearTimeout(timerId);
  }, [
    currentSlide?.id,
    currentSlide?.spokenNarration,
    isPlaying,
    modePrefix,
    stageVoiceLang,
    subject,
    voiceGender,
  ]);

  const buildSlideClipId = useCallback(
    (slideId: string) =>
      `${modePrefix}-slide-${slideId}-${stageVoiceLang}-${voiceGender}`,
    [modePrefix, stageVoiceLang, voiceGender]
  );

  const speakSlideAt = useCallback(
    (
      idx: number,
      autoAdvance: boolean,
      forceRestart = false,
      slidesList?: CachedPresentationScene[],
      startAtChunk = 0
    ) => {
      const targetSlides = slidesList || visibleSlidesRef.current;
      const slide = targetSlides[idx];
      if (!slide) {
        setIsPlaying(false);
        return;
      }
      clearAdvanceTimer();
      lastCustomClipRef.current = null;
      const slideClipId = buildSlideClipId(slide.id);

      setIsPlaying(true);
      void speakClassroomNarration({
        id: slideClipId,
        text: slide.spokenNarration,
        language: stageVoiceLang,
        trackMode: modePrefix,
        subject,
        teacherName: 'Amar Sapon Voice Narrator',
        voiceGender,
        playbackRate: playbackRateRef.current,
        forceRestart,
        allowCaptionSyncFallback: true,
        instantFallbackOnColdCache: false,
        startAtChunk,
        onStatus: (snap) => {
          setAudioStatus(snap);
          if (typeof snap.isMuted === 'boolean') {
            setIsAudioMuted(snap.isMuted);
          }
          if (snap.state === 'error') {
            setIsPlaying(false);
          } else if (snap.state === 'paused') {
            setIsPlaying(false);
          }
        },
        onFinished: () => {
          if (!autoAdvance || !autoAdvanceRef.current) {
            setIsPlaying(false);
            return;
          }
          const nextIdx = idx + 1;
          if (nextIdx >= targetSlides.length) {
            setIsPlaying(false);
            return;
          }
          advanceTimerRef.current = window.setTimeout(() => {
            setSlideIndex(nextIdx);
            speakSlideAt(nextIdx, autoAdvanceRef.current, true, targetSlides);
          }, 550);
        },
      });
    },
    [
      voiceGender,
      buildSlideClipId,
      clearAdvanceTimer,
      modePrefix,
      stageVoiceLang,
      subject,
    ]
  );

  const speakCustomClip = useCallback(
    (params: { id: string; text: string; onFinished?: () => void }) => {
      if (!params.text.trim()) return;
      clearAdvanceTimer();
      lastCustomClipRef.current = { id: params.id, text: params.text };
      setIsPlaying(true);
      void speakClassroomNarration({
        id: params.id,
        text: params.text,
        language: stageVoiceLang,
        trackMode: modePrefix,
        subject,
        teacherName: 'Amar Sapon Voice Narrator',
        voiceGender,
        playbackRate: playbackRateRef.current,
        forceRestart: true,
        allowCaptionSyncFallback: true,
        instantFallbackOnColdCache: false,
        onStatus: (snap) => {
          setAudioStatus(snap);
          if (typeof snap.isMuted === 'boolean') {
            setIsAudioMuted(snap.isMuted);
          }
          if (snap.state === 'error' || snap.state === 'paused') {
            setIsPlaying(false);
          }
        },
        onFinished: () => {
          setIsPlaying(false);
          params.onFinished?.();
        },
      });
    },
    [voiceGender, clearAdvanceTimer, modePrefix, stageVoiceLang, subject]
  );

  // Handle cross-section video jumps cleanly
  useEffect(() => {
    if (!jumpRequest || jumpRequest.nonce === lastHandledJumpNonceRef.current) {
      return;
    }
    lastHandledJumpNonceRef.current = jumpRequest.nonce;

    const targetFilter: ControllerSectionFilter = jumpRequest.sceneGroup || 'all';
    const nextVisible =
      targetFilter === 'all'
        ? allSlides
        : allSlides.filter((s) => s.sceneGroup === targetFilter);

    let targetIdx = 0;
    if (jumpRequest.slideId || jumpRequest.sourceItemId) {
      const foundIdx = nextVisible.findIndex(
        (s) =>
          (jumpRequest.slideId && s.id === jumpRequest.slideId) ||
          (jumpRequest.sourceItemId && s.sourceItemId === jumpRequest.sourceItemId)
      );
      if (foundIdx >= 0) {
        targetIdx = foundIdx;
      } else if (targetFilter !== 'all') {
        const globalIdx = allSlides.findIndex(
          (s) =>
            (jumpRequest.slideId && s.id === jumpRequest.slideId) ||
            (jumpRequest.sourceItemId && s.sourceItemId === jumpRequest.sourceItemId)
        );
        if (globalIdx >= 0) {
          setSectionFilter('all');
          setSlideIndex(globalIdx);
          if (jumpRequest.autoPlay !== false) {
            primeClassroomAudio();
            speakSlideAt(globalIdx, autoAdvanceRef.current, true, allSlides);
          } else {
            stopPlayback();
          }
          return;
        }
      }
    }

    setSectionFilter(targetFilter);
    setSlideIndex(targetIdx);
    if (jumpRequest.autoPlay !== false) {
      primeClassroomAudio();
      speakSlideAt(targetIdx, autoAdvanceRef.current, true, nextVisible);
    } else {
      stopPlayback();
    }
  }, [jumpRequest, allSlides, speakSlideAt, stopPlayback]);

  const handlePlayPause = useCallback(() => {
    if (!currentSlide) return;
    const currentAudioId = buildSlideClipId(currentSlide.id);
    if (isPlaying) {
      clearAdvanceTimer();
      pauseClassroomVoice();
      setIsPlaying(false);
      return;
    }
    primeClassroomAudio();
    if (
      (audioStatus.id === currentAudioId ||
        (lastCustomClipRef.current && audioStatus.id === lastCustomClipRef.current.id)) &&
      audioStatus.state === 'paused'
    ) {
      setIsPlaying(true);
      void resumeClassroomVoice();
      return;
    }
    speakSlideAt(safeIndex, autoAdvanceRef.current, true);
  }, [
    audioStatus.id,
    audioStatus.state,
    buildSlideClipId,
    clearAdvanceTimer,
    currentSlide,
    isPlaying,
    safeIndex,
    speakSlideAt,
  ]);

  const handlePauseIfPlaying = useCallback(() => {
    if (!isPlaying) return;
    clearAdvanceTimer();
    pauseClassroomVoice();
    setIsPlaying(false);
  }, [clearAdvanceTimer, isPlaying]);

  const jumpOrResumeSlideChunk = useCallback(
    (targetChunkIndex: number) => {
      if (!currentSlide) return;
      const currentAudioId = buildSlideClipId(currentSlide.id);
      const boundedChunk = Math.max(0, Math.floor(targetChunkIndex));
      primeClassroomAudio();
      if (
        audioStatus.id === currentAudioId &&
        audioStatus.state === 'paused' &&
        audioStatus.activeChunkIndex === boundedChunk
      ) {
        setIsPlaying(true);
        void resumeClassroomVoice();
        return;
      }
      if (audioStatus.id === currentAudioId && audioStatus.state === 'playing') {
        jumpClassroomSentence(boundedChunk);
        return;
      }
      speakSlideAt(safeIndex, autoAdvanceRef.current, true, undefined, boundedChunk);
    },
    [audioStatus.activeChunkIndex, audioStatus.id, audioStatus.state, buildSlideClipId, currentSlide, safeIndex, speakSlideAt]
  );

  const handleReplaySlide = useCallback(() => {
    primeClassroomAudio();
    speakSlideAt(safeIndex, autoAdvanceRef.current, true);
  }, [safeIndex, speakSlideAt]);

  const handleGoToSlide = useCallback(
    (nextIdx: number) => {
      const bounded = Math.max(0, Math.min(nextIdx, visibleSlidesRef.current.length - 1));
      setSlideIndex(bounded);
      if (isPlaying) {
        primeClassroomAudio();
        speakSlideAt(bounded, autoAdvanceRef.current, true);
      } else {
        stopPlayback();
      }
    },
    [isPlaying, speakSlideAt, stopPlayback]
  );

  const handleSelectSectionFilter = useCallback(
    (nextFilter: ControllerSectionFilter) => {
      stopPlayback();
      setSectionFilter(nextFilter);
      setSlideIndex(0);
    },
    [stopPlayback]
  );

  const handleSpeedChange = useCallback((nextRate: number) => {
    setPlaybackRate(nextRate);
    setClassroomPlaybackRate(nextRate);
  }, []);

  const toggleMuteAudio = useCallback(() => {
    const nextMuted = !getClassroomAudioMuted();
    setClassroomAudioMuted(nextMuted);
    setIsAudioMuted(nextMuted);
  }, []);

  const handleDownloadWav = useCallback(() => {
    setDownloadingWav(true);
    void downloadClassroomAudioWav().finally(() => setDownloadingWav(false));
  }, []);

  const retryActivePlayback = useCallback(() => {
    primeClassroomAudio();
    if (audioStatus.state === 'error' && audioStatus.canRetry) {
      setIsPlaying(true);
      void retryClassroomAudio();
      return;
    }
    if (lastCustomClipRef.current && audioStatus.id === lastCustomClipRef.current.id) {
      speakCustomClip(lastCustomClipRef.current);
      return;
    }
    handleReplaySlide();
  }, [audioStatus.canRetry, audioStatus.id, audioStatus.state, handleReplaySlide, speakCustomClip]);

  const continueAfterError = useCallback(() => {
    primeClassroomAudio();
    setIsPlaying(true);
    void continueClassroomAudio();
  }, []);

  // Single Source of Truth: Voice narration ONLY advances when unmuted audible speech playback is active
  const isVoiceLoading = audioStatus.state === 'loading';
  const isVoicePaused = audioStatus.state === 'paused';
  const isAudioActive = audioStatus.state === 'playing' || audioStatus.state === 'loading';
  const isVoiceSpeaking = Boolean(
    !isAudioMuted &&
      audioStatus.state === 'playing' &&
      audioStatus.isSpeaking &&
      (audioStatus.engine === 'gemini-tts' || audioStatus.engine === 'speech-synthesis')
  );
  const speechEnergy = isVoiceSpeaking ? audioStatus.speechEnergy ?? 0.45 : 0;
  const boundaryCharIndex = isVoiceSpeaking ? audioStatus.boundaryCharIndex : undefined;
  const boundaryLength = isVoiceSpeaking ? audioStatus.boundaryLength : undefined;
  const boundaryTick = isVoiceSpeaking ? audioStatus.boundaryTick ?? 0 : 0;

  const voicePose: VoicePlaybackPose = isVoiceSpeaking
    ? 'speaking'
    : isListeningHint
      ? 'listening'
      : isVoicePaused
        ? 'paused'
        : 'idle';

  const currentSlideClipId = currentSlide ? buildSlideClipId(currentSlide.id) : '';
  const hasMatchingActiveChunks = Boolean(
    audioStatus.chunks &&
      audioStatus.chunks.length > 0 &&
      audioStatus.id &&
      (audioStatus.id === currentSlideClipId ||
        (lastCustomClipRef.current && audioStatus.id === lastCustomClipRef.current.id))
  );

  const captionChunks = useMemo(() => {
    if (hasMatchingActiveChunks && audioStatus.chunks) {
      return audioStatus.chunks;
    }
    const raw = customCaptionText || currentSlide?.spokenNarration || '';
    const norm = normalizeClassroomSpeechText(raw, stageVoiceLang);
    const split = splitClassroomSpeechChunks(norm, getSpeechChunkLimit(stageVoiceLang), stageVoiceLang);
    return split.length > 0 ? split : raw ? [raw] : [];
  }, [
    hasMatchingActiveChunks,
    audioStatus.chunks,
    customCaptionText,
    currentSlide?.spokenNarration,
    stageVoiceLang,
  ]);

  const activeCaptionChunkIndex =
    hasMatchingActiveChunks && typeof audioStatus.activeChunkIndex === 'number'
      ? audioStatus.activeChunkIndex
      : -1;

  return {
    sectionFilter,
    slideIndex,
    safeIndex,
    visibleSlides,
    currentSlide,
    isPlaying,
    isAudioActive,
    isVoiceLoading,
    isVoicePaused,
    isVoiceSpeaking,
    speechEnergy,
    boundaryCharIndex,
    boundaryLength,
    boundaryTick,
    voicePose,
    autoAdvanceEnabled,
    setAutoAdvanceEnabled,
    isAudioMuted,
    playbackRate,
    revealAllNotes,
    setRevealAllNotes,
    audioStatus,
    voiceInfo,
    downloadingWav,
    captionChunks,
    activeCaptionChunkIndex,
    hasMatchingActiveChunks,
    stopPlayback,
    speakSlideAt,
    speakCustomClip,
    handlePlayPause,
    handlePauseIfPlaying,
    jumpOrResumeSlideChunk,
    handleReplaySlide,
    handleGoToSlide,
    handleSelectSectionFilter,
    handleSpeedChange,
    toggleMuteAudio,
    handleDownloadWav,
    retryActivePlayback,
    continueAfterError,
  };
}
