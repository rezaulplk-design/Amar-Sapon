import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CachedPresentationScene, LanguageCode } from '../types/edu';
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

export type RecordedSubClass = 'course' | 'qa';

export interface RecordedMediumTrackState {
  sectionFilter: ControllerSectionFilter;
  slideIndex: number;
  revealAllNotes: boolean;
  playbackRate: number;
  autoAdvanceEnabled: boolean;
}

type RecordedTrackKey = `${RecordedSubClass}:${LanguageCode}`;

function createInitialRecordedMediumMap(): Record<RecordedTrackKey, RecordedMediumTrackState> {
  const defaultState = (): RecordedMediumTrackState => ({
    sectionFilter: 'all',
    slideIndex: 0,
    revealAllNotes: false,
    playbackRate: 1,
    autoAdvanceEnabled: true,
  });
  return {
    'course:as': defaultState(),
    'course:hi': defaultState(),
    'course:bn': defaultState(),
    'course:en': defaultState(),
    'qa:as': defaultState(),
    'qa:hi': defaultState(),
    'qa:bn': defaultState(),
    'qa:en': defaultState(),
  };
}

export interface UseRecordedSlideshowRunnerParams {
  chapterId: string;
  subject: string;
  stageVoiceLang: LanguageCode;
  subClass?: RecordedSubClass;
  expectedJumpSubClass?: RecordedSubClass;
  voiceGender?: 'male' | 'female';
  allSlides: CachedPresentationScene[];
  jumpRequest?: ControllerJumpRequest | null;
  onChapterOrLanguageReset?: () => void;
}

export function useRecordedSlideshowRunner({
  chapterId,
  subject,
  stageVoiceLang,
  subClass = 'course',
  expectedJumpSubClass,
  voiceGender = 'female',
  allSlides,
  jumpRequest,
  onChapterOrLanguageReset,
}: UseRecordedSlideshowRunnerParams) {
  const [mediumStates, setMediumStates] = useState<
    Record<RecordedTrackKey, RecordedMediumTrackState>
  >(createInitialRecordedMediumMap);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => getClassroomAudioMuted());
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>(IDLE_AUDIO_STATUS);
  const [voiceInfo, setVoiceInfo] = useState<BrowserVoiceInfo | null>(null);
  const [downloadingWav, setDownloadingWav] = useState<boolean>(false);

  const activeTrackKey: RecordedTrackKey = `${subClass}:${stageVoiceLang}`;
  const activeTrack = mediumStates[activeTrackKey] || mediumStates['course:as'];
  const { sectionFilter, slideIndex, revealAllNotes, playbackRate, autoAdvanceEnabled } = activeTrack;

  const runnerEpochRef = useRef<number>(0);
  const advanceTimerRef = useRef<number | null>(null);
  const lastHandledJumpNonceRef = useRef<number>(0);
  const prevChapterIdRef = useRef<string>(chapterId);
  const prevLangRef = useRef<LanguageCode>(stageVoiceLang);
  const prevSubClassRef = useRef<RecordedSubClass>(subClass);

  const stageLangRef = useRef<LanguageCode>(stageVoiceLang);
  stageLangRef.current = stageVoiceLang;

  const subClassRef = useRef<RecordedSubClass>(subClass);
  subClassRef.current = subClass;

  const autoAdvanceRef = useRef<boolean>(autoAdvanceEnabled);
  autoAdvanceRef.current = autoAdvanceEnabled;

  const playbackRateRef = useRef<number>(playbackRate);
  playbackRateRef.current = playbackRate;

  const onResetRef = useRef(onChapterOrLanguageReset);
  onResetRef.current = onChapterOrLanguageReset;

  const updateCurrentMediumState = useCallback(
    (
      updater: (prev: RecordedMediumTrackState) => RecordedMediumTrackState,
      targetLang: LanguageCode = stageLangRef.current,
      targetSubClass: RecordedSubClass = subClassRef.current
    ) => {
      const key: RecordedTrackKey = `${targetSubClass}:${targetLang}`;
      setMediumStates((prevMap) => ({
        ...prevMap,
        [key]: updater(prevMap[key]),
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
    stopClassroomVoiceForMode('recorded');
    setIsPlaying(false);
    setAudioStatus({ ...IDLE_AUDIO_STATUS, trackMode: 'recorded', isMuted: getClassroomAudioMuted() });
  }, [clearAdvanceTimer]);

  useEffect(() => {
    return () => {
      runnerEpochRef.current += 1;
      clearAdvanceTimer();
      stopClassroomVoiceForMode('recorded');
    };
  }, [clearAdvanceTimer]);

  // Reset cleanly on chapter switch (reset all tracks), medium switch, or Course/Q&A sub-class switch
  useEffect(() => {
    const chapterChanged = prevChapterIdRef.current !== chapterId;
    const prevLang = prevLangRef.current;
    const prevSubClass = prevSubClassRef.current;
    prevChapterIdRef.current = chapterId;
    prevLangRef.current = stageVoiceLang;
    prevSubClassRef.current = subClass;

    if (chapterChanged) {
      setMediumStates(createInitialRecordedMediumMap());
      onResetRef.current?.();
    } else if (prevLang !== stageVoiceLang) {
      stopClassroomVoiceForMedium(prevLang);
      onResetRef.current?.();
    } else if (prevSubClass !== subClass) {
      stopClassroomVoiceForMode('recorded');
    }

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
  }, [chapterId, stageVoiceLang, subClass, stopPlayback]);

  // Preload current recorded slide audio strictly for the active medium
  useEffect(() => {
    if (!currentSlide?.spokenNarration || isPlaying) return;
    const scheduledLang = stageVoiceLang;
    const timerId = window.setTimeout(() => {
      if (stageLangRef.current !== scheduledLang) return;
      void preloadClassroomVoice({
        text: currentSlide.spokenNarration,
        language: scheduledLang,
        trackMode: 'recorded',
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
    (slideId: string) => `recorded-${subClass}-slide-${slideId}-${stageVoiceLang}-${voiceGender}`,
    [subClass, stageVoiceLang, voiceGender]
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
      const myEpoch = ++runnerEpochRef.current;
      const myLang = stageVoiceLang;
      const mySubClass = subClass;
      const slideClipId = buildSlideClipId(slide.id);

      setIsPlaying(true);
      void speakClassroomNarration({
        id: slideClipId,
        text: slide.spokenNarration,
        language: myLang,
        trackMode: 'recorded',
        subject,
        teacherName: 'Amar Sapon Voice Narrator',
        voiceGender,
        playbackRate: playbackRateRef.current,
        forceRestart,
        allowCaptionSyncFallback: true,
        instantFallbackOnColdCache: false,
        startAtChunk,
        onStatus: (snap) => {
          if (
            runnerEpochRef.current !== myEpoch ||
            stageLangRef.current !== myLang ||
            subClassRef.current !== mySubClass
          ) {
            return;
          }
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
          if (
            runnerEpochRef.current !== myEpoch ||
            stageLangRef.current !== myLang ||
            subClassRef.current !== mySubClass
          ) {
            return;
          }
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
            if (
              runnerEpochRef.current !== myEpoch ||
              stageLangRef.current !== myLang ||
              subClassRef.current !== mySubClass
            ) {
              return;
            }
            updateCurrentMediumState(
              (prev) => ({ ...prev, slideIndex: nextIdx }),
              myLang,
              mySubClass
            );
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
      subClass,
      subject,
      updateCurrentMediumState,
    ]
  );

  // Handle cross-section jump requests within Recorded Video Class (waits if subClass is switching)
  useEffect(() => {
    if (!jumpRequest || jumpRequest.nonce === lastHandledJumpNonceRef.current) {
      return;
    }
    if (expectedJumpSubClass && expectedJumpSubClass !== subClass) {
      return;
    }
    lastHandledJumpNonceRef.current = jumpRequest.nonce;

    const rawFilter = jumpRequest.sceneGroup || 'all';
    const isValidFilterForSubClass =
      rawFilter === 'all' ||
      (subClass === 'course' && (rawFilter === 'checklist' || rawFilter === 'explanation')) ||
      (subClass === 'qa' &&
        (rawFilter === 'practice_qa' ||
          rawFilter === 'marks_qa' ||
          rawFilter === 'practice_demo'));
    const targetFilter: ControllerSectionFilter = isValidFilterForSubClass ? rawFilter : 'all';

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
    }));
    if (jumpRequest.autoPlay !== false) {
      primeClassroomAudio();
      speakSlideAt(targetIdx, autoAdvanceRef.current, true, nextVisible);
    } else {
      stopPlayback();
    }
  }, [
    jumpRequest,
    expectedJumpSubClass,
    subClass,
    allSlides,
    speakSlideAt,
    stopPlayback,
    updateCurrentMediumState,
  ]);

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
      audioStatus.id === currentAudioId &&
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
      updateCurrentMediumState((prev) => ({ ...prev, slideIndex: bounded }));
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
    handleReplaySlide();
  }, [audioStatus.canRetry, audioStatus.state, handleReplaySlide]);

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
    : isVoicePaused
      ? 'paused'
      : 'idle';

  const currentSlideClipId = currentSlide ? buildSlideClipId(currentSlide.id) : '';
  const hasMatchingActiveChunks = Boolean(
    audioStatus.chunks &&
      audioStatus.chunks.length > 0 &&
      audioStatus.id &&
      audioStatus.language === stageVoiceLang &&
      audioStatus.id === currentSlideClipId
  );

  const mediumTrackProfile = getMediumVoiceTrackProfile(stageVoiceLang);
  const captionChunks = useMemo(() => {
    if (hasMatchingActiveChunks && audioStatus.chunks) {
      return audioStatus.chunks;
    }
    const raw = currentSlide?.spokenNarration || '';
    const norm = normalizeClassroomSpeechText(raw, stageVoiceLang);
    const split = splitClassroomSpeechChunks(norm, mediumTrackProfile.chunkLimit, stageVoiceLang);
    return split.length > 0 ? split : raw ? [raw] : [];
  }, [
    hasMatchingActiveChunks,
    audioStatus.chunks,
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
