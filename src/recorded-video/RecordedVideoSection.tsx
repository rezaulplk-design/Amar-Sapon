import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Download,
  Globe,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Presentation,
  Radio,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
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
  formatSyncCountdown,
  runRecordedDeckPregeneration,
  useRecordedAutoSyncStatus,
} from './recordedAutoScheduler';
import {
  MediumVideoFrame,
  normalizeVideoMedium,
  SupportedVideoMedium,
} from '../shared-classroom/MediumVideoFrame';
import { PopUpVideoModal } from '../shared-classroom/PopUpVideoModal';
import {
  RecordedSubClass,
  useRecordedSlideshowRunner,
} from './recordedSlideshowRunner';

export type { RecordedSubClass };

interface RecordedSubClassCopy {
  courseTitle: string;
  courseSubtitle: string;
  coursePopUpBtn: string;
  courseAllTab: string;
  qaTitle: string;
  qaSubtitle: string;
  qaPopUpBtn: string;
  qaAllTab: string;
}

const SUBCLASS_UI: Record<LanguageCode, RecordedSubClassCopy> = {
  as: {
    courseTitle: '১. পাঠ্যক্ৰম বিষয়বস্তু ভিডিঅ’ ক্লাছ (Course Content)',
    courseSubtitle: 'মূল পাঠ্যক্ৰম, শব্দাৰ্থ, শাৰী অনুসৰি ব্যাখ্যা, উদাহৰণ আৰু সূত্ৰসমূহ',
    coursePopUpBtn: 'পাঠ্যক্ৰম Pop-Up ভিডিঅ’ খোলক',
    courseAllTab: 'সকলো পাঠ্যক্ৰম শ্লাইড',
    qaTitle: '২. প্ৰশ্নোত্তৰ ও অনুশীলনী ভিডিঅ’ ক্লাছ (Question & Answer)',
    qaSubtitle: 'সকলো অনুশীলনী: MCQ, ২/৩/৪ নম্বৰ, ব্যাকৰণ-শব্দ অনুশীলন, গণিতৰ ধাপ ও নিজে উত্তৰ বুজি লওক',
    qaPopUpBtn: 'প্ৰশ্নোত্তৰ Pop-Up ভিডিঅ’ খোলক',
    qaAllTab: 'সকলো অনুশীলনী / Q&A',
  },
  hi: {
    courseTitle: '1. पाठ्यक्रम विषय-वस्तु वीडियो क्लास (Course Content)',
    courseSubtitle: 'मुख्य अवधारणाएँ, शब्दार्थ, पंक्ति-दर-पंक्ति व्याख्या, उदाहरण और सूत्र',
    coursePopUpBtn: 'कोर्स Pop-Up वीडियो खोलें',
    courseAllTab: 'सभी पाठ्यक्रम स्लाइड्स',
    qaTitle: '2. प्रश्नोत्तर एवं अभ्यास वीडियो क्लास (Question & Answer)',
    qaSubtitle: 'सभी অনুশীলনী अभ्यास: MCQ, 2/3/4 अंक, शब्दावली/व्याकरण, गणित चरण व उत्तर समझ',
    qaPopUpBtn: 'Q&A Pop-Up वीडियो खोलें',
    qaAllTab: 'सभी अभ्यास / Q&A',
  },
  bn: {
    courseTitle: '১. পাঠ্যক্রম বিষয়বস্তু ভিডিও ক্লাস (Course Content)',
    courseSubtitle: 'মূল পাঠ্যক্রম, শব্দার্থ, লাইন-বাই-লাইন ব্যাখ্যা, উদাহরণ ও সূত্রাবলি',
    coursePopUpBtn: 'কোর্স Pop-Up ভিডিও খুলুন',
    courseAllTab: 'সমস্ত কোর্স স্লাইড',
    qaTitle: '২. প্রশ্নোত্তর ও অনুশীলনী ভিডিও ক্লাস (Question & Answer)',
    qaSubtitle: 'সকল অনুশীলনী: MCQ, ২/৩/৪ নম্বর, শব্দ-ব্যাকরণ অনুশীলন, গণিত ধাপ ও উত্তর বোঝার নিয়ম',
    qaPopUpBtn: 'প্রশ্নোত্তর Pop-Up ভিডিও খুলুন',
    qaAllTab: 'সমস্ত অনুশীলনী / Q&A',
  },
  en: {
    courseTitle: '1. Course Content Video Class',
    courseSubtitle: 'Core syllabus concepts, topic checklist, word meanings, examples & key points',
    coursePopUpBtn: 'Open Course Pop-Up Video',
    courseAllTab: 'All Course Slides',
    qaTitle: '2. Question & Answer Video Class (অনুশীলনী)',
    qaSubtitle: 'All exercises: MCQs, 2/3/4 marks, grammar/vocab drills, Math steps & Answer Logic',
    qaPopUpBtn: 'Open Q&A Pop-Up Video',
    qaAllTab: 'All Exercise Q&A',
  },
};

export interface RecordedVideoSectionProps {
  lesson: AITeachingLesson;
  chapterMeta?: ClassroomChapterMeta;
  topicChecklist?: ClassroomTopicItem[];
  completedTopicIds?: string[];
  onToggleTopic?: (topicId: string) => void;
  cacheMeta?: ClassroomCacheMeta;
  jumpRequest?: VideoPresentationJumpRequest | null;
  language: LanguageCode;
  onLanguageChange?: (lang: LanguageCode) => void;
  onSwitchToLive?: () => void;
  showModeHeaderBadge?: boolean;
  autoOpenPopUpNonce?: number;
  initialSubClass?: RecordedSubClass;
}

export const RecordedVideoSection: React.FC<RecordedVideoSectionProps> = ({
  lesson,
  chapterMeta,
  topicChecklist,
  completedTopicIds = [],
  onToggleTopic,
  cacheMeta,
  jumpRequest,
  language,
  onLanguageChange,
  onSwitchToLive,
  showModeHeaderBadge = true,
  autoOpenPopUpNonce = 0,
  initialSubClass = 'course',
}) => {
  const [stageVoiceLang, setStageVoiceLang] = useState<SupportedVideoMedium>(() =>
    normalizeVideoMedium(language)
  );
  useEffect(() => {
    setStageVoiceLang(normalizeVideoMedium(language));
  }, [language]);

  const [activeSubClass, setActiveSubClass] = useState<RecordedSubClass>(initialSubClass);
  const [popUpOpen, setPopUpOpen] = useState<boolean>(false);
  useEffect(() => {
    if (autoOpenPopUpNonce > 0) {
      setPopUpOpen(true);
    }
  }, [autoOpenPopUpNonce]);

  const ui = UI_TRANSLATIONS[stageVoiceLang] || UI_TRANSLATIONS.as;
  const labels = STAGE_COPY[stageVoiceLang] || STAGE_COPY.en;
  const flowLabels = SCENE_FLOW_COPY[stageVoiceLang] || SCENE_FLOW_COPY.en;
  const subCopy = SUBCLASS_UI[stageVoiceLang] || SUBCLASS_UI.en;

  const [pregenState, setPregenState] = useState<{
    running: boolean;
    done: number;
    total: number;
    summary: string | null;
  }>({ running: false, done: 0, total: 0, summary: null });

  const pregenAbortRef = useRef<AbortController | null>(null);
  const { voiceEngineStatus, clockNowMs, refreshVoiceStatus } = useRecordedAutoSyncStatus();

  useEffect(() => {
    return () => {
      pregenAbortRef.current?.abort();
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
    modePrefix: 'recorded',
  });

  // Strictly separate Course Content slides (syllabus) from Question & Answer slides (exercise)
  const courseSlides = useMemo(
    () => allSlides.filter((s) => s.section === 'syllabus'),
    [allSlides]
  );
  const qaSlides = useMemo(
    () => allSlides.filter((s) => s.section === 'exercise'),
    [allSlides]
  );

  const activeDeckSlides = useMemo(() => {
    if (activeSubClass === 'course') {
      return courseSlides.length > 0 ? courseSlides : allSlides;
    }
    return qaSlides.length > 0 ? qaSlides : allSlides;
  }, [activeSubClass, courseSlides, qaSlides, allSlides]);

  const expectedJumpSubClass = useMemo<RecordedSubClass | undefined>(() => {
    if (!jumpRequest) return undefined;
    if (jumpRequest.subClass === 'course' || jumpRequest.subClass === 'qa') {
      return jumpRequest.subClass;
    }
    if (
      jumpRequest.sceneGroup === 'practice_qa' ||
      jumpRequest.sceneGroup === 'marks_qa' ||
      jumpRequest.sceneGroup === 'practice_demo'
    ) {
      return 'qa';
    }
    if (jumpRequest.sceneGroup === 'checklist' || jumpRequest.sceneGroup === 'explanation') {
      return 'course';
    }
    if (jumpRequest.slideId || jumpRequest.sourceItemId) {
      const matched = allSlides.find(
        (s) =>
          (jumpRequest.slideId && s.id === jumpRequest.slideId) ||
          (jumpRequest.sourceItemId && s.sourceItemId === jumpRequest.sourceItemId)
      );
      if (matched) {
        return matched.section === 'exercise' ? 'qa' : 'course';
      }
    }
    return undefined;
  }, [jumpRequest, allSlides]);

  const lastAutoSwitchJumpNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!jumpRequest || jumpRequest.nonce === lastAutoSwitchJumpNonceRef.current) return;
    lastAutoSwitchJumpNonceRef.current = jumpRequest.nonce;
    if (expectedJumpSubClass && expectedJumpSubClass !== activeSubClass) {
      stopClassroomVoiceForMedium(stageVoiceLang);
      setActiveSubClass(expectedJumpSubClass);
    }
    if (jumpRequest.openPopUp) {
      setPopUpOpen(true);
    }
  }, [jumpRequest, expectedJumpSubClass, activeSubClass, stageVoiceLang]);

  const {
    sectionFilter,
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
  } = useRecordedSlideshowRunner({
    chapterId: lesson.chapterId,
    subject: lesson.subject,
    stageVoiceLang,
    subClass: activeSubClass,
    expectedJumpSubClass,
    voiceGender: 'female',
    allSlides: activeDeckSlides,
    jumpRequest,
    onChapterOrLanguageReset: () => {
      pregenAbortRef.current?.abort();
      setPregenState({ running: false, done: 0, total: 0, summary: null });
      setPopUpOpen(false);
    },
  });

  const handlePreGenerateLessonVoice = async () => {
    if (pregenState.running) {
      pregenAbortRef.current?.abort();
      setPregenState((prev) => ({ ...prev, running: false }));
      return;
    }
    const controller = new AbortController();
    pregenAbortRef.current = controller;
    setPregenState({ running: true, done: 0, total: visibleSlides.length, summary: null });

    const result = await runRecordedDeckPregeneration(visibleSlides, {
      language: stageVoiceLang,
      subject: lesson.subject,
      teacherName: 'Amar Sapon Voice Narrator',
      teacherAvatar: 'slideshow',
      voiceGender: 'female',
      signal: controller.signal,
      onProgress: (done, total) => {
        setPregenState((prev) => ({ ...prev, done, total }));
      },
    });

    if (!controller.signal.aborted) {
      const readyCount = result.generated + result.cachedHits;
      setPregenState({
        running: false,
        done: readyCount,
        total: readyCount + result.failed,
        summary:
          result.failed > 0
            ? `${readyCount} voice clips cached (${result.failed} queued for retry)`
            : `${readyCount} voice clips ready for instant recorded playback`,
      });
      void refreshVoiceStatus();
    }
  };

  const voiceStatusLabel =
    voicePose === 'speaking'
      ? labels.speakingState
      : voicePose === 'paused'
        ? labels.pausedState
        : isVoiceLoading
          ? labels.preparingVoice
          : labels.readyState;

  const checklistCount = courseSlides.filter((s) => s.sceneGroup === 'checklist').length;
  const explanationCount = courseSlides.filter((s) => s.sceneGroup === 'explanation').length;
  const practiceQACount = qaSlides.filter((s) => s.sceneGroup === 'practice_qa').length;
  const marksQACount = qaSlides.filter((s) => s.sceneGroup === 'marks_qa').length;
  const practiceDemoCount = qaSlides.filter((s) => s.sceneGroup === 'practice_demo').length;
  const activeLangName =
    STAGE_LANGUAGE_OPTIONS.find((l) => l.code === stageVoiceLang)?.nativeName || 'অসমীয়া';

  const primaryButtonText = isVoiceLoading
    ? labels.preparingVoice
    : isPlaying
      ? labels.pauseClass
      : isVoicePaused
        ? labels.resumeClass
        : labels.playClass;

  const handleMediumSwitch = (nextLang: SupportedVideoMedium) => {
    const normalized = normalizeVideoMedium(nextLang);
    if (normalized === stageVoiceLang) return;
    stopClassroomVoiceForMedium(stageVoiceLang);
    stopPlayback();
    setStageVoiceLang(normalized);
    onLanguageChange?.(normalized);
  };

  const handleSelectSubClass = (nextSubClass: RecordedSubClass, openPopUpFrame = false) => {
    if (nextSubClass !== activeSubClass) {
      pregenAbortRef.current?.abort();
      setPregenState({ running: false, done: 0, total: 0, summary: null });
      stopClassroomVoiceForMedium(stageVoiceLang);
      stopPlayback();
      setActiveSubClass(nextSubClass);
    }
    if (openPopUpFrame) {
      setPopUpOpen(true);
    }
  };

  return (
    <ErrorBoundary
      key={`err-recorded-${lesson.chapterId}-${stageVoiceLang}`}
      compact
      title="Recorded Video Class encountered an issue"
      subtitle="Switching back or retrying will restart only the Recorded Video Class cleanly."
      onReset={stopPlayback}
    >
      <MediumVideoFrame
        medium={stageVoiceLang}
        mode="recorded"
        chapterId={lesson.chapterId}
        chapterTitle={lesson.chapterTitle}
        subjectName={lesson.subject}
        isSpeaking={isVoiceSpeaking}
        isMuted={isAudioMuted}
        onSelectMedium={handleMediumSwitch}
      >
      <div className="space-y-4 pb-16">
      {/* Dedicated Two-Class Split: Course Content Video Class vs Question & Answer Video Class */}
      <div className="grid gap-3 md:grid-cols-2">
        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
            activeSubClass === 'course'
              ? 'border-[#1E3A8A] bg-white ring-2 ring-[#1E3A8A]/15 dark:border-blue-500 dark:bg-slate-900'
              : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#1E3A8A] dark:text-blue-300">
                {subCopy.courseTitle}
              </span>
              <span className="tabular-nums shrink-0 font-semibold text-slate-500 dark:text-slate-400">
                {courseSlides.length} Slides
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {subCopy.courseSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelectSubClass('course', false)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSubClass === 'course'
                  ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {activeSubClass === 'course' ? 'Active: Course Class' : 'Switch to Course Class'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectSubClass('course', true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-200"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{subCopy.coursePopUpBtn}</span>
            </button>
          </div>
        </div>

        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
            activeSubClass === 'qa'
              ? 'border-[#0D9488] bg-white ring-2 ring-[#0D9488]/20 dark:border-teal-500 dark:bg-slate-900'
              : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0D9488] dark:text-teal-300">
                {subCopy.qaTitle}
              </span>
              <span className="tabular-nums shrink-0 font-semibold text-slate-500 dark:text-slate-400">
                {qaSlides.length} Slides
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {subCopy.qaSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSelectSubClass('qa', false)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSubClass === 'qa'
                  ? 'bg-[#0D9488] text-white dark:bg-teal-600'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {activeSubClass === 'qa' ? 'Active: Q&A Exercise Class' : 'Switch to Q&A Class'}
            </button>
            <button
              type="button"
              onClick={() => handleSelectSubClass('qa', true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>{subCopy.qaPopUpBtn}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Recorded Classroom Controls */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {showModeHeaderBadge && (
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-xs ${
                  activeSubClass === 'qa'
                    ? 'bg-[#0D9488] dark:bg-teal-600'
                    : 'bg-[#1E3A8A] dark:bg-blue-600'
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                <span>
                  {activeSubClass === 'qa' ? subCopy.qaTitle : subCopy.courseTitle}
                </span>
              </span>
              {onSwitchToLive && (
                <button
                  type="button"
                  onClick={() => {
                    stopPlayback();
                    onSwitchToLive();
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300"
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>{labels.liveMode}</span>
                </button>
              )}
            </div>
          )}

          {/* Isolated Scene Filter for Selected Video Class (Course Content vs Question & Answer) */}
          <div className="horizontal-scroll-strip flex max-w-full items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
            {(activeSubClass === 'course'
              ? ([
                  ['all', `${subCopy.courseAllTab} (${courseSlides.length})`],
                  ['checklist', `${flowLabels.checklistPhaseTab} (${checklistCount})`],
                  ['explanation', `${flowLabels.explanationPhaseTab} (${explanationCount})`],
                ] as const)
              : ([
                  ['all', `${subCopy.qaAllTab} (${qaSlides.length})`],
                  ['practice_qa', `${flowLabels.practiceQAPhaseTab} (${practiceQACount})`],
                  ['marks_qa', `${flowLabels.marksQAPhaseTab} (${marksQACount})`],
                  ['practice_demo', `${flowLabels.practiceDemoPhaseTab} (${practiceDemoCount})`],
                ] as const)
            ).map(([key, text]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectSectionFilter(key)}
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

          {/* Right Controls: Cache Pre-gen + Classroom Medium */}
          <div className="flex flex-wrap items-center gap-2">

            <button
              type="button"
              onClick={() => setPopUpOpen(true)}
              title={
                activeSubClass === 'qa' ? subCopy.qaPopUpBtn : subCopy.coursePopUpBtn
              }
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors ${
                activeSubClass === 'qa'
                  ? 'bg-[#0D9488] hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500'
                  : 'bg-[#1E3A8A] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500'
              }`}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>
                {activeSubClass === 'qa' ? subCopy.qaPopUpBtn : subCopy.coursePopUpBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handlePreGenerateLessonVoice()}
              title="Pre-generate and cache all Recorded Class audio clips for instant playback"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                pregenState.running
                  ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'border-teal-200 bg-teal-50/70 text-teal-900 hover:bg-teal-100/80 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-200'
              }`}
            >
              {pregenState.running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              <span>
                {pregenState.running
                  ? `Caching ${pregenState.done}/${pregenState.total}...`
                  : 'Pre-generate & Cache Voice'}
              </span>
            </button>

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
              <Globe className="h-3.5 w-3.5 text-indigo-800 dark:text-indigo-400" />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {ui.mediumLabel}:
              </span>
              <select
                aria-label="Select Recorded Video Class medium"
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

        {/* Non-blocking 1-Hour Automated Assamese Pre-Generation Scheduler Bar */}
        {voiceEngineStatus && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] dark:text-blue-300">
                <Clock className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" />
                <span>
                  Auto-Sync: Every 1 Hour{' '}
                  {voiceEngineStatus.autoSync.isRunning
                    ? '(Syncing Assamese class...)'
                    : voiceEngineStatus.autoSync.enabled
                      ? '(Active)'
                      : '(Paused)'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Ready audio clips: {voiceEngineStatus.totalReadyAssets}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 tabular-nums text-slate-500 dark:text-slate-400">
              {voiceEngineStatus.autoSync.lastRunAt && (
                <span>
                  Last synced:{' '}
                  {new Date(voiceEngineStatus.autoSync.lastRunAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
              {voiceEngineStatus.autoSync.enabled && voiceEngineStatus.autoSync.nextRunAt && (
                <span>
                  Next in {formatSyncCountdown(voiceEngineStatus.autoSync.nextRunAt, clockNowMs)}
                </span>
              )}
            </div>
          </div>
        )}

        {pregenState.summary && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{pregenState.summary}</span>
            </span>
            <button
              type="button"
              onClick={() => setPregenState((prev) => ({ ...prev, summary: null }))}
              className="text-emerald-700 hover:text-emerald-950 dark:text-emerald-300"
              aria-label="Dismiss cache notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

      </div>

      {/* Main Recorded Classroom Stage */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:sticky lg:top-32 lg:col-span-4 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {/* Voice-Narrated Video Slideshow Deck Header */}
            <div
              className={`bg-gradient-to-br p-4 text-white ${
                activeSubClass === 'qa'
                  ? 'from-[#0B3B38] via-[#0D9488] to-[#1E3A8A]'
                  : 'from-[#0F2557] via-[#1E3A8A] to-[#0D9488]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
                  <Presentation className="h-3.5 w-3.5 text-amber-300" />
                  <span className="truncate max-w-[180px]">
                    {activeSubClass === 'qa' ? 'Q&A / অনুশীলনী' : 'Course Content'}
                  </span>
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    isVoiceSpeaking && !isAudioMuted
                      ? 'bg-emerald-400/20 text-emerald-100 ring-1 ring-emerald-300/40'
                      : isVoiceLoading
                        ? 'bg-amber-400/20 text-amber-100'
                        : 'bg-white/10 text-blue-100'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isVoiceSpeaking && !isAudioMuted
                        ? 'animate-pulse bg-emerald-300'
                        : isVoiceLoading
                          ? 'animate-ping bg-amber-300'
                          : 'bg-blue-200'
                    }`}
                  />
                  <span>{voiceStatusLabel}</span>
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-white/15 bg-slate-950/35 p-3">
                <div className="flex items-center justify-between gap-2 text-[11px] text-blue-200">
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
                  <div className="flex items-center gap-2 text-[11px] font-medium text-blue-100">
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
                  onClick={handlePlayPause}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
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
                  onClick={handleReplaySlide}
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
                    onClick={stopPlayback}
                    title={labels.stopAudio}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-900/60"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>{labels.stopAudio}</span>
                  </button>
                )}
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
                            ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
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
                    onClick={() => handleGoToSlide(safeIndex - 1)}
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
                    onClick={() => handleGoToSlide(safeIndex + 1)}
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
                      title="Download recorded narration (.wav)"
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
                      className="h-full rounded-full bg-[#1E3A8A] transition-all duration-150 dark:bg-blue-500"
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
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md bg-[#1E3A8A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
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
                      onClick={stopPlayback}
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
        </div>

        <div className="space-y-4 lg:col-span-8">
          {popUpOpen ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#1E3A8A]/40 bg-slate-50 px-6 py-16 text-center dark:border-blue-800 dark:bg-slate-900/60">
              <Maximize2 className="h-8 w-8 text-[#1E3A8A] dark:text-blue-400" />
              <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                {activeSubClass === 'qa' ? subCopy.qaTitle : subCopy.courseTitle} active in Pop-Up Video Frame
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Close the Pop-Up Frame anytime to return to inline slides.
              </p>
              <button
                type="button"
                onClick={() => {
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
                key={`recorded-board-${activeSubClass}-${lesson.chapterId}-${stageVoiceLang}`}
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
                onPauseVoiceForTry={handlePauseIfPlaying}
                onResumeOrJumpSlideChunk={jumpOrResumeSlideChunk}
              />
            )
          )}
        </div>
      </div>

      <ClassroomStoryboardNavigator
        visibleSlides={visibleSlides}
        safeIndex={safeIndex}
        onSelectSlide={handleGoToSlide}
        labels={labels}
        flowLabels={flowLabels}
      />

      <PopUpVideoModal
        key={`recorded-popup-${activeSubClass}-${lesson.chapterId}-${stageVoiceLang}`}
        open={popUpOpen}
        onClose={() => {
          stopPlayback();
          setPopUpOpen(false);
        }}
        mode="recorded"
        classTrackBadge={activeSubClass === 'qa' ? subCopy.qaTitle : subCopy.courseTitle}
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
        onPlayPause={handlePlayPause}
        onReplaySlide={handleReplaySlide}
        onStopPlayback={stopPlayback}
        onToggleMute={toggleMuteAudio}
        onSpeedChange={handleSpeedChange}
        onToggleAutoAdvance={() => setAutoAdvanceEnabled((prev) => !prev)}
        onPrevSlide={() => handleGoToSlide(safeIndex - 1)}
        onNextSlide={() => handleGoToSlide(safeIndex + 1)}
        onSelectSlide={handleGoToSlide}
        onSeekProgress={seekClassroomProgress}
        labels={labels}
        flowLabels={flowLabels}
      >
        {currentSlide && (
          <WhiteboardPresentation
            key={`recorded-popup-board-${activeSubClass}-${lesson.chapterId}-${stageVoiceLang}`}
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
            onPauseVoiceForTry={handlePauseIfPlaying}
            onResumeOrJumpSlideChunk={jumpOrResumeSlideChunk}
          />
        )}
      </PopUpVideoModal>
      </div>
      </MediumVideoFrame>
    </ErrorBoundary>
  );
};
