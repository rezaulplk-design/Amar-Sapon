import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Globe,
  HelpCircle,
  Loader2,
  Maximize2,
  Mic,
  Pause,
  Play,
  Presentation,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  SkipBack,
  SkipForward,
  Square,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { UI_TRANSLATIONS } from '../data/translations';
import { AITeachingLesson, LanguageCode } from '../types/edu';
import {
  formatAudioClock,
  nextClassroomSentence,
  PLAYBACK_SPEEDS,
  previousClassroomSentence,
  primeClassroomAudio,
  seekClassroomProgress,
  STAGE_LANGUAGE_OPTIONS,
  stopClassroomVoiceForMedium,
} from '../shared-classroom/voiceNarration';
import {
  buildClassroomSlides,
  ClassroomCacheMeta,
  ClassroomChapterMeta,
  ClassroomStoryboardNavigator,
  ClassroomTopicItem,
  SCENE_FLOW_COPY,
  STAGE_COPY,
  useCachedClassroomScenes,
  VideoPresentationJumpRequest,
  WhiteboardPresentation,
} from '../shared-classroom/WhiteboardPresentation';
import {
  compressDoubtPhotoToDataUrl,
  resolveLiveClassroomDoubt,
} from './liveSessionEngine';
import {
  MediumVideoFrame,
  normalizeVideoMedium,
  SupportedVideoMedium,
} from '../shared-classroom/MediumVideoFrame';
import { PopUpVideoModal } from '../shared-classroom/PopUpVideoModal';
import { useLiveSlideshowRunner } from './liveSlideshowRunner';

export interface LiveVideoSectionProps {
  lesson: AITeachingLesson;
  chapterMeta?: ClassroomChapterMeta;
  topicChecklist?: ClassroomTopicItem[];
  completedTopicIds?: string[];
  onToggleTopic?: (topicId: string) => void;
  cacheMeta?: ClassroomCacheMeta;
  jumpRequest?: VideoPresentationJumpRequest | null;
  language: LanguageCode;
  onLanguageChange?: (lang: LanguageCode) => void;
  onSwitchToRecorded?: () => void;
  showModeHeaderBadge?: boolean;
  authToken?: string | null;
  onAskLiveDoubt?: (
    question: string,
    slideContext: string,
    audioDataUrl?: string,
    imageDataUrl?: string
  ) => Promise<{ reply: string; transcribedVoice?: string } | null>;
}

export const LiveVideoSection: React.FC<LiveVideoSectionProps> = ({
  lesson,
  chapterMeta,
  topicChecklist,
  completedTopicIds = [],
  onToggleTopic,
  cacheMeta,
  jumpRequest,
  language,
  onLanguageChange,
  onSwitchToRecorded,
  showModeHeaderBadge = true,
  authToken,
  onAskLiveDoubt,
}) => {
  const [stageVoiceLang, setStageVoiceLang] = useState<SupportedVideoMedium>(() =>
    normalizeVideoMedium(language)
  );
  useEffect(() => {
    setStageVoiceLang(normalizeVideoMedium(language));
  }, [language]);

  const [popUpOpen, setPopUpOpen] = useState<boolean>(false);

  const ui = UI_TRANSLATIONS[stageVoiceLang] || UI_TRANSLATIONS.as;
  const labels = STAGE_COPY[stageVoiceLang] || STAGE_COPY.en;
  const flowLabels = SCENE_FLOW_COPY[stageVoiceLang] || SCENE_FLOW_COPY.en;

  // Live Interactive Doubt Input State (Photo + Voice + Text)
  const [doubtInputFocused, setDoubtInputFocused] = useState<boolean>(false);
  const [liveInput, setLiveInput] = useState<string>('');
  const [doubtImageDataUrl, setDoubtImageDataUrl] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [lastSubmittedDoubt, setLastSubmittedDoubt] = useState<{
    question: string;
    audioDataUrl?: string;
    imageDataUrl?: string;
  } | null>(null);
  const [recording, setRecording] = useState<boolean>(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const doubtInputRef = useRef<HTMLInputElement | null>(null);
  const doubtPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const stopLiveMicIfActive = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream?.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore mic cleanup error
      }
    }
    setRecording(false);
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
          mediaRecorderRef.current.stream?.getTracks().forEach((t) => t.stop());
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const builtSlides = useMemo(
    () => buildClassroomSlides(lesson, stageVoiceLang, chapterMeta, topicChecklist),
    [lesson, stageVoiceLang, chapterMeta, topicChecklist]
  );

  const { allSlides, scenesCachedReady } = useCachedClassroomScenes({
    lesson,
    language: stageVoiceLang,
    builtSlides,
    cacheMeta,
    modePrefix: 'live',
  });

  const isListeningHint =
    recording ||
    liveLoading ||
    doubtInputFocused ||
    liveInput.trim().length > 0 ||
    Boolean(doubtImageDataUrl);

  const {
    sectionFilter,
    safeIndex,
    visibleSlides,
    currentSlide,
    liveFeed,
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
  } = useLiveSlideshowRunner({
    chapterId: lesson.chapterId,
    subject: lesson.subject,
    stageVoiceLang,
    voiceGender: 'female',
    allSlides,
    jumpRequest,
    isListeningHint,
    onChapterOrLanguageReset: () => {
      stopLiveMicIfActive();
      setLiveError(null);
      setPopUpOpen(false);
    },
  });

  const handleFocusAskDoubt = () => {
    handlePauseIfPlaying();
    window.setTimeout(() => doubtInputRef.current?.focus({ preventScroll: true }), 40);
  };

  const handleDoubtPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10_000_000) {
      setLiveError('Please upload an image under 10 MB.');
      return;
    }
    try {
      const compressed = await compressDoubtPhotoToDataUrl(file);
      setDoubtImageDataUrl(compressed);
      setLiveError(null);
    } catch {
      setLiveError('Could not read the selected image.');
    }
  };

  const handleAskLive = async (
    questionText: string,
    audioDataUrl?: string,
    imageOverrideUrl?: string
  ) => {
    const activeImage = imageOverrideUrl ?? doubtImageDataUrl ?? undefined;
    if ((!questionText.trim() && !audioDataUrl && !activeImage) || liveLoading) {
      return;
    }
    stopPlayback();
    primeClassroomAudio();
    setLiveLoading(true);
    setLiveError(null);
    setLastSubmittedDoubt({
      question: questionText.trim(),
      audioDataUrl,
      imageDataUrl: activeImage,
    });
    try {
      const slideContext = currentSlide
        ? `${currentSlide.categoryLabel}: ${currentSlide.slideTitle} | ${currentSlide.slidePoints.slice(0, 3).join('; ')}`
        : lesson.chapterTitle;

      const res = onAskLiveDoubt
        ? await onAskLiveDoubt(questionText.trim(), slideContext, audioDataUrl, activeImage)
        : await resolveLiveClassroomDoubt({
            track: lesson.track,
            classLabel: lesson.classLabel,
            subjectName: lesson.subject,
            chapterId: cacheMeta?.chapterKey || lesson.chapterId,
            chapterTitle: lesson.chapterTitle,
            slideContext,
            language: stageVoiceLang,
            questionText: questionText.trim(),
            audioDataUrl,
            imageDataUrl: activeImage,
            authToken,
            teacherName: labels.teacherName,
          });

      if (!res) {
        setLiveError(labels.doubtUnavailableErr);
        return;
      }
      const asked =
        res.transcribedVoice ||
        questionText.trim() ||
        (activeImage ? 'Uploaded photo question' : 'Voice question');
      appendLiveFeedItem({
        id: `live-${Date.now()}`,
        question: asked,
        answer: res.reply,
        imageDataUrl: activeImage,
      });
      setLiveInput('');
      setDoubtImageDataUrl(null);
      setLiveReplyCaption(res.reply);

      speakLiveDoubtReply({
        id: `live-reply-${Date.now()}-${stageVoiceLang}`,
        text: res.reply,
      });
    } catch {
      setLiveError(labels.doubtNetworkErr);
    } finally {
      setLiveLoading(false);
    }
  };

  const toggleLiveMic = async () => {
    if (recording) {
      primeClassroomAudio();
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    stopPlayback();
    primeClassroomAudio();
    setLiveError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            void handleAskLive(liveInput.trim(), reader.result, doubtImageDataUrl || undefined);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setLiveError(labels.micUnavailableErr);
    }
  };

  const voiceStatusLabel =
    voicePose === 'speaking'
      ? labels.speakingState
      : voicePose === 'listening'
        ? labels.listeningState
        : voicePose === 'paused'
          ? labels.pausedState
          : isVoiceLoading
            ? labels.preparingVoice
            : labels.readyState;

  const checklistCount = allSlides.filter((s) => s.sceneGroup === 'checklist').length;
  const explanationCount = allSlides.filter((s) => s.sceneGroup === 'explanation').length;
  const practiceQACount = allSlides.filter((s) => s.sceneGroup === 'practice_qa').length;
  const marksQACount = allSlides.filter((s) => s.sceneGroup === 'marks_qa').length;
  const practiceDemoCount = allSlides.filter((s) => s.sceneGroup === 'practice_demo').length;
  const activeLangName =
    STAGE_LANGUAGE_OPTIONS.find((l) => l.code === stageVoiceLang)?.nativeName || 'অসমীয়া';

  const primaryButtonText = isVoiceLoading
    ? labels.preparingVoice
    : isPlaying
      ? labels.pauseClass
      : isVoicePaused
        ? labels.resumeClass
        : labels.startLiveClass;

  const handleMediumSwitch = (nextLang: SupportedVideoMedium) => {
    const normalized = normalizeVideoMedium(nextLang);
    if (normalized === stageVoiceLang) return;
    stopLiveMicIfActive();
    stopClassroomVoiceForMedium(stageVoiceLang);
    stopPlayback();
    setLiveReplyCaption(null);
    setStageVoiceLang(normalized);
    onLanguageChange?.(normalized);
  };

  return (
    <ErrorBoundary
      key={`err-live-${lesson.chapterId}-${stageVoiceLang}`}
      compact
      title="Live Class encountered an issue"
      subtitle="Switching or retrying will cleanly restart only Live Class without affecting Recorded Video Class."
      onReset={() => {
        stopLiveMicIfActive();
        stopPlayback();
      }}
    >
      <MediumVideoFrame
        medium={stageVoiceLang}
        mode="live"
        chapterId={lesson.chapterId}
        chapterTitle={lesson.chapterTitle}
        subjectName={lesson.subject}
        isSpeaking={isVoiceSpeaking}
        isMuted={isAudioMuted}
        onSelectMedium={handleMediumSwitch}
      >
      <div className="space-y-4 pb-16">
        {/* Top Live Classroom Controls */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {showModeHeaderBadge && (
              <div className="flex items-center gap-2">
                {onSwitchToRecorded && (
                  <button
                    type="button"
                    onClick={() => {
                      stopLiveMicIfActive();
                      stopPlayback();
                      onSwitchToRecorded();
                    }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-900 dark:text-blue-300"
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>{labels.recordedMode}</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white shadow-xs dark:bg-teal-600">
                <Radio className="h-3.5 w-3.5" />
                <span>{labels.liveMode}</span>
              </span>
            </div>
          )}

          {/* 4-Phase Presentation Scene Filter */}
          <div className="horizontal-scroll-strip flex max-w-full items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                ['all', `${labels.allSlides} (${allSlides.length})`],
                ['checklist', `${flowLabels.checklistPhaseTab} (${checklistCount})`],
                ['explanation', `${flowLabels.explanationPhaseTab} (${explanationCount})`],
                ['practice_qa', `${flowLabels.practiceQAPhaseTab} (${practiceQACount})`],
                ['marks_qa', `${flowLabels.marksQAPhaseTab} (${marksQACount})`],
                ['practice_demo', `${flowLabels.practiceDemoPhaseTab} (${practiceDemoCount})`],
              ] as const
            ).map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setLiveReplyCaption(null);
                  handleSelectSectionFilter(key);
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  sectionFilter === key
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          {/* Right Controls: Pop-Up Frame + Classroom Medium */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPopUpOpen(true)}
              title="Open distraction-free Live Pop-Up Video Frame"
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Pop-Up Video Frame</span>
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
              <Globe className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {ui.mediumLabel}:
              </span>
              <select
                aria-label="Select Live Video Class medium"
                value={stageVoiceLang}
                onChange={(e) => handleMediumSwitch(normalizeVideoMedium(e.target.value))}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100"
              >
                {STAGE_LANGUAGE_OPTIONS.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {lang.nativeName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

      </div>

      {/* Main Live Classroom Stage */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:sticky lg:top-32 lg:col-span-4 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {/* Live Voice-Narrated Video Slideshow Deck Header */}
            <div className="bg-gradient-to-br from-[#0B3B3A] via-[#0D9488] to-[#1E3A8A] p-4 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                  <Presentation className="h-3.5 w-3.5 text-amber-300" />
                  <span>{labels.liveMode}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    isVoiceSpeaking && !isAudioMuted
                      ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/40'
                      : isListeningHint
                        ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/40'
                        : isVoiceLoading
                          ? 'bg-amber-400/20 text-amber-100'
                          : 'bg-white/10 text-teal-100'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isVoiceSpeaking && !isAudioMuted
                        ? 'animate-pulse bg-emerald-300'
                        : isListeningHint || isVoiceLoading
                          ? 'animate-ping bg-amber-300'
                          : 'bg-teal-200'
                    }`}
                  />
                  <span>{voiceStatusLabel}</span>
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-white/15 bg-slate-950/35 p-3">
                <div className="flex items-center justify-between gap-2 text-[11px] text-teal-100">
                  <span className="truncate font-semibold text-amber-200">
                    {currentSlide?.categoryLabel || lesson.subject}
                  </span>
                  <span className="tabular-nums shrink-0 font-bold text-white">
                    {safeIndex + 1} / {visibleSlides.length}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-white">
                  {currentSlide?.slideTitle || lesson.chapterTitle}
                </p>

                {/* Synced Voice Narration Equalizer & Slide Metadata */}
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                  <div className="flex h-6 items-end gap-1" aria-hidden="true">
                    {[0.45, 0.85, 0.6, 1.0, 0.55].map((base, idx) => {
                      const activeAmp =
                        isVoiceSpeaking && !isAudioMuted
                          ? Math.min(1, Math.max(0.25, base * (0.45 + speechEnergy * 0.8)))
                          : 0.22;
                      return (
                        <span
                          key={idx}
                          className={`w-1 rounded-full transition-all duration-150 ${
                            isVoiceSpeaking && !isAudioMuted ? 'bg-emerald-300' : 'bg-white/40'
                          }`}
                          style={{ height: `${Math.round(activeAmp * 22)}px` }}
                        />
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-medium text-teal-100">
                    <span>{activeLangName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums font-semibold">{playbackRate}x</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLiveReplyCaption(null);
                    handlePlayPause();
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  {isVoiceLoading ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Play className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">{primaryButtonText}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLiveReplyCaption(null);
                    handleReplaySlide();
                  }}
                  title={labels.replaySlide}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{labels.replaySlide}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMuteAudio}
                  title={isAudioMuted ? 'Unmute Voice Narration' : 'Mute Voice Narration'}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                    isAudioMuted
                      ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {isAudioMuted ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isAudioMuted ? 'Muted' : 'Mute'}</span>
                </button>

                {(isPlaying || isVoicePaused || audioStatus.state !== 'idle') && (
                  <button
                    type="button"
                    onClick={() => {
                      setLiveReplyCaption(null);
                      stopPlayback();
                    }}
                    title={labels.stopAudio}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-900/60"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>{labels.stopAudio}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFocusAskDoubt}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{labels.askDoubtToggle}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 dark:border-slate-800 dark:bg-slate-950">
                    <span className="px-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Speed
                    </span>
                    {PLAYBACK_SPEEDS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => handleSpeedChange(spd)}
                        className={`tabular-nums whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                          playbackRate === spd
                            ? 'bg-[#0D9488] text-white dark:bg-teal-600'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAutoAdvanceEnabled((prev) => !prev)}
                    className={`whitespace-nowrap shrink-0 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                      autoAdvanceEnabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {autoAdvanceEnabled ? flowLabels.autoAdvanceOn : flowLabels.autoAdvanceOff}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeIndex <= 0}
                    onClick={() => {
                      setLiveReplyCaption(null);
                      handleGoToSlide(safeIndex - 1);
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>{labels.prevTopic}</span>
                  </button>

                  <span className="tabular-nums text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {safeIndex + 1}/{visibleSlides.length}
                  </span>

                  <button
                    type="button"
                    disabled={safeIndex >= visibleSlides.length - 1}
                    onClick={() => {
                      setLiveReplyCaption(null);
                      handleGoToSlide(safeIndex + 1);
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <span>{labels.nextTopic}</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {audioStatus.state !== 'idle' && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => previousClassroomSentence()}
                        disabled={(audioStatus.activeChunkIndex ?? 0) <= 0}
                        title="Previous Sentence"
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <SkipBack className="h-3 w-3" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => nextClassroomSentence()}
                        disabled={
                          (audioStatus.activeChunkIndex ?? 0) >=
                          Math.max(0, (audioStatus.totalChunks || 1) - 1)
                        }
                        title="Next Sentence"
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <span>Next</span>
                        <SkipForward className="h-3 w-3" />
                      </button>
                    </div>

                    <span className="tabular-nums text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {formatAudioClock(audioStatus.elapsedSec)} /{' '}
                      {formatAudioClock(audioStatus.totalDurationSec)}
                    </span>

                    <button
                      type="button"
                      disabled={downloadingWav}
                      onClick={handleDownloadWav}
                      title="Download classroom voice narration (.wav)"
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-teal-200 bg-teal-50/70 px-2 py-1 text-[11px] font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-40 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download WAV</span>
                    </button>
                  </div>

                  <div
                    role="slider"
                    tabIndex={0}
                    aria-label="Audio playback progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round((audioStatus.progressRatio || 0) * 100)}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
                      seekClassroomProgress(ratio);
                    }}
                    className="relative h-2 w-full cursor-pointer overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  >
                    <div
                      className="h-full rounded-full bg-[#0D9488] transition-all duration-150 dark:bg-teal-500"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.min(100, Math.round((audioStatus.progressRatio || 0) * 100))
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {audioStatus.state !== 'idle' ? (
                <div
                  role="status"
                  className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    audioStatus.state === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                      : audioStatus.engine === 'caption-sync' ||
                          audioStatus.nativeVoiceMissing ||
                          audioStatus.usedFallbackVoice
                        ? 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-indigo-200 bg-indigo-50/70 text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-1.5 font-medium leading-snug">
                    {isVoiceLoading ? (
                      <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-indigo-700 dark:text-indigo-300" />
                    ) : audioStatus.state === 'error' ? (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                    ) : (
                      <Volume2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-700 dark:text-indigo-300" />
                    )}
                    <span className="break-words">
                      {isAudioMuted ? `${audioStatus.message} (Muted)` : audioStatus.message}
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {(audioStatus.state === 'error' || audioStatus.canRetry) && (
                      <button
                        type="button"
                        onClick={retryActivePlayback}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>{labels.retryDoubtLabel}</span>
                      </button>
                    )}
                    {audioStatus.state === 'error' && audioStatus.canContinue && (
                      <button
                        type="button"
                        onClick={continueAfterError}
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <SkipForward className="h-3 w-3" />
                        <span>Continue</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setLiveReplyCaption(null);
                        stopPlayback();
                      }}
                      className="shrink-0 font-semibold underline"
                    >
                      {labels.stopAudio}
                    </button>
                  </div>
                </div>
              ) : (
                voiceInfo && (
                  <div
                    role="status"
                    className={`rounded-lg border px-3 py-2 text-[11px] leading-snug ${
                      voiceInfo.matchType === 'missing'
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
                        : voiceInfo.matchType === 'indic-fallback'
                          ? 'border-sky-200 bg-sky-50/70 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-200'
                          : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
                    }`}
                  >
                    <span className="font-semibold">
                      {labels.teacherName} · {activeLangName}
                    </span>
                    <span> · {voiceInfo.statusNote}</span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Dedicated Live Interactive Photo + Voice + Text Doubt Desk */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                {labels.liveDoubtDeskTitle} (Photo + Voice)
              </h4>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {activeLangName}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {labels.quickPrompts.map((quickPrompt) => (
                <button
                  key={quickPrompt}
                  type="button"
                  disabled={liveLoading}
                  onClick={() => void handleAskLive(quickPrompt)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {quickPrompt}
                </button>
              ))}
            </div>

            {doubtImageDataUrl && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2 dark:border-indigo-900 dark:bg-indigo-950/40">
                <div className="flex items-center gap-2">
                  <img
                    src={doubtImageDataUrl}
                    alt="Uploaded textbook doubt"
                    className="h-10 w-10 rounded-md object-cover"
                  />
                  <span className="text-[11px] font-semibold text-indigo-950 dark:text-indigo-200">
                    Question photo attached
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDoubtImageDataUrl(null)}
                  className="rounded-md p-1 text-indigo-800 hover:bg-indigo-100 dark:text-indigo-300"
                  aria-label="Remove attached photo"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAskLive(liveInput);
              }}
              className="mt-3 flex items-center gap-1.5"
            >
              <input
                ref={doubtPhotoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void handleDoubtPhotoChange(e)}
              />
              <input
                ref={doubtInputRef}
                type="text"
                value={liveInput}
                onFocus={() => setDoubtInputFocused(true)}
                onBlur={() => setDoubtInputFocused(false)}
                onChange={(e) => setLiveInput(e.target.value)}
                placeholder={labels.askLivePlaceholder}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0D9488] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => doubtPhotoInputRef.current?.click()}
                title="Upload or capture question photo"
                className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                  doubtImageDataUrl
                    ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] dark:border-blue-500 dark:bg-blue-950 dark:text-blue-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void toggleLiveMic()}
                title={recording ? labels.stopAudio : labels.askDoubtToggle}
                className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                  recording
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {recording ? (
                  <Square className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="submit"
                disabled={liveLoading || (!liveInput.trim() && !doubtImageDataUrl)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#0D9488] px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 dark:bg-teal-600"
              >
                {liveLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{labels.askLiveBtn}</span>
              </button>
            </form>

            {liveError && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <span>{liveError}</span>
                {lastSubmittedDoubt && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleAskLive(
                        lastSubmittedDoubt.question,
                        lastSubmittedDoubt.audioDataUrl,
                        lastSubmittedDoubt.imageDataUrl
                      )
                    }
                    className="font-semibold underline"
                  >
                    {labels.retryDoubtLabel}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-8">
          {popUpOpen ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#0D9488]/45 bg-slate-50 px-6 py-16 text-center dark:border-teal-800 dark:bg-slate-900/60">
              <Maximize2 className="h-8 w-8 text-[#0D9488] dark:text-teal-400" />
              <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                Live Class active in Pop-Up Video Frame
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Ask doubts, solve step-by-step, or close the Pop-Up Frame anytime.
              </p>
              <button
                type="button"
                onClick={() => {
                  stopLiveMicIfActive();
                  stopPlayback();
                  setPopUpOpen(false);
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                Return to Inline View
              </button>
            </div>
          ) : (
            currentSlide && (
              <WhiteboardPresentation
                key={`live-board-${lesson.chapterId}-${stageVoiceLang}`}
                lesson={lesson}
                stageVoiceLang={stageVoiceLang}
                activeLangName={activeLangName}
                currentSlide={currentSlide}
                safeIndex={safeIndex}
                visibleSlidesLength={visibleSlides.length}
                scenesCachedReady={scenesCachedReady}
                isPlaying={isPlaying}
                isAudioActive={isAudioActive}
                isAudioPaused={isVoicePaused}
                isVoiceSpeaking={isVoiceSpeaking}
                boundaryCharIndex={boundaryCharIndex}
                boundaryLength={boundaryLength}
                revealAllNotes={revealAllNotes}
                onToggleRevealAllNotes={() => setRevealAllNotes((v) => !v)}
                captionChunks={captionChunks}
                activeCaptionChunkIndex={activeCaptionChunkIndex}
                hasMatchingActiveChunks={hasMatchingActiveChunks}
                completedTopicIds={completedTopicIds}
                onToggleTopic={onToggleTopic}
                labels={labels}
                flowLabels={flowLabels}
                liveFeed={liveFeed}
                onResumeClassFromFeed={() => {
                  setLiveReplyCaption(null);
                  primeClassroomAudio();
                  speakSlideAt(safeIndex, true, true);
                }}
                onPauseVoiceForTry={handlePauseIfPlaying}
                onResumeOrJumpSlideChunk={(chunkIdx) => {
                  setLiveReplyCaption(null);
                  jumpOrResumeSlideChunk(chunkIdx);
                }}
              />
            )
          )}
        </div>
      </div>

      <ClassroomStoryboardNavigator
        visibleSlides={visibleSlides}
        safeIndex={safeIndex}
        onSelectSlide={(idx) => {
          setLiveReplyCaption(null);
          handleGoToSlide(idx);
        }}
        labels={labels}
        flowLabels={flowLabels}
      />

      <PopUpVideoModal
        open={popUpOpen}
        onClose={() => {
          stopLiveMicIfActive();
          stopPlayback();
          setLiveReplyCaption(null);
          setPopUpOpen(false);
        }}
        mode="live"
        medium={stageVoiceLang}
        activeLangName={activeLangName}
        chapterTitle={lesson.chapterTitle}
        subjectName={lesson.subject}
        currentSlide={currentSlide}
        safeIndex={safeIndex}
        visibleSlides={visibleSlides}
        isPlaying={isPlaying}
        isVoiceLoading={isVoiceLoading}
        isVoicePaused={isVoicePaused}
        isVoiceSpeaking={isVoiceSpeaking}
        isAudioMuted={isAudioMuted}
        playbackRate={playbackRate}
        autoAdvanceEnabled={autoAdvanceEnabled}
        elapsedSec={audioStatus.elapsedSec ?? 0}
        totalDurationSec={audioStatus.totalDurationSec ?? 0}
        progressRatio={audioStatus.progressRatio ?? 0}
        speechEnergy={speechEnergy}
        audioState={audioStatus.state}
        onPlayPause={() => {
          setLiveReplyCaption(null);
          handlePlayPause();
        }}
        onReplaySlide={() => {
          setLiveReplyCaption(null);
          handleReplaySlide();
        }}
        onStopPlayback={() => {
          setLiveReplyCaption(null);
          stopPlayback();
        }}
        onToggleMute={toggleMuteAudio}
        onSpeedChange={handleSpeedChange}
        onToggleAutoAdvance={() => setAutoAdvanceEnabled((prev) => !prev)}
        onPrevSlide={() => {
          setLiveReplyCaption(null);
          handleGoToSlide(safeIndex - 1);
        }}
        onNextSlide={() => {
          setLiveReplyCaption(null);
          handleGoToSlide(safeIndex + 1);
        }}
        onSelectSlide={(idx) => {
          setLiveReplyCaption(null);
          handleGoToSlide(idx);
        }}
        onSeekProgress={seekClassroomProgress}
        labels={labels}
        flowLabels={flowLabels}
        footerSlot={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAskLive(liveInput);
            }}
            className="mx-auto flex max-w-5xl items-center gap-2"
          >
            <input
              type="text"
              value={liveInput}
              onFocus={() => setDoubtInputFocused(true)}
              onBlur={() => setDoubtInputFocused(false)}
              onChange={(e) => setLiveInput(e.target.value)}
              placeholder={labels.askLivePlaceholder}
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-400 focus:border-[#0D9488] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void toggleLiveMic()}
              title={recording ? labels.stopAudio : labels.askDoubtToggle}
              className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                recording
                  ? 'border-rose-500 bg-rose-950 text-rose-300'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {recording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
            </button>
            <button
              type="submit"
              disabled={liveLoading || (!liveInput.trim() && !doubtImageDataUrl)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-50"
            >
              {liveLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{labels.askLiveBtn}</span>
            </button>
          </form>
        }
      >
        {currentSlide && (
          <WhiteboardPresentation
            key={`live-popup-board-${lesson.chapterId}-${stageVoiceLang}`}
            lesson={lesson}
            stageVoiceLang={stageVoiceLang}
            activeLangName={activeLangName}
            currentSlide={currentSlide}
            safeIndex={safeIndex}
            visibleSlidesLength={visibleSlides.length}
            scenesCachedReady={scenesCachedReady}
            isPlaying={isPlaying}
            isAudioActive={isAudioActive}
            isAudioPaused={isVoicePaused}
            isVoiceSpeaking={isVoiceSpeaking}
            boundaryCharIndex={boundaryCharIndex}
            boundaryLength={boundaryLength}
            revealAllNotes={revealAllNotes}
            onToggleRevealAllNotes={() => setRevealAllNotes((v) => !v)}
            captionChunks={captionChunks}
            activeCaptionChunkIndex={activeCaptionChunkIndex}
            hasMatchingActiveChunks={hasMatchingActiveChunks}
            completedTopicIds={completedTopicIds}
            onToggleTopic={onToggleTopic}
            labels={labels}
            flowLabels={flowLabels}
            liveFeed={liveFeed}
            onResumeClassFromFeed={() => {
              setLiveReplyCaption(null);
              primeClassroomAudio();
              speakSlideAt(safeIndex, true, true);
            }}
            onPauseVoiceForTry={handlePauseIfPlaying}
            onResumeOrJumpSlideChunk={(chunkIdx) => {
              setLiveReplyCaption(null);
              jumpOrResumeSlideChunk(chunkIdx);
            }}
          />
        )}
      </PopUpVideoModal>
      </div>
      </MediumVideoFrame>
    </ErrorBoundary>
  );
};
