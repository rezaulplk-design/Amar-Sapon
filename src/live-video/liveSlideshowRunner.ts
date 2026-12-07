import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CachedPresentationScene, LanguageCode } from '../types/edu';
import type { LiveBoardFeedItem } from '../shared-classroom/WhiteboardPresentation';
import {
  AudioStatusSnapshot,
  BrowserVoiceInfo,
  VoicePlaybackPose,
  continueClassroomAudio,
  ControllerJumpRequest,
  ControllerSectionFilter,
  downloadClassroomAudioWav,
  getClassroomAudioMuted,
  getMediumVoiceTrackProfile,
  IDLE_AUDIO_STATUS,
  inspectClassroomVoice,
  jumpClassroomSentence,
  normalizeClassroomSpeechText,
  pauseClassroomVoice,
  preloadClassroomVoice,
  primeClassroomAudio,
  resumeClassroomVoice,
  retryClassroomAudio,
  setClassroomAudioMuted,
  setClassroomPlaybackRate,
  speakClassroomNarration,
  splitClassroomSpeechChunks,
  stopClassroomVoiceForMedium,
  stopClassroomVoiceForMode,
} from '../shared-classroom/voiceNarration';

export interface LiveMediumTrackState {
  sectionFilter: ControllerSectionFilter;
  slideIndex: number;
  revealAllNotes: boolean;
  playbackRate: number;
  autoAdvanceEnabled: boolean;
  liveFeed: LiveBoardFeedItem[];
  liveReplyCaption: string | null;
}

function createInitialLiveMediumMap(): Record<LanguageCode, LiveMediumTrackState> {
  const empty = (): LiveMediumTrackState => ({
    sectionFilter: 'all',
    slideIndex: 0,
    revealAllNotes: false,
    playbackRate: 1,
    autoAdvanceEnabled: true,
    liveFeed: [],
    liveReplyCaption: null,
  });
  return {
    as: empty(),
    hi: empty(),
    bn: empty(),
    en: empty(),
  };
}

export interface UseLiveSlideshowRunnerParams {
  chapterId: string;
  subject: string;
  stageVoiceLang: LanguageCode;
  voiceGender?: 'male' | 'female';
  allSlides: CachedPresentationScene[];
  jumpRequest?: ControllerJumpRequest | null;
  isListeningHint?: boolean;
  onChapterOrLanguageReset?: () => void;
}

export function useLiveSlideshowRunner({
  chapterId,
  subject,
  stageVoiceLang,
  voiceGender = 'female',
  allSlides,
  jumpRequest,
  isListeningHint = false,
  onChapterOrLanguageReset,
}: UseLiveSlideshowRunnerParams) {
  const [mediumStates, setMediumStates] = useState<Record<LanguageCode, LiveMediumTrackState>>(
    createInitialLiveMediumMap
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => getClassroomAudioMuted());
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>(IDLE_AUDIO_STATUS);
  const [voiceInfo, setVoiceInfo] = useState<BrowserVoiceInfo | null>(null);
  const [downloadingWav, setDownloadingWav] = useState<boolean>(false);

  const activeTrack = mediumStates[stageVoiceLang] || mediumStates.as;
  const {
    sectionFilter,
    slideIndex,
    revealAllNotes,
    playbackRate,
    autoAdvanceEnabled,
    liveFeed,
    liveReplyCaption,
  } = activeTrack;

  const runnerEpochRef = useRef<number>(0);
  const advanceTimerRef = useRef<number | null>(null);
  const lastHandledJumpNonceRef = useRef<number>(0);
  const prevChapterIdRef = useRef<string>(chapterId);
  const prevLangRef = useRef<LanguageCode>(stageVoiceLang);
  const lastLiveClipRef = useRef<{ id: string; text: string; language: LanguageCode } | null>(null);

  const stageLangRef = useRef<LanguageCode>(stageVoiceLang);
  stageLangRef.current = stageVoiceLang;

  const autoAdvanceRef = useRef<boolean>(autoAdvanceEnabled);
  autoAdvanceRef.current = autoAdvanceEnabled;

  const playbackRateRef = useRef<number>(playbackRate);
  playbackRateRef.current = playbackRate;

  const onResetRef = useRef(onChapterOrLanguageReset);
  onResetRef.current = onChapterOrLanguageReset;

  const updateCurrentMediumState = useCallback(
    (
      updater: (prev: LiveMediumTrackState) => LiveMediumTrackState,
      targetLang: LanguageCode = stageLangRef.current
    ) => {
      setMediumStates((prevMap) => ({
        ...prevMap,
        [targetLang]: updater(prevMap[targetLang]),
      }));
    },
    []
  );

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
    runnerEpochRef.current += 1;
    clearAdvanceTimer();
    stopClassroomVoiceForMode('live');
    setIsPlaying(false);
    setAudioStatus({ ...IDLE_AUDIO_STATUS, trackMode: 'live', isMuted: getClassroomAudioMuted() });
  }, [clearAdvanceTimer]);

  useEffect(() => {
    return () => {
      runnerEpochRef.current += 1;
      clearAdvanceTimer();
      stopClassroomVoiceForMode('live');
    };
  }, [clearAdvanceTimer]);

  useEffect(() => {
    const chapterChanged = prevChapterIdRef.current !== chapterId;
    const prevLang = prevLangRef.current;
    prevChapterIdRef.current = chapterId;
    prevLangRef.current = stageVoiceLang;

    if (chapterChanged) {
      setMediumStates(createInitialLiveMediumMap());
    } else if (prevLang !== stageVoiceLang) {
      stopClassroomVoiceForMedium(prevLang);
    }

    lastLiveClipRef.current = null;
    onResetRef.current?.();
    stopPlayback();

    let cancelled = false;
    const refreshVoice = () => {
      void inspectClassroomVoice(stageVoiceLang).then((info) => {
        if (!cancelled && stageLangRef.current === stageVoiceLang) {
          setVoiceInfo(info);
        }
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

  // Preload active live slide narration strictly for the selected medium
  useEffect(() => {
    if (!currentSlide?.spokenNarration || isPlaying) return;
    const scheduledLang = stageVoiceLang;
    const timerId = window.setTimeout(() => {
      if (stageLangRef.current !== scheduledLang) return;
      void preloadClassroomVoice({
        text: currentSlide.spokenNarration,
        language: scheduledLang,
        trackMode: 'live',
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
    stageVoiceLang,
    subject,
    voiceGender,
  ]);

  const buildSlideClipId = useCallback(
    (slideId: string) => `live-slide-${slideId}-${stageVoiceLang}-${voiceGender}`,
    [stageVoiceLang, voiceGender]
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
      lastLiveClipRef.current = null;
      const myEpoch = ++runnerEpochRef.current;
      const myLang = stageVoiceLang;
      const slideClipId = buildSlideClipId(slide.id);

      setIsPlaying(true);
      void speakClassroomNarration({
        id: slideClipId,
        text: slide.spokenNarration,
        language: myLang,
        trackMode: 'live',
        subject,
        teacherName: 'Amar Sapon Voice Narrator',
        voiceGender,
        playbackRate: playbackRateRef.current,
        forceRestart,
        allowCaptionSyncFallback: true,
        instantFallbackOnColdCache: false,
        startAtChunk,
        onStatus: (snap) => {
          if (runnerEpochRef.current !== myEpoch || stageLangRef.current !== myLang) return;
          if (snap.language && snap.language !== myLang) return;
          setAudioStatus(snap);
          if (typeof snap.isMuted === 'boolean') {
            setIsAudioMuted(snap.isMuted);
          }
          if (snap.state === 'error' || snap.state === 'paused') {
            setIsPlaying(false);
          }
        },
        onFinished: () => {
          if (runnerEpochRef.current !== myEpoch || stageLangRef.current !== myLang) return;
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
            if (runnerEpochRef.current !== myEpoch || stageLangRef.current !== myLang) return;
            updateCurrentMediumState((prev) => ({ ...prev, slideIndex: nextIdx }), myLang);
            speakSlideAt(nextIdx, autoAdvanceRef.current, true, targetSlides);
          }, 550);
        },
      });
    },
    [
      voiceGender,
      buildSlideClipId,
      clearAdvanceTimer,
      stageVoiceLang,
      subject,
      updateCurrentMediumState,
    ]
  );

  const speakLiveDoubtReply = useCallback(
    (params: { id: string; text: string; onFinished?: () => void }) => {
      if (!params.text.trim()) return;
      clearAdvanceTimer();
      const myEpoch = ++runnerEpochRef.current;
      const myLang = stageVoiceLang;
      lastLiveClipRef.current = { id: params.id, text: params.text, language: myLang };
      setIsPlaying(true);
      void speakClassroomNarration({
        id: params.id,
        text: params.text,
        language: myLang,
        trackMode: 'live',
        subject,
        teacherName: 'Amar Sapon Voice Narrator',
        voiceGender,
        playbackRate: playbackRateRef.current,
        forceRestart: true,
        allowCaptionSyncFallback: true,
        instantFallbackOnColdCache: false,
        onStatus: (snap) => {
          if (runnerEpochRef.current !== myEpoch || stageLangRef.current !== myLang) return;
          if (snap.language && snap.language !== myLang) return;
          setAudioStatus(snap);
          if (typeof snap.isMuted === 'boolean') {
            setIsAudioMuted(snap.isMuted);
          }
          if (snap.state === 'error' || snap.state === 'paused') {
            setIsPlaying(false);
          }
        },
        onFinished: () => {
          if (runnerEpochRef.current !== myEpoch || stageLangRef.current !== myLang) return;
          setIsPlaying(false);
          params.onFinished?.();
        },
      });
    },
    [voiceGender, clearAdvanceTimer, stageVoiceLang, subject]
  );

  // Handle cross-section jump requests within Live Class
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
          updateCurrentMediumState((prev) => ({
            ...prev,
            sectionFilter: 'all',
            slideIndex: globalIdx,
            liveReplyCaption: null,
          }));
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

    updateCurrentMediumState((prev) => ({
      ...prev,
      sectionFilter: targetFilter,
      slideIndex: targetIdx,
      liveReplyCaption: null,
    }));
    if (jumpRequest.autoPlay !== false) {
      primeClassroomAudio();
      speakSlideAt(targetIdx, autoAdvanceRef.current, true, nextVisible);
    } else {
      stopPlayback();
    }
  }, [jumpRequest, allSlides, speakSlideAt, stopPlayback, updateCurrentMediumState]);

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
        (lastLiveClipRef.current && audioStatus.id === lastLiveClipRef.current.id)) &&
      audioStatus.language === stageVoiceLang &&
      audioStatus.state === 'paused'
    ) {
      setIsPlaying(true);
      void resumeClassroomVoice();
      return;
    }
    speakSlideAt(safeIndex, autoAdvanceRef.current, true);
  }, [
    audioStatus.id,
    audioStatus.language,
    audioStatus.state,
    buildSlideClipId,
    clearAdvanceTimer,
    currentSlide,
    isPlaying,
    safeIndex,
    speakSlideAt,
    stageVoiceLang,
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
        audioStatus.language === stageVoiceLang &&
        audioStatus.state === 'paused' &&
        audioStatus.activeChunkIndex === boundedChunk
      ) {
        setIsPlaying(true);
        void resumeClassroomVoice();
        return;
      }
      if (
        audioStatus.id === currentAudioId &&
        audioStatus.language === stageVoiceLang &&
        audioStatus.state === 'playing'
      ) {
        jumpClassroomSentence(boundedChunk);
        return;
      }
      speakSlideAt(safeIndex, autoAdvanceRef.current, true, undefined, boundedChunk);
    },
    [
      audioStatus.activeChunkIndex,
      audioStatus.id,
      audioStatus.language,
      audioStatus.state,
      buildSlideClipId,
      currentSlide,
      safeIndex,
      speakSlideAt,
      stageVoiceLang,
    ]
  );

  const handleReplaySlide = useCallback(() => {
    primeClassroomAudio();
    speakSlideAt(safeIndex, autoAdvanceRef.current, true);
  }, [safeIndex, speakSlideAt]);

  const handleGoToSlide = useCallback(
    (nextIdx: number) => {
      const bounded = Math.max(0, Math.min(nextIdx, visibleSlidesRef.current.length - 1));
      updateCurrentMediumState((prev) => ({
        ...prev,
        slideIndex: bounded,
        liveReplyCaption: null,
      }));
      if (isPlaying) {
        primeClassroomAudio();
        speakSlideAt(bounded, autoAdvanceRef.current, true);
      } else {
        stopPlayback();
      }
    },
    [isPlaying, speakSlideAt, stopPlayback, updateCurrentMediumState]
  );

  const handleSelectSectionFilter = useCallback(
    (nextFilter: ControllerSectionFilter) => {
      stopPlayback();
      updateCurrentMediumState((prev) => ({
        ...prev,
        sectionFilter: nextFilter,
        slideIndex: 0,
        liveReplyCaption: null,
      }));
    },
    [stopPlayback, updateCurrentMediumState]
  );

  const handleSpeedChange = useCallback(
    (nextRate: number) => {
      updateCurrentMediumState((prev) => ({ ...prev, playbackRate: nextRate }));
      setClassroomPlaybackRate(nextRate);
    },
    [updateCurrentMediumState]
  );

  const setAutoAdvanceEnabled = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      updateCurrentMediumState((prev) => ({
        ...prev,
        autoAdvanceEnabled:
          typeof updater === 'function' ? updater(prev.autoAdvanceEnabled) : updater,
      }));
    },
    [updateCurrentMediumState]
  );

  const setRevealAllNotes = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      updateCurrentMediumState((prev) => ({
        ...prev,
        revealAllNotes: typeof updater === 'function' ? updater(prev.revealAllNotes) : updater,
      }));
    },
    [updateCurrentMediumState]
  );

  const setLiveReplyCaption = useCallback(
    (caption: string | null) => {
      updateCurrentMediumState((prev) => ({ ...prev, liveReplyCaption: caption }));
    },
    [updateCurrentMediumState]
  );

  const appendLiveFeedItem = useCallback(
    (item: LiveBoardFeedItem) => {
      updateCurrentMediumState((prev) => ({
        ...prev,
        liveFeed: [item, ...prev.liveFeed],
      }));
    },
    [updateCurrentMediumState]
  );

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
    if (
      lastLiveClipRef.current &&
      audioStatus.id === lastLiveClipRef.current.id &&
      lastLiveClipRef.current.language === stageVoiceLang
    ) {
      speakLiveDoubtReply(lastLiveClipRef.current);
      return;
    }
    handleReplaySlide();
  }, [
    audioStatus.canRetry,
    audioStatus.id,
    audioStatus.state,
    handleReplaySlide,
    speakLiveDoubtReply,
    stageVoiceLang,
  ]);

  const continueAfterError = useCallback(() => {
    primeClassroomAudio();
    setIsPlaying(true);
    void continueClassroomAudio();
  }, []);

  const isVoiceLoading = audioStatus.state === 'loading';
  const isVoicePaused = audioStatus.state === 'paused';
  const isAudioActive = audioStatus.state === 'playing' || audioStatus.state === 'loading';
  const isVoiceSpeaking = Boolean(
    !isAudioMuted &&
      audioStatus.state === 'playing' &&
      audioStatus.isSpeaking &&
      audioStatus.language === stageVoiceLang &&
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
      audioStatus.language === stageVoiceLang &&
      (audioStatus.id === currentSlideClipId ||
        (lastLiveClipRef.current && audioStatus.id === lastLiveClipRef.current.id))
  );

  const mediumTrackProfile = getMediumVoiceTrackProfile(stageVoiceLang);
  const captionChunks = useMemo(() => {
    if (hasMatchingActiveChunks && audioStatus.chunks) {
      return audioStatus.chunks;
    }
    const raw = liveReplyCaption || currentSlide?.spokenNarration || '';
    const norm = normalizeClassroomSpeechText(raw, stageVoiceLang);
    const split = splitClassroomSpeechChunks(norm, mediumTrackProfile.chunkLimit, stageVoiceLang);
    return split.length > 0 ? split : raw ? [raw] : [];
  }, [
    hasMatchingActiveChunks,
    audioStatus.chunks,
    liveReplyCaption,
    currentSlide?.spokenNarration,
    stageVoiceLang,
    mediumTrackProfile.chunkLimit,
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
    liveFeed,
    liveReplyCaption,
    setLiveReplyCaption,
    appendLiveFeedItem,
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
    mediumTrackProfile,
    stopPlayback,
    speakSlideAt,
    speakLiveDoubtReply,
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
