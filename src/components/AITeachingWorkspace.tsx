import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Languages,
  Lightbulb,
  Loader2,
  Lock,
  Mic,
  Pause,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LANGUAGES, TRACK_META, UI_TRANSLATIONS } from '../data/translations';
import {
  AITeachingLesson,
  AITeachingQA,
  AnswerLogicBreakdown,
  ExamTrack,
  LanguageCode,
  MathSolutionSteps,
  PresentationSceneGroup,
  QuestionDifficulty,
  SavedQAEntry,
  SubscriptionTier,
  SyllabusChapter,
  SyllabusIndexItem,
} from '../types/edu';
import { fetchAIWithRetry, RetryStatusInfo, solveStudioImageDoubt } from '../utils/aiFetch';
import {
  AudioStatusSnapshot,
  BrowserVoiceInfo,
  getActiveAudioMuted,
  inspectVoiceAvailability,
  pauseActiveAudio,
  playTextAudio,
  primeBrowserAudioPlayback,
  resumeActiveAudio,
  setActiveAudioMuted,
  stopAllAppAudio,
  stopAudioForMode,
} from '../utils/audioPlayer';
import {
  buildLocalFallbackTeachingLesson,
  hydrateTeachingLessonWithFallback,
} from '../utils/fallbackLesson';
import { buildLessonPdfSpec } from '../utils/pdfExport';
import { isEnglishOrAssameseMilSubject, isEnglishSubjectOnly } from '../utils/subjectPolicy';
import {
  getCachedLessonFirst,
  loadChapterQAHistory,
  saveLessonToCacheAndFirestore,
  saveStudentQAEntry,
  StudentQAHistoryItem,
  updateStudentQABookmark,
} from '../utils/cacheStorage';
import { auth } from '../lib/firebase';
import { RecordedVideoSection } from '../recorded-video/RecordedVideoSection';
import { LiveVideoSection } from '../live-video/LiveVideoSection';
import { BilingualLearningStudio } from './BilingualLearningStudio';
import { BrandLogo } from './BrandLogo';
import { ErrorBoundary } from './ErrorBoundary';
import {
  VideoClassMode,
  VideoPresentationJumpRequest,
} from './GirlsTeacherWhiteboardStage';
import { TimedChapterMockPanel } from './TimedChapterMockPanel';
import { WatermarkedPdfModal } from './WatermarkedPdfModal';

interface AITeachingWorkspaceProps {
  chapterItem: SyllabusIndexItem;
  linkedChapter?: SyllabusChapter;
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  language: LanguageCode;
  autoTranslateAI: boolean;
  subscriptionTier: SubscriptionTier;
  authToken: string | null;
  completedTopicIds: string[];
  savedQAs: SavedQAEntry[];
  onToggleTopic: (topicId: string) => void;
  onToggleSaveQA: (entry: SavedQAEntry) => void;
  onBackToIndex: () => void;
  onLanguageChange?: (lang: LanguageCode) => void;
  onUpgradeClick: () => void;
  initialTab?: LessonTab;
  initialVideoMode?: VideoClassMode;
}

export type LessonTab =
  | 'bilingual'
  | 'vocab'
  | 'recorded_video'
  | 'live_video'
  | 'mcq'
  | 'mock_test'
  | 'concept'
  | 'statement'
  | '2m'
  | '3m'
  | '4m';

interface FollowupMessage {
  id: string;
  role: 'student' | 'teacher';
  text: string;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

interface CardLocaleCopy {
  simpleIntuitionLabel: string;
  mathHeader: string;
  mathGiven: string;
  mathFormula: string;
  mathSteps: string;
  mathUnits: string;
  mathFinal: string;
  mathPractice: string;
  logicHeader: string;
  logicWhatAsks: string;
  logicKeyPoints: string;
  logicHowFramed: string;
  thinkHintBtn: string;
  hideHintBtn: string;
  thinkHintTitle: string;
  selfPracticeToggleOn: string;
  selfPracticeToggleOff: string;
  revealAnswerBtn: string;
  hideAnswerBtn: string;
  antonymLabel: string;
  synonymLabel: string;
}

const CARD_LOCALE_COPY: Record<LanguageCode, CardLocaleCopy> = {
  as: {
    simpleIntuitionLabel: 'সহজ ধাৰণা (Simple Intuition):',
    mathHeader: 'গাণিতিক পদ্ধতি · Mathematical Step-by-Step Methodology',
    mathGiven: 'প্ৰদত্ত (Given):',
    mathFormula: 'সূত্ৰ / নিয়ম (Formula / Rule):',
    mathSteps: 'ধাপে ধাপে সমাধান (Step-by-Step Solution):',
    mathUnits: 'একক (Units):',
    mathFinal: 'চূড়ান্ত উত্তৰ (Final Answer):',
    mathPractice: 'অনুশীলনৰ প্ৰশ্ন (Practice Problem):',
    logicHeader: 'নিজে উত্তৰ বুজি লওক · How to Understand & Frame This Answer',
    logicWhatAsks: '১. প্ৰশ্নই কি বিচাৰিছে (What the Question Asks):',
    logicKeyPoints: '২. উত্তৰত থাকিবলগীয়া মূল বিন্দু (Required Key Points):',
    logicHowFramed: '৩. উত্তৰ কেনেকৈ সজাব (How the Answer Is Framed):',
    thinkHintBtn: 'কেনেকৈ ভাবিব? (Hint)',
    hideHintBtn: 'ইঙ্গিত লুকুৱাওক',
    thinkHintTitle: 'প্ৰথমে নিজে চিন্তা কৰক · Answer Logic Clue (No Spoiler)',
    selfPracticeToggleOn: 'Self-Practice Mode: ON (উত্তৰ লুকুৱাওক)',
    selfPracticeToggleOff: 'Self-Practice: Try Writing Answer First',
    revealAnswerBtn: 'মডেল উত্তৰ আৰু সম্পূৰ্ণ যুক্তি চাওক',
    hideAnswerBtn: 'উত্তৰ লুকুৱাওক',
    antonymLabel: 'বিপৰীত শব্দ (Antonym):',
    synonymLabel: 'সমার্থক শব্দ (Synonym):',
  },
  hi: {
    simpleIntuitionLabel: 'सरल समझ (Simple Intuition):',
    mathHeader: 'गणित की चरणबद्ध विधि · Mathematical Step-by-Step Methodology',
    mathGiven: 'दिया गया है (Given):',
    mathFormula: 'सूत्र / नियम (Formula / Rule):',
    mathSteps: 'चरणबद्ध हल (Step-by-Step Solution):',
    mathUnits: 'इकाई (Units):',
    mathFinal: 'अंतिम उत्तर (Final Answer):',
    mathPractice: 'अभ्यास प्रश्न (Practice Problem):',
    logicHeader: 'स्वयं उत्तर समझें · How to Understand & Frame This Answer',
    logicWhatAsks: '1. प्रश्न क्या पूछ रहा है (What the Question Asks):',
    logicKeyPoints: '2. उत्तर में आवश्यक मुख्य बिंदु (Required Key Points):',
    logicHowFramed: '3. उत्तर कैसे सजाएँ (How the Answer Is Framed):',
    thinkHintBtn: 'कैसे सोचें? (Hint)',
    hideHintBtn: 'संकेत छिपाएँ',
    thinkHintTitle: 'पहले स्वयं सोचें · Answer Logic Clue (No Spoiler)',
    selfPracticeToggleOn: 'Self-Practice Mode: ON (उत्तर छिपे हैं)',
    selfPracticeToggleOff: 'Self-Practice: Try Writing Answer First',
    revealAnswerBtn: 'मॉडल उत्तर और पूरा तर्क देखें',
    hideAnswerBtn: 'उत्तर छिपाएँ',
    antonymLabel: 'विलोम शब्द (Antonym):',
    synonymLabel: 'पर्यायवाची शब्द (Synonym):',
  },
  bn: {
    simpleIntuitionLabel: 'সহজ ধারণা (Simple Intuition):',
    mathHeader: 'গাণিতিক পদ্ধতি · Mathematical Step-by-Step Methodology',
    mathGiven: 'প্রদত্ত (Given):',
    mathFormula: 'সূত্র / নিয়ম (Formula / Rule):',
    mathSteps: 'ধাপে ধাপে সমাধান (Step-by-Step Solution):',
    mathUnits: 'একক (Units):',
    mathFinal: 'চূড়ান্ত উত্তর (Final Answer):',
    mathPractice: 'অনুশীলন প্রশ্ন (Practice Problem):',
    logicHeader: 'নিজে উত্তর বুঝে নিন · How to Understand & Frame This Answer',
    logicWhatAsks: '১. প্রশ্ন কী জানতে চাইছে (What the Question Asks):',
    logicKeyPoints: '২. উত্তরে থাকার মূল পয়েন্ট (Required Key Points):',
    logicHowFramed: '৩. উত্তর কীভাবে সাজাবে (How the Answer Is Framed):',
    thinkHintBtn: 'কীভাবে ভাববে? (Hint)',
    hideHintBtn: 'সংকেত লুকাও',
    thinkHintTitle: 'প্রথমে নিজে ভাবো · Answer Logic Clue (No Spoiler)',
    selfPracticeToggleOn: 'Self-Practice Mode: ON (উত্তর লুকানো)',
    selfPracticeToggleOff: 'Self-Practice: Try Writing Answer First',
    revealAnswerBtn: 'মডেল উত্তর ও সম্পূর্ণ যুক্তি দেখো',
    hideAnswerBtn: 'উত্তর লুকাও',
    antonymLabel: 'বিপরীত শব্দ (Antonym):',
    synonymLabel: 'সমার্থক শব্দ (Synonym):',
  },
  en: {
    simpleIntuitionLabel: 'Simple Intuition:',
    mathHeader: 'Mathematical Step-by-Step Methodology',
    mathGiven: 'Given:',
    mathFormula: 'Formula / Theorem / Rule:',
    mathSteps: 'Step-by-Step Solution:',
    mathUnits: 'Units:',
    mathFinal: 'Final Answer:',
    mathPractice: 'Practice Problem:',
    logicHeader: 'How to Understand & Frame This Answer (Answer Logic)',
    logicWhatAsks: '1. What the Question Asks:',
    logicKeyPoints: '2. Required Key Points:',
    logicHowFramed: '3. How the Answer Is Framed:',
    thinkHintBtn: 'How to Think (Hint)',
    hideHintBtn: 'Hide Hint',
    thinkHintTitle: 'Think First · Answer Logic Clue (No Spoiler)',
    selfPracticeToggleOn: 'Self-Practice Mode: ON (Answers Hidden)',
    selfPracticeToggleOff: 'Self-Practice: Try Writing Answer First',
    revealAnswerBtn: 'Reveal Model Answer & Full Logic',
    hideAnswerBtn: 'Hide Model Answer',
    antonymLabel: 'Antonym:',
    synonymLabel: 'Synonym:',
  },
};

const MathStepsCard: React.FC<{ mathSteps?: MathSolutionSteps; language?: LanguageCode }> = ({
  mathSteps,
  language = 'as',
}) => {
  if (!mathSteps) return null;
  const hasAny =
    mathSteps.given ||
    mathSteps.formulaOrRule ||
    (mathSteps.stepByStepSolution && mathSteps.stepByStepSolution.length > 0) ||
    mathSteps.finalAnswer;
  if (!hasAny) return null;
  const copy = CARD_LOCALE_COPY[language] || CARD_LOCALE_COPY.en;

  return (
    <div className="mt-3 rounded-xl border border-amber-200/90 bg-amber-50/55 p-3.5 text-xs dark:border-amber-900/60 dark:bg-amber-950/25">
      <p className="font-bold text-[#92400E] dark:text-amber-300">{copy.mathHeader}</p>
      <div className="mt-2 space-y-2 text-slate-800 dark:text-slate-200">
        {mathSteps.given && (
          <p>
            <strong className="text-slate-900 dark:text-white">{copy.mathGiven}</strong>{' '}
            {mathSteps.given}
          </p>
        )}
        {mathSteps.formulaOrRule && (
          <p className="rounded-lg border border-amber-200 bg-white/80 px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:border-amber-800/60 dark:bg-slate-900 dark:text-amber-100">
            <strong>{copy.mathFormula}</strong> {mathSteps.formulaOrRule}
          </p>
        )}
        {Array.isArray(mathSteps.stepByStepSolution) && mathSteps.stepByStepSolution.length > 0 && (
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">{copy.mathSteps}</p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {mathSteps.stepByStepSolution.map((line, i) => (
                <li key={i} className="leading-relaxed">
                  {line}
                </li>
              ))}
            </ol>
          </div>
        )}
        {mathSteps.units && (
          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            <strong>{copy.mathUnits}</strong> {mathSteps.units}
          </p>
        )}
        {mathSteps.finalAnswer && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 font-semibold text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            {copy.mathFinal} {mathSteps.finalAnswer}
          </p>
        )}
        {mathSteps.practiceProblem && (
          <p className="text-[11px] text-slate-700 dark:text-slate-300">
            <strong>{copy.mathPractice}</strong> {mathSteps.practiceProblem}
          </p>
        )}
      </div>
    </div>
  );
};

const AnswerLogicCard: React.FC<{
  answerLogic?: AnswerLogicBreakdown;
  language?: LanguageCode;
  clueOnly?: boolean;
}> = ({ answerLogic, language = 'as', clueOnly = false }) => {
  if (!answerLogic) return null;
  if (
    !answerLogic.whatQuestionAsks &&
    !(answerLogic.requiredKeyPoints && answerLogic.requiredKeyPoints.length > 0) &&
    !answerLogic.howAnswerIsFramed
  ) {
    return null;
  }
  const copy = CARD_LOCALE_COPY[language] || CARD_LOCALE_COPY.en;

  return (
    <div className="mt-3 rounded-xl border border-[#0D9488]/30 bg-teal-50/45 p-3.5 text-xs dark:border-teal-900/60 dark:bg-teal-950/25">
      <p className="font-bold text-[#0F766E] dark:text-teal-300">
        {clueOnly ? copy.thinkHintTitle : copy.logicHeader}
      </p>
      <div className="mt-2 space-y-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
        {answerLogic.whatQuestionAsks && (
          <p>
            <strong className="text-slate-900 dark:text-white">{copy.logicWhatAsks}</strong>{' '}
            {answerLogic.whatQuestionAsks}
          </p>
        )}
        {Array.isArray(answerLogic.requiredKeyPoints) && answerLogic.requiredKeyPoints.length > 0 && (
          <div>
            <strong className="text-slate-900 dark:text-white">{copy.logicKeyPoints}</strong>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {answerLogic.requiredKeyPoints.map((kp, i) => (
                <li key={i}>{kp}</li>
              ))}
            </ul>
          </div>
        )}
        {!clueOnly && answerLogic.howAnswerIsFramed && (
          <p>
            <strong className="text-slate-900 dark:text-white">{copy.logicHowFramed}</strong>{' '}
            {answerLogic.howAnswerIsFramed}
          </p>
        )}
      </div>
    </div>
  );
};

export const AITeachingWorkspace: React.FC<AITeachingWorkspaceProps> = ({
  chapterItem,
  linkedChapter,
  track,
  classLabel,
  subjectName,
  language,
  autoTranslateAI,
  subscriptionTier,
  authToken,
  completedTopicIds,
  savedQAs,
  onToggleTopic,
  onToggleSaveQA,
  onBackToIndex,
  onLanguageChange,
  onUpgradeClick,
  initialTab = 'recorded_video',
  initialVideoMode = 'recorded',
}) => {
  const ui = UI_TRANSLATIONS[language];
  const isLocked =
    (!chapterItem.isFreeSample && subscriptionTier === 'free') || Boolean(linkedChapter?.isGated);

  const [manualTranslateLang, setManualTranslateLang] = useState<LanguageCode | null>(null);
  const effectiveLang: LanguageCode = autoTranslateAI
    ? language
    : manualTranslateLang ?? language;

  const lessonCacheRef = useRef<Record<string, AITeachingLesson>>({});
  const lessonReqSeqRef = useRef<number>(0);
  const [lesson, setLesson] = useState<AITeachingLesson | null>(null);
  const [loadingLesson, setLoadingLesson] = useState<boolean>(false);
  const [lessonRetryStatus, setLessonRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [lessonError, setLessonError] = useState<string | null>(null);
  const [usingFallbackLesson, setUsingFallbackLesson] = useState<boolean>(false);
  const isEnglishSubject = isEnglishSubjectOnly(subjectName, chapterItem.id);
  const [activeTab, setActiveTab] = useState<LessonTab>(() => initialTab);
  const [videoJumpRequest, setVideoJumpRequest] = useState<VideoPresentationJumpRequest | null>(
    null
  );
  const [vocabFilterImportant, setVocabFilterImportant] = useState<boolean>(false);

  // Interactive Question States
  const [selectedMcqAnswers, setSelectedMcqAnswers] = useState<Record<string, number>>({});
  const [selectedStmtAnswers, setSelectedStmtAnswers] = useState<Record<string, number>>({});
  const [revealedStmtIds, setRevealedStmtIds] = useState<Record<string, boolean>>({});
  const [hintShownIds, setHintShownIds] = useState<Record<string, boolean>>({});
  const [selfPracticeMode, setSelfPracticeMode] = useState<boolean>(false);
  const [revealedSelfPracticeIds, setRevealedSelfPracticeIds] = useState<Record<string, boolean>>(
    {}
  );
  const [generatingPractice, setGeneratingPractice] = useState<boolean>(false);
  const [practiceStatus, setPracticeStatus] = useState<string | null>(null);
  const [followupRetryStatus, setFollowupRetryStatus] = useState<RetryStatusInfo | null>(null);

  // Unlimited / Expandable Q&A & Filtering state
  const [qaDifficultyFilter, setQaDifficultyFilter] = useState<'ALL' | QuestionDifficulty>('ALL');
  const [qaTopicFilter, setQaTopicFilter] = useState<string>('ALL');
  const [expandingType, setExpandingType] = useState<
    'all' | '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement' | null
  >(null);
  const [expandBatchCounters, setExpandBatchCounters] = useState<Record<string, number>>({});

  // Voice TTS & SpeechSynthesis playback state
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>({
    id: null,
    state: 'idle',
    engine: null,
    message: '',
  });
  const [voiceInfo, setVoiceInfo] = useState<BrowserVoiceInfo | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => getActiveAudioMuted());
  const lastReadAloudRef = useRef<{ id: string; text: string } | null>(null);
  const playingAudioId =
    audioStatus.state === 'playing' || audioStatus.state === 'paused' ? audioStatus.id : null;
  const loadingAudioId = audioStatus.state === 'loading' ? audioStatus.id : null;

  // Follow-up Doubt Chat + Photo + Voice Recording state
  const [followupInput, setFollowupInput] = useState<string>('');
  const [followupImageDataUrl, setFollowupImageDataUrl] = useState<string | null>(null);
  const [followupLoading, setFollowupLoading] = useState<boolean>(false);
  const [followupError, setFollowupError] = useState<string | null>(null);
  const [followups, setFollowups] = useState<FollowupMessage[]>([]);
  const [qaHistory, setQaHistory] = useState<StudentQAHistoryItem[]>([]);
  const [recording, setRecording] = useState<boolean>(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const doubtInputRef = useRef<HTMLInputElement | null>(null);
  const doubtPhotoInputRef = useRef<HTMLInputElement | null>(null);

  // PDF Export Modal
  const [pdfModalOpen, setPdfModalOpen] = useState<boolean>(false);

  const activeChapterStorageId = chapterItem.linkedChapterId || chapterItem.id;

  const stopAudio = () => {
    stopAllAppAudio();
    setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
  };

  const toggleMuteAudio = () => {
    const nextMuted = setActiveAudioMuted(!isAudioMuted);
    setIsAudioMuted(nextMuted);
  };

  const scrollToLessonAnchor = (elementId: string, focusInput = false) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (focusInput) {
        window.setTimeout(() => {
          doubtInputRef.current?.focus({ preventScroll: true });
        }, 280);
      }
    });
  };

  const openVideoPresentation = (
    opts: {
      slideId?: string;
      sourceItemId?: string;
      sceneGroup?: 'all' | PresentationSceneGroup;
      subClass?: 'course' | 'qa';
      openPopUp?: boolean;
      autoPlay?: boolean;
      targetMode?: VideoClassMode;
    } = {}
  ) => {
    primeBrowserAudioPlayback();
    stopAudioForMode('recorded');
    stopAudioForMode('live');
    stopAudio();
    const resolvedMode: VideoClassMode =
      opts.targetMode ??
      (activeTab === 'live_video'
        ? 'live'
        : activeTab === 'recorded_video'
        ? 'recorded'
        : initialVideoMode);
    setVideoJumpRequest({
      slideId: opts.slideId,
      sourceItemId: opts.sourceItemId,
      sceneGroup: opts.sceneGroup,
      subClass: opts.subClass,
      openPopUp: opts.openPopUp,
      autoPlay: opts.autoPlay ?? true,
      nonce: Date.now(),
    });
    setActiveTab(resolvedMode === 'live' ? 'live_video' : 'recorded_video');
    scrollToLessonAnchor('lesson-video-stage');
  };

  useEffect(() => {
    return () => {
      stopAudioForMode('recorded');
      stopAudioForMode('live');
      stopAllAppAudio();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  useEffect(() => {
    setManualTranslateLang(null);
    setFollowups([]);
    setSelectedMcqAnswers({});
    setSelectedStmtAnswers({});
    setRevealedStmtIds({});
    setHintShownIds({});
    setRevealedSelfPracticeIds({});
    setPracticeStatus(null);
    setQaDifficultyFilter('ALL');
    setQaTopicFilter('ALL');
    setExpandingType(null);
    setExpandBatchCounters({});
    setVideoJumpRequest(null);
    setActiveTab(initialTab);
    setLesson((prev) => (prev && prev.chapterId === activeChapterStorageId ? prev : null));
    stopAudio();
  }, [chapterItem.id, activeChapterStorageId, initialTab]);

  useEffect(() => {
    let cancelled = false;
    void loadChapterQAHistory({
      chapterId: activeChapterStorageId,
      userId: auth.currentUser?.uid,
    }).then((items) => {
      if (!cancelled) setQaHistory(items);
    });
    return () => {
      cancelled = true;
    };
  }, [activeChapterStorageId, authToken]);

  useEffect(() => {
    setQaDifficultyFilter('ALL');
    setQaTopicFilter('ALL');
    stopAudio();

    let cancelled = false;
    const refreshVoice = () => {
      void inspectVoiceAvailability(effectiveLang).then((info) => {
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
  }, [effectiveLang]);

  const activateFallbackLesson = (targetLang: LanguageCode) => {
    const fallback = buildLocalFallbackTeachingLesson({
      chapterId: activeChapterStorageId,
      chapterTitle: chapterItem.title,
      briefOverview: chapterItem.briefOverview,
      subtopics: chapterItem.subtopics,
      track,
      classLabel,
      subjectName,
      language: targetLang,
      author: chapterItem.author,
      pageNumber: chapterItem.pageNumber,
      textbookTitle: chapterItem.textbookTitle,
    });
    setLesson(fallback);
    setLessonError(null);
    setLoadingLesson(false);
    setUsingFallbackLesson(false);
  };

  const doesLessonMatchLanguage = (
    target: AITeachingLesson | null,
    targetLang: LanguageCode
  ): boolean => {
    if (!target) return false;
    const raw = (target.languageName || '').trim().toLowerCase();
    if (!raw) return false;
    const meta = LANGUAGES.find((l) => l.code === targetLang);
    if (
      raw === targetLang.toLowerCase() ||
      raw === (meta?.name || '').toLowerCase() ||
      raw === (meta?.nativeName || '').toLowerCase()
    ) {
      return true;
    }
    if (targetLang === 'as') return raw.includes('assam') || raw.includes('অসমীয়া');
    if (targetLang === 'hi') return raw.includes('hindi') || raw.includes('हिन्दी');
    if (targetLang === 'bn') {
      return raw.includes('bangla') || raw.includes('bengali') || raw.includes('বাংলা');
    }
    if (targetLang === 'en') return raw.includes('english');
    return false;
  };

  const loadTeachingLesson = async (targetLang: LanguageCode, forceReload = false) => {
    if (isLocked) return;
    if (!chapterItem?.title || !subjectName) {
      setLessonError('Please select a valid subject and chapter from the Syllabus Index.');
      return;
    }

    const fallbackInput = {
      chapterId: activeChapterStorageId,
      chapterTitle: chapterItem.title,
      briefOverview: chapterItem.briefOverview,
      subtopics: chapterItem.subtopics,
      track,
      classLabel,
      subjectName,
      language: targetLang,
      author: chapterItem.author,
      pageNumber: chapterItem.pageNumber,
      textbookTitle: chapterItem.textbookTitle,
    };

    const cacheKey = `${chapterItem.id}::${targetLang}`;
    const reqSeq = ++lessonReqSeqRef.current;

    if (!forceReload) {
      const memCached = lessonCacheRef.current[cacheKey];
      if (memCached) {
        setLesson(hydrateTeachingLessonWithFallback(memCached, fallbackInput));
        setLessonError(null);
        setLessonRetryStatus(null);
        setLoadingLesson(false);
        setUsingFallbackLesson(false);
        return;
      }

      setLesson((prev) =>
        prev &&
        prev.chapterId === activeChapterStorageId &&
        doesLessonMatchLanguage(prev, targetLang)
          ? prev
          : null
      );

      const stored = await getCachedLessonFirst<AITeachingLesson>({
        board: track,
        classLevel: classLabel,
        subject: subjectName,
        chapter: activeChapterStorageId,
        language: targetLang,
        lessonKind: 'teaching',
      });
      if (lessonReqSeqRef.current !== reqSeq) return;
      if (stored?.lesson) {
        const hydrated = hydrateTeachingLessonWithFallback(stored.lesson, fallbackInput);
        lessonCacheRef.current[cacheKey] = hydrated;
        setLesson(hydrated);
        setLessonError(null);
        setLessonRetryStatus(null);
        setLoadingLesson(false);
        setUsingFallbackLesson(false);
        return;
      }

      try {
        const pregenRes = await fetch(
          `/api/voice/pregenerated-lesson?chapterId=${encodeURIComponent(activeChapterStorageId)}&language=${encodeURIComponent(targetLang)}`
        );
        if (lessonReqSeqRef.current !== reqSeq) return;
        if (pregenRes.ok) {
          const pregenJson = (await pregenRes.json()) as {
            ready?: boolean;
            lesson?: AITeachingLesson | null;
          };
          if (pregenJson.ready && pregenJson.lesson) {
            const hydrated = hydrateTeachingLessonWithFallback(pregenJson.lesson, fallbackInput);
            lessonCacheRef.current[cacheKey] = hydrated;
            void saveLessonToCacheAndFirestore({
              board: track,
              classLevel: classLabel,
              subject: subjectName,
              chapter: activeChapterStorageId,
              language: targetLang,
              lessonKind: 'teaching',
              lessonData: hydrated,
            });
            setLesson(hydrated);
            setLessonError(null);
            setLessonRetryStatus(null);
            setLoadingLesson(false);
            setUsingFallbackLesson(false);
            return;
          }
        }
      } catch {
        // fallback to AI generation below if pregenerated check fails
      }
    }

    setLoadingLesson(true);
    setLessonError(null);
    setLessonRetryStatus(null);
    setUsingFallbackLesson(false);

    let slowTimerId: number | null = null;
    if (!forceReload) {
      slowTimerId = window.setTimeout(() => {
        if (lessonReqSeqRef.current !== reqSeq) return;
        activateFallbackLesson(targetLang);
      }, 6500);
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const { ok, data } = await fetchAIWithRetry<{ lesson?: AITeachingLesson }>(
        '/api/ai/teach-chapter',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chapterId: activeChapterStorageId,
            chapterTitle: chapterItem.title,
            author: chapterItem.author || '',
            pageNumber: chapterItem.pageNumber,
            textbookTitle: chapterItem.textbookTitle || '',
            track,
            classLabel,
            subjectName,
            subtopics: chapterItem.subtopics,
            isFreeSample: chapterItem.isFreeSample,
            language: targetLang,
            forceRefresh: forceReload,
          }),
        },
        {
          language: targetLang,
          maxRetries: 1,
          silentRetryStatus: true,
        }
      );

      if (slowTimerId !== null) window.clearTimeout(slowTimerId);

      if (ok && data.lesson) {
        const hydratedLesson = hydrateTeachingLessonWithFallback(data.lesson, fallbackInput);
        lessonCacheRef.current[cacheKey] = hydratedLesson;
        void saveLessonToCacheAndFirestore({
          board: track,
          classLevel: classLabel,
          subject: subjectName,
          chapter: activeChapterStorageId,
          language: targetLang,
          lessonKind: 'teaching',
          lessonData: hydratedLesson,
        });
        if (lessonReqSeqRef.current !== reqSeq) return;
        setLesson(hydratedLesson);
        setUsingFallbackLesson(false);
      } else {
        if (lessonReqSeqRef.current !== reqSeq) return;
        activateFallbackLesson(targetLang);
      }
    } catch {
      if (slowTimerId !== null) window.clearTimeout(slowTimerId);
      if (lessonReqSeqRef.current === reqSeq) {
        activateFallbackLesson(targetLang);
      }
    } finally {
      if (slowTimerId !== null) window.clearTimeout(slowTimerId);
      if (lessonReqSeqRef.current === reqSeq) {
        setLessonRetryStatus(null);
        setLoadingLesson(false);
      }
    }
  };

  useEffect(() => {
    if (!isLocked) {
      void loadTeachingLesson(effectiveLang);
    } else {
      lessonReqSeqRef.current += 1;
      setLesson(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterItem.id, effectiveLang, isLocked]);

  const dedupeByStem = <T,>(items: T[], getStem: (item: T) => string): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of items) {
      const key = getStem(item).trim().toLowerCase().replace(/\s+/g, ' ');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  };

  const handleGeneratePracticeSet = async (focusTopic?: string) => {
    if (isLocked || generatingPractice) return;
    setGeneratingPractice(true);
    setPracticeStatus(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const { ok, data } = await fetchAIWithRetry<{
        mcqs?: AITeachingLesson['mcqs'];
        conceptQuestions?: AITeachingLesson['conceptQuestions'];
        statementQuestions?: AITeachingLesson['statementQuestions'];
      }>(
        '/api/ai/generate-practice-set',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chapterId: chapterItem.linkedChapterId || chapterItem.id,
            chapterTitle: chapterItem.title,
            author: chapterItem.author || '',
            track,
            classLabel,
            subjectName,
            subtopics: chapterItem.subtopics,
            focusTopic: focusTopic || '',
            isFreeSample: chapterItem.isFreeSample,
            language: effectiveLang,
          }),
        },
        {
          language: effectiveLang,
          maxRetries: 1,
          silentRetryStatus: true,
        }
      );

      if (!ok) {
        setPracticeStatus(data.error || 'Could not generate practice set.');
        return;
      }
      setLesson((prev) => {
        if (!prev) return prev;
        const updated: AITeachingLesson = {
          ...prev,
          presentationScenes: undefined,
          mcqs: dedupeByStem([...(data.mcqs || []), ...prev.mcqs], (m) => m.question),
          conceptQuestions: dedupeByStem(
            [...(data.conceptQuestions || []), ...(prev.conceptQuestions || [])],
            (c) => c.question
          ),
          statementQuestions: dedupeByStem(
            [...(data.statementQuestions || []), ...(prev.statementQuestions || [])],
            (s) => s.leadQuestion
          ),
        };
        lessonCacheRef.current[`${chapterItem.id}::${effectiveLang}`] = updated;
        void saveLessonToCacheAndFirestore({
          board: track,
          classLevel: classLabel,
          subject: subjectName,
          chapter: activeChapterStorageId,
          language: effectiveLang,
          lessonKind: 'teaching',
          lessonData: updated,
        });
        return updated;
      });
      setPracticeStatus(
        focusTopic
          ? `Fresh MCQs, Concept & Statement questions added for "${focusTopic}".`
          : 'Fresh MCQ, Concept-Based & Statement-Based practice set added!'
      );
      if (activeTab === '2m' || activeTab === '3m' || activeTab === '4m') {
        setActiveTab('mcq');
      }
    } catch {
      setPracticeStatus('Network error generating practice set.');
    } finally {
      setGeneratingPractice(false);
    }
  };

  const handleExpandQuestions = async (
    targetType: '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement' | 'all'
  ) => {
    if (isLocked || expandingType || !lesson) return;
    setExpandingType(targetType);
    setPracticeStatus(null);
    const nextBatch = (expandBatchCounters[targetType] || 0) + 1;

    const existingPool: string[] = [];
    if (targetType === '2m' || targetType === 'all') {
      lesson.qa2Marks.forEach((q) => existingPool.push(q.question));
    }
    if (targetType === '3m' || targetType === 'all') {
      lesson.qa3Marks.forEach((q) => existingPool.push(q.question));
    }
    if (targetType === '4m' || targetType === 'all') {
      lesson.qa4Marks.forEach((q) => existingPool.push(q.question));
    }
    if (targetType === 'mcq' || targetType === 'all') {
      lesson.mcqs.forEach((q) => existingPool.push(q.question));
    }
    if (targetType === 'concept' || targetType === 'all') {
      lesson.conceptQuestions.forEach((q) => existingPool.push(q.question));
    }
    if (targetType === 'statement' || targetType === 'all') {
      lesson.statementQuestions.forEach((q) => existingPool.push(q.leadQuestion));
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const { ok, data } = await fetchAIWithRetry<{
        qa2Marks?: AITeachingLesson['qa2Marks'];
        qa3Marks?: AITeachingLesson['qa3Marks'];
        qa4Marks?: AITeachingLesson['qa4Marks'];
        mcqs?: AITeachingLesson['mcqs'];
        conceptQuestions?: AITeachingLesson['conceptQuestions'];
        statementQuestions?: AITeachingLesson['statementQuestions'];
      }>(
        '/api/ai/expand-qa',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chapterId: chapterItem.linkedChapterId || chapterItem.id,
            chapterTitle: chapterItem.title,
            track,
            classLabel,
            subjectName,
            subtopics: chapterItem.subtopics,
            questionType: targetType,
            difficulty: qaDifficultyFilter === 'ALL' ? 'Mixed' : qaDifficultyFilter,
            focusTopic: qaTopicFilter === 'ALL' ? '' : qaTopicFilter,
            existingQuestions: existingPool.slice(-30),
            batchNumber: nextBatch,
            isFreeSample: chapterItem.isFreeSample,
            language: effectiveLang,
          }),
        },
        {
          language: effectiveLang,
          maxRetries: 1,
          silentRetryStatus: true,
        }
      );

      if (!ok) {
        setPracticeStatus(data.error || 'Could not load more Board Exam questions.');
        return;
      }

      setExpandBatchCounters((prev) => ({ ...prev, [targetType]: nextBatch }));
      setLesson((prev) => {
        if (!prev) return prev;
        const updated: AITeachingLesson = {
          ...prev,
          presentationScenes: undefined,
          qa2Marks: dedupeByStem([...prev.qa2Marks, ...(data.qa2Marks || [])], (q) => q.question),
          qa3Marks: dedupeByStem([...prev.qa3Marks, ...(data.qa3Marks || [])], (q) => q.question),
          qa4Marks: dedupeByStem([...prev.qa4Marks, ...(data.qa4Marks || [])], (q) => q.question),
          mcqs: dedupeByStem([...prev.mcqs, ...(data.mcqs || [])], (m) => m.question),
          conceptQuestions: dedupeByStem(
            [...prev.conceptQuestions, ...(data.conceptQuestions || [])],
            (c) => c.question
          ),
          statementQuestions: dedupeByStem(
            [...prev.statementQuestions, ...(data.statementQuestions || [])],
            (s) => s.leadQuestion
          ),
        };
        lessonCacheRef.current[`${chapterItem.id}::${effectiveLang}`] = updated;
        void saveLessonToCacheAndFirestore({
          board: track,
          classLevel: classLabel,
          subject: subjectName,
          chapter: activeChapterStorageId,
          language: effectiveLang,
          lessonKind: 'teaching',
          lessonData: updated,
        });
        return updated;
      });

      const addedCount =
        (data.qa2Marks?.length || 0) +
        (data.qa3Marks?.length || 0) +
        (data.qa4Marks?.length || 0) +
        (data.mcqs?.length || 0) +
        (data.conceptQuestions?.length || 0) +
        (data.statementQuestions?.length || 0);

      setPracticeStatus(
        addedCount > 0
          ? `Added ${addedCount} fresh non-repetitive Board Exam questions (Batch #${nextBatch}).`
          : 'Loaded fresh Board Exam question check.'
      );
    } catch {
      setPracticeStatus('Network error loading more questions. Please retry.');
    } finally {
      setExpandingType(null);
    }
  };

  const handleReadAloud = (id: string, text: string, forceRestart = false) => {
    if (
      !forceRestart &&
      audioStatus.id === id &&
      (audioStatus.state === 'playing' || audioStatus.state === 'loading')
    ) {
      pauseActiveAudio();
      return;
    }
    if (!forceRestart && audioStatus.id === id && audioStatus.state === 'paused') {
      primeBrowserAudioPlayback();
      void resumeActiveAudio();
      return;
    }
    lastReadAloudRef.current = { id, text };
    void playTextAudio({
      id,
      text,
      language: effectiveLang,
      trackMode: 'lesson',
      subject: subjectName,
      teacherName: 'Amar Sapon Voice Narrator',
      voiceGender: 'female',
      forceRestart,
      instantFallbackOnColdCache: false,
      allowCaptionSyncFallback: true,
      onStatus: (snap) => {
        setAudioStatus(snap);
        if (typeof snap.isMuted === 'boolean') {
          setIsAudioMuted(snap.isMuted);
        }
      },
    });
  };

  const handleToggleHistoryBookmark = async (item: StudentQAHistoryItem) => {
    const nextBookmarked = !item.bookmarked;
    const updated = await updateStudentQABookmark(item, nextBookmarked);
    setQaHistory((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    const isAlreadyInSaved = savedQAs.some((s) => s.id === item.id);
    if (nextBookmarked !== isAlreadyInSaved) {
      onToggleSaveQA({
        id: item.id,
        chapterId: chapterItem.id,
        chapterTitle: item.chapter || chapterItem.title,
        track,
        marks: 2,
        question: item.question,
        answer: item.answer,
        savedAt: item.createdAt,
      });
    }
  };

  const handleFollowupPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10_000_000) {
      setFollowupError('Please upload an image under 10 MB.');
      return;
    }
    try {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFollowupImageDataUrl(reader.result);
          setFollowupError(null);
        }
      };
      reader.readAsDataURL(file);
    } catch {
      setFollowupError('Could not read the selected photo.');
    }
  };

  const submitFollowup = async (
    questionText: string,
    audioDataUrl?: string,
    imageOverrideUrl?: string
  ) => {
    const activeImage = imageOverrideUrl ?? followupImageDataUrl ?? undefined;
    if ((!questionText.trim() && !audioDataUrl && !activeImage) || followupLoading) return;
    if (audioStatus.state === 'playing') {
      pauseActiveAudio();
    }
    setFollowupLoading(true);
    setFollowupError(null);
    const optimisticText =
      questionText.trim() ||
      (activeImage ? 'Photo question uploaded...' : 'Voice question recorded...');
    const studentMsgId = `stu-${Date.now()}`;
    setFollowups([{ id: studentMsgId, role: 'student', text: optimisticText }]);
    setFollowupInput('');
    setFollowupImageDataUrl(null);

    try {
      if (activeImage) {
        const imgRes = await solveStudioImageDoubt({
          track,
          language: effectiveLang,
          promptText: questionText.trim(),
          slideContext: lesson?.chapterTitle || chapterItem.title,
          imageDataUrl: activeImage,
          audioDataUrl,
          authToken,
        });
        if (!imgRes) {
          setFollowupError('Could not get teacher reply for this photo.');
          setFollowups([]);
          return;
        }
        setFollowups([]);
        const saved = await saveStudentQAEntry({
          userId: auth.currentUser?.uid,
          board: track,
          classLevel: classLabel,
          subject: subjectName,
          chapter: lesson?.chapterTitle || chapterItem.title,
          chapterId: activeChapterStorageId,
          language: effectiveLang,
          question: imgRes.transcribedVoice?.trim() || questionText.trim() || 'Photo question',
          answer: imgRes.reply,
          mode: audioDataUrl ? 'voice' : 'text',
          teacherName: 'আমাৰ সপোন · Classroom Mentor',
        });
        setQaHistory((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
        return;
      }

      const { ok, data } = await fetchAIWithRetry<{
        transcribedVoice?: string;
        reply?: string;
      }>(
        '/api/ai/teach-followup',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chapterTitle: lesson?.chapterTitle || chapterItem.title,
            subjectName,
            track,
            classLabel,
            language: effectiveLang,
            question: questionText.trim(),
            audioDataUrl,
          }),
        },
        {
          language: effectiveLang,
          maxRetries: 1,
          silentRetryStatus: true,
        }
      );
      if (!ok) {
        setFollowupError(data.error || 'Could not get doubt solution.');
        setFollowups([]);
      } else {
        const finalQuestion =
          data.transcribedVoice?.trim() || questionText.trim() || 'Voice question';
        const finalAnswer =
          data.reply || 'Let us review that concept again step by step.';
        setFollowups([]);
        const saved = await saveStudentQAEntry({
          userId: auth.currentUser?.uid,
          board: track,
          classLevel: classLabel,
          subject: subjectName,
          chapter: lesson?.chapterTitle || chapterItem.title,
          chapterId: activeChapterStorageId,
          language: effectiveLang,
          question: finalQuestion,
          answer: finalAnswer,
          mode: audioDataUrl ? 'voice' : 'text',
          teacherName: 'আমাৰ সপোন · Classroom Mentor',
        });
        setQaHistory((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
      }
    } catch {
      setFollowupError('Network error while asking AI teacher.');
      setFollowups([]);
    } finally {
      setFollowupRetryStatus(null);
      setFollowupLoading(false);
    }
  };

  const toggleVoiceRecording = async () => {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }
    if (audioStatus.state === 'playing') {
      pauseActiveAudio();
    }
    setFollowupError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl) {
            void submitFollowup('', dataUrl);
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setFollowupError('Microphone access was denied or unavailable on this device.');
    }
  };

  const topicChecklist = useMemo(() => {
    if (linkedChapter && linkedChapter.topics.length > 0) {
      return linkedChapter.topics.map((t) => ({
        id: t.id,
        title: t.title,
        subtitle: `${t.estimatedMinutes} min`,
      }));
    }
    return chapterItem.subtopics.map((sub, idx) => ({
      id: `${chapterItem.id}::sub::${idx}`,
      title: sub,
      subtitle: 'Core subtopic',
    }));
  }, [linkedChapter, chapterItem]);

  const lessonPdfSpec = useMemo(() => {
    if (!lesson) return null;
    return buildLessonPdfSpec(
      lesson,
      TRACK_META[track].shortLabel,
      classLabel,
      subjectName,
      qaHistory
    );
  }, [lesson, track, classLabel, subjectName, qaHistory]);

  const availableTopics = useMemo(() => {
    const set = new Set<string>(chapterItem.subtopics || []);
    if (lesson) {
      lesson.qa2Marks.forEach((q) => q.topicTag && set.add(q.topicTag));
      lesson.qa3Marks.forEach((q) => q.topicTag && set.add(q.topicTag));
      lesson.qa4Marks.forEach((q) => q.topicTag && set.add(q.topicTag));
      lesson.mcqs.forEach((q) => q.topicTag && set.add(q.topicTag));
      lesson.conceptQuestions.forEach((q) => q.topicTag && set.add(q.topicTag));
      lesson.statementQuestions.forEach((q) => q.topicTag && set.add(q.topicTag));
    }
    return Array.from(set).filter(Boolean);
  }, [chapterItem.subtopics, lesson]);

  const matchesQAFilters = (difficulty?: QuestionDifficulty, topicTag?: string): boolean => {
    if (qaDifficultyFilter !== 'ALL' && (difficulty || 'Medium') !== qaDifficultyFilter) {
      return false;
    }
    if (qaTopicFilter !== 'ALL') {
      const normalizedTopic = (topicTag || '').toLowerCase();
      const target = qaTopicFilter.toLowerCase();
      if (!normalizedTopic.includes(target) && !target.includes(normalizedTopic)) {
        return false;
      }
    }
    return true;
  };

  const renderQAFilterAndExpandBar = (
    targetType: '2m' | '3m' | '4m' | 'mcq' | 'concept' | 'statement',
    totalCount: number,
    filteredCount: number,
    label: string,
    position: 'top' | 'bottom'
  ) => {
    if (position === 'top') {
      return (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
              <span>Difficulty:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'Easy', 'Medium', 'Board-Hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setQaDifficultyFilter(diff)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    qaDifficultyFilter === diff
                      ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {diff === 'ALL' ? 'All Levels' : diff}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {availableTopics.length > 0 && (
              <select
                aria-label="Filter questions by topic"
                value={qaTopicFilter}
                onChange={(e) => setQaTopicFilter(e.target.value)}
                className="max-w-[220px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="ALL">All Subtopics ({availableTopics.length})</option>
                {availableTopics.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>
            )}
            {(targetType === '2m' ||
              targetType === '3m' ||
              targetType === '4m' ||
              targetType === 'concept') && (
              <button
                type="button"
                onClick={() => {
                  setSelfPracticeMode((prev) => !prev);
                  setRevealedSelfPracticeIds({});
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  selfPracticeMode
                    ? 'border-[#0D9488] bg-[#0D9488] text-white'
                    : 'border-teal-200 bg-teal-50/70 text-[#0F766E] hover:bg-teal-100/70 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300'
                }`}
              >
                {selfPracticeMode ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>
                  {selfPracticeMode
                    ? (CARD_LOCALE_COPY[effectiveLang] || CARD_LOCALE_COPY.en).selfPracticeToggleOn
                    : (CARD_LOCALE_COPY[effectiveLang] || CARD_LOCALE_COPY.en)
                        .selfPracticeToggleOff}
                </span>
              </button>
            )}
            <span className="tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
              Showing {filteredCount}/{totalCount}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/30">
        <div>
          <p className="text-xs font-bold text-[#1E3A8A] dark:text-blue-300">
            Unlimited {label} Practice Bank · <span className="tabular-nums">{totalCount}</span> Loaded
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Need more non-repetitive Board Exam questions? Generate fresh batches on demand.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(qaDifficultyFilter !== 'ALL' || qaTopicFilter !== 'ALL') && filteredCount === 0 && (
            <button
              type="button"
              onClick={() => {
                setQaDifficultyFilter('ALL');
                setQaTopicFilter('ALL');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Reset Filters
            </button>
          )}
          <button
            type="button"
            disabled={Boolean(expandingType)}
            onClick={() => void handleExpandQuestions(targetType)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {expandingType === targetType ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <PlusCircle className="h-3.5 w-3.5" />
            )}
            <span>
              {expandingType === targetType
                ? `Generating More ${label}...`
                : `Load More / Generate More ${label}`}
            </span>
          </button>
        </div>
      </div>
    );
  };

  const renderQAList = (
    items: AITeachingQA[],
    marksLabel: string,
    targetType: '2m' | '3m' | '4m'
  ) => {
    const filteredItems = items.filter((item) =>
      matchesQAFilters(item.difficulty, item.topicTag)
    );
    return (
      <div className="space-y-5">
        {renderQAFilterAndExpandBar(
          targetType,
          items.length,
          filteredItems.length,
          `${marksLabel} Q&As`,
          'top'
        )}

        {filteredItems.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/70 bg-teal-50/40 px-4 py-2.5 dark:border-teal-900/60 dark:bg-teal-950/20">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {marksLabel} Exam Answers · Structured Video Slides ({filteredItems.length})
            </span>
            <button
              type="button"
              onClick={() =>
                openVideoPresentation({
                  sceneGroup: 'marks_qa',
                  sourceItemId: `qa-${filteredItems[0].id}`,
                })
              }
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
            >
              <Video className="h-3.5 w-3.5" />
              <span>Play {marksLabel} as Video</span>
            </button>
          </div>
        )}

        {lesson?.boardExamTips && lesson.boardExamTips.length > 0 && (
          <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-900 dark:bg-teal-950/30">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488] dark:text-teal-300">
              100% Board Marks Answer-Writing Checklist ({marksLabel})
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-700 dark:text-slate-300">
              {lesson.boardExamTips.map((tip, tIdx) => (
                <li key={tIdx}>{tip}</li>
              ))}
            </ul>
          </div>
        )}

        {filteredItems.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
            No {marksLabel} questions match the current filter. Click &ldquo;Load More / Generate More&rdquo; below to create fresh questions for this filter, or reset filters.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredItems.map((item, idx) => {
              const isSaved = savedQAs.some((s) => s.id === item.id);
              const audioId = `qa-${item.id}`;
              const fullAnswerForSave = [
                item.answer,
                item.conclusion ? `Conclusion: ${item.conclusion}` : '',
                item.examTip ? `100% Marks Tip: ${item.examTip}` : '',
              ]
                .filter(Boolean)
                .join('\n\n');
              const speechText = [
                item.question,
                item.answer,
                item.conclusion ? `Conclusion: ${item.conclusion}` : '',
                item.examTip ? `Exam writing tip: ${item.examTip}` : '',
              ]
                .filter(Boolean)
                .join('. ');

              return (
                <article key={item.id} className="py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-400">
                      অনুশীলনী · {item.marks} Marks · Question {idx + 1}
                      {item.difficulty ? ` · ${item.difficulty}` : ''}
                      {item.topicTag ? ` · ${item.topicTag}` : ''}
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          openVideoPresentation({
                            sourceItemId: audioId,
                            sceneGroup: 'marks_qa',
                          })
                        }
                        className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-300"
                      >
                        <Video className="h-3.5 w-3.5" />
                        <span>Play as Video</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReadAloud(audioId, speechText)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-800 dark:text-slate-400 dark:hover:text-indigo-300"
                      >
                      {loadingAudioId === audioId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : playingAudioId === audioId ? (
                        <Square className="h-3 w-3 fill-current" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>{playingAudioId === audioId ? ui.stopAudio : 'Listen'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onToggleSaveQA({
                          id: item.id,
                          chapterId: chapterItem.id,
                          chapterTitle: chapterItem.title,
                          track,
                          marks: item.marks,
                          question: item.question,
                          answer: fullAnswerForSave,
                          savedAt: new Date().toISOString(),
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-800 dark:text-slate-400 dark:hover:text-indigo-300"
                    >
                      {isSaved ? (
                        <>
                          <BookmarkCheck className="h-3.5 w-3.5 text-indigo-800 dark:text-indigo-400" />
                          <span>Saved</span>
                        </>
                      ) : (
                        <>
                          <Bookmark className="h-3.5 w-3.5" />
                          <span>Save</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <h4 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                  {item.question}
                </h4>
                {selfPracticeMode && !revealedSelfPracticeIds[item.id] ? (
                  <div className="mt-3 space-y-2.5">
                    <AnswerLogicCard
                      answerLogic={item.answerLogic}
                      language={effectiveLang}
                      clueOnly
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedSelfPracticeIds((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>
                        {(CARD_LOCALE_COPY[effectiveLang] || CARD_LOCALE_COPY.en).revealAnswerBtn}
                      </span>
                    </button>
                  </div>
                ) : (
                  <>
                    {selfPracticeMode && (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedSelfPracticeIds((prev) => ({
                              ...prev,
                              [item.id]: false,
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          <span>
                            {
                              (CARD_LOCALE_COPY[effectiveLang] || CARD_LOCALE_COPY.en)
                                .hideAnswerBtn
                            }
                          </span>
                        </button>
                      </div>
                    )}
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {item.answer}
                    </p>

                    {item.conclusion && (
                      <p className="mt-3 rounded-lg border border-indigo-200/80 bg-indigo-50/50 px-3.5 py-2 text-xs leading-relaxed text-slate-800 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:text-slate-200">
                        <strong className="text-[#1E3A8A] dark:text-blue-300">
                          Concluding Summary Line:
                        </strong>{' '}
                        {item.conclusion}
                      </p>
                    )}

                    {item.keyPoints.length > 0 && (
                      <div className="mt-3">
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          Marking Scheme Key Points:
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
                          {item.keyPoints.map((pt, pIdx) => (
                            <li key={pIdx}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.examTip && (
                      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs leading-relaxed text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200">
                        <strong className="text-[#D97706] dark:text-amber-300">
                          100% Marks Writing Tip:
                        </strong>{' '}
                        {item.examTip}
                      </p>
                    )}

                    <MathStepsCard mathSteps={item.mathSteps} language={effectiveLang} />
                    <AnswerLogicCard answerLogic={item.answerLogic} language={effectiveLang} />
                  </>
                )}
                </article>
              );
            })}
          </div>
        )}

        {renderQAFilterAndExpandBar(
          targetType,
          items.length,
          filteredItems.length,
          `${marksLabel} Q&As`,
          'bottom'
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Classroom Header Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start dark:border-slate-800">
          <div>
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onBackToIndex();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] hover:underline dark:text-blue-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{ui.backToIndex}</span>
            </button>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {TRACK_META[track].shortLabel} · {classLabel} · {subjectName} · Chapter{' '}
              <span className="tabular-nums">{chapterItem.chapterNumber}</span>
              {chapterItem.pageNumber !== undefined && (
                <>
                  {' '}
                  · <span className="tabular-nums">p. {chapterItem.pageNumber}</span>
                </>
              )}
              {' '}·{' '}
              <span
                className={`font-semibold ${
                  chapterItem.isFreeSample
                    ? 'text-[#059669] dark:text-emerald-400'
                    : 'text-[#D97706] dark:text-amber-400'
                }`}
              >
                {chapterItem.isFreeSample ? 'Free Sample' : 'Pro Chapter'}
              </span>
            </p>
            <h3 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
              {lesson?.chapterTitle || chapterItem.title}
              {chapterItem.author && (
                <span className="ml-2 text-base font-normal text-slate-600 dark:text-slate-400">
                  — {chapterItem.author}
                </span>
              )}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Instant Medium Switcher inside AI Lesson Viewer */}
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800">
              <Globe className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {ui.mediumLabel}:
              </span>
              <select
                aria-label="Select lesson medium"
                value={effectiveLang}
                onChange={(e) => {
                  const nextLang = e.target.value as LanguageCode;
                  stopAudio();
                  if (onLanguageChange) {
                    onLanguageChange(nextLang);
                  }
                  if (!autoTranslateAI) {
                    setManualTranslateLang(nextLang);
                  } else {
                    setManualTranslateLang(null);
                  }
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none dark:text-slate-100"
              >
                {LANGUAGES.map((lang) => (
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

            {!autoTranslateAI && language !== effectiveLang && !isLocked && (
              <button
                type="button"
                onClick={() => setManualTranslateLang(language)}
                disabled={loadingLesson}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Languages className="h-3.5 w-3.5" />
                <span>{ui.translateNow}</span>
              </button>
            )}

            {lesson && !isLocked && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    stopAudioForMode('live');
                    stopAudio();
                    setActiveTab('recorded_video');
                  }}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    activeTab === 'recorded_video'
                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white hover:bg-[#1D4ED8]'
                      : 'border-blue-300/60 bg-blue-50 text-[#1E3A8A] hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200'
                  }`}
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>Video Class</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopAudioForMode('recorded');
                    stopAudio();
                    setActiveTab('live_video');
                  }}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    activeTab === 'live_video'
                      ? 'border-[#0D9488] bg-[#0D9488] text-white hover:bg-[#059669]'
                      : 'border-[#0D9488]/30 bg-[#0D9488]/10 text-[#0D9488] hover:bg-[#0D9488]/15 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5" />
                  <span>Live Class</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleGeneratePracticeSet()}
                  disabled={generatingPractice}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {generatingPractice ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                  )}
                  <span>{generatingPractice ? 'Generating...' : ui.generatePracticeSet}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => (isLocked ? onUpgradeClick() : setPdfModalOpen(true))}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isLocked ? <Lock className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
              <span>{isLocked ? 'Upgrade to Unlock' : ui.exportPdf}</span>
            </button>
          </div>
        </div>

        {/* Active Audio Player Status & Medium Voice Readiness Bar */}
        {audioStatus.state !== 'idle' ? (
          <div
            role="status"
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
              audioStatus.state === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200'
                : audioStatus.nativeVoiceMissing || audioStatus.usedFallbackVoice
                  ? 'border-amber-200 bg-amber-50/85 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-indigo-200 bg-indigo-50/80 text-indigo-950 dark:border-indigo-800/80 dark:bg-indigo-950/50 dark:text-indigo-100'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 font-medium">
              {audioStatus.state === 'loading' ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-700 dark:text-indigo-300" />
              ) : audioStatus.state === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : isAudioMuted ? (
                <VolumeX className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <Volume2 className="h-4 w-4 shrink-0 text-indigo-700 dark:text-indigo-300" />
              )}
              <span>
                {audioStatus.message}
                {isAudioMuted ? ' (Muted)' : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(audioStatus.state === 'playing' || audioStatus.state === 'paused') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (audioStatus.state === 'paused') {
                        primeBrowserAudioPlayback();
                        void resumeActiveAudio();
                      } else {
                        pauseActiveAudio();
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-300 bg-white px-2.5 py-1 font-semibold text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-200 dark:hover:bg-slate-800"
                  >
                    {audioStatus.state === 'paused' ? (
                      <>
                        <Play className="h-3 w-3" />
                        <span>Resume</span>
                      </>
                    ) : (
                      <>
                        <Pause className="h-3 w-3" />
                        <span>Pause</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={toggleMuteAudio}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-semibold ${
                      isAudioMuted
                        ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isAudioMuted ? (
                      <>
                        <Volume2 className="h-3 w-3" />
                        <span>Unmute</span>
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3 w-3" />
                        <span>Mute</span>
                      </>
                    )}
                  </button>
                </>
              )}

              {lastReadAloudRef.current && audioStatus.state !== 'loading' && (
                <button
                  type="button"
                  onClick={() => {
                    if (lastReadAloudRef.current) {
                      handleReadAloud(
                        lastReadAloudRef.current.id,
                        lastReadAloudRef.current.text,
                        true
                      );
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold ${
                    audioStatus.state === 'error'
                      ? 'bg-[#1E3A8A] text-white hover:bg-[#1D4ED8] dark:bg-blue-600'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {audioStatus.state === 'error' ? (
                    <>
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry Audio</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3 w-3" />
                      <span>Replay</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={stopAudio}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>{audioStatus.state === 'error' ? 'Dismiss' : 'Stop'}</span>
              </button>
            </div>
          </div>
        ) : (
          !isLocked &&
          activeTab !== 'recorded_video' &&
          activeTab !== 'live_video' &&
          voiceInfo && (
            <div
              role="status"
              className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
                voiceInfo.matchType === 'missing'
                  ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A] dark:text-blue-400" />
                <span>
                  <strong className="font-semibold">
                    {ui.mediumLabel}:{' '}
                    {LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName}
                  </strong>
                  <span> · {voiceInfo.statusNote}</span>
                </span>
              </div>
            </div>
          )
        )}

        {/* Sticky Compact Quick-Jump Section Navigation */}
        {lesson && !isLocked && (
          <nav
            aria-label="Lesson section quick navigation"
            className="no-print sticky top-[57px] z-30 mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200/95 bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur-md sm:top-[61px] sm:px-3 dark:border-slate-800 dark:bg-slate-900/95"
          >
            {/* Scrollable Quick-Jump Section Buttons */}
            <div className="horizontal-scroll-strip flex min-w-0 flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  openVideoPresentation({
                    subClass: 'course',
                    sceneGroup: 'all',
                    autoPlay: false,
                    targetMode: 'recorded',
                  })
                }
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'recorded_video' && videoJumpRequest?.subClass !== 'qa'
                    ? 'bg-[#1E3A8A] text-white'
                    : 'border border-blue-300/60 bg-blue-50 text-[#1E3A8A] hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200'
                }`}
              >
                <Video className="h-3 w-3" />
                <span>Course Video</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openVideoPresentation({
                    subClass: 'qa',
                    sceneGroup: 'all',
                    autoPlay: false,
                    targetMode: 'recorded',
                  })
                }
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'recorded_video' && videoJumpRequest?.subClass === 'qa'
                    ? 'bg-[#0D9488] text-white'
                    : 'border border-teal-300/60 bg-teal-50 text-[#0D9488] hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                }`}
              >
                <Video className="h-3 w-3" />
                <span>Q&amp;A Video</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openVideoPresentation({ sceneGroup: 'all', autoPlay: false, targetMode: 'live' })
                }
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'live_video'
                    ? 'bg-[#0D9488] text-white'
                    : 'border border-[#0D9488]/30 bg-[#0D9488]/10 text-[#0D9488] hover:bg-[#0D9488]/15 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300'
                }`}
              >
                <Radio className="h-3 w-3" />
                <span>Live Class</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openVideoPresentation({
                    subClass: 'course',
                    sceneGroup: 'explanation',
                    openPopUp: true,
                    autoPlay: false,
                  })
                }
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 py-1 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-blue-200"
              >
                <BookOpen className="h-3 w-3" />
                <span>Course Pop-Up</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openVideoPresentation({
                    subClass: 'qa',
                    sceneGroup: 'practice_demo',
                    openPopUp: true,
                    autoPlay: true,
                  })
                }
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-amber-300/80 bg-amber-50/90 px-2.5 py-1 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200"
              >
                <Play className="h-3 w-3" />
                <span>Q&amp;A Pop-Up</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToLessonAnchor('lesson-checklist-section')}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Checklist
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeTab === 'recorded_video' || activeTab === 'live_video') stopAudio();
                  setActiveTab('mcq');
                  scrollToLessonAnchor('lesson-content-anchor');
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'mcq'
                    ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                MCQs
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeTab === 'recorded_video' || activeTab === 'live_video') stopAudio();
                  setActiveTab('mock_test');
                  scrollToLessonAnchor('lesson-content-anchor');
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === 'mock_test'
                    ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                Timed Mock
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeTab === 'recorded_video' || activeTab === 'live_video') stopAudio();
                  if (activeTab !== '2m' && activeTab !== '3m' && activeTab !== '4m') {
                    setActiveTab('2m');
                  }
                  scrollToLessonAnchor('lesson-content-anchor');
                }}
                className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  activeTab === '2m' || activeTab === '3m' || activeTab === '4m'
                    ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                2/3/4 Marks
              </button>
              <button
                type="button"
                onClick={() => scrollToLessonAnchor('lesson-doubt-box', true)}
                className="whitespace-nowrap shrink-0 rounded-lg border border-[#0D9488]/30 bg-[#0D9488]/10 px-2.5 py-1 text-xs font-semibold text-[#0D9488] hover:bg-[#0D9488]/15 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
              >
                Q&amp;A / Doubt
              </button>
              <button
                type="button"
                onClick={() => setPdfModalOpen(true)}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                PDF
              </button>
            </div>
          </nav>
        )}

        {/* Locked State for Paid Chapters on Free Plan */}
        {isLocked ? (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-950/60">
            <Lock className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400" />
            <h4 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
              Upgrade to Unlock Full AI Classroom &amp; Practice PDFs
            </h4>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
              Chapters 1–2 are available as Free Samples. Unlock all chapters of {subjectName} ({classLabel}) with interactive AI teaching, MCQs, Concept &amp; Statement questions, 2/3/4 Marks Q&amp;As, and printable PDFs.
            </p>
            <button
              type="button"
              onClick={onUpgradeClick}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Upgrade to Unlock
            </button>
          </div>
        ) : (activeTab === 'recorded_video' || activeTab === 'live_video') &&
          !loadingLesson &&
          !lessonError &&
          lesson ? (
          <div className="mt-5 space-y-6">
            {/* Classroom Tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-800/80">
              {(
                [
                  ['recorded_video', 'Video Class'],
                  ['live_video', 'Live Class'],
                  ...(isEnglishSubject ? ([['bilingual', 'Bilingual Mode']] as const) : []),
                  ['vocab', `${ui.wordMeaningsTab} (${lesson.wordMeanings?.length || 0})`],
                  ['mcq', `${ui.mcqPractice} (${lesson.mcqs.length})`],
                  ['mock_test', 'Timed Mock Test'],
                  ['concept', `${ui.conceptQuestionsTab} (${lesson.conceptQuestions.length})`],
                  ['statement', `${ui.statementQuestionsTab} (${lesson.statementQuestions.length})`],
                  ['2m', `${ui.qa2Marks} (${lesson.qa2Marks.length})`],
                  ['3m', `${ui.qa3Marks} (${lesson.qa3Marks.length})`],
                  ['4m', `${ui.qa4Marks} (${lesson.qa4Marks.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    stopAudio();
                    setActiveTab(key);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === key
                      ? key === 'live_video'
                        ? 'bg-[#0D9488] text-white shadow-xs dark:bg-teal-600'
                        : 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div id="lesson-video-stage" className="scroll-mt-32">
              {activeTab === 'recorded_video' ? (
                <ErrorBoundary
                  key={`ws-err-recorded-${lesson.chapterId}-${effectiveLang}`}
                  compact
                  title="Recorded Video Class encountered an issue"
                  onReset={() => stopAudioForMode('recorded')}
                >
                  <RecordedVideoSection
                    key={`ws-recorded-${lesson.chapterId}-${effectiveLang}`}
                    lesson={lesson}
                    chapterMeta={{
                      chapterNumber: chapterItem.chapterNumber,
                      author: chapterItem.author,
                      pageNumber: chapterItem.pageNumber,
                      textbookTitle: chapterItem.textbookTitle,
                    }}
                    topicChecklist={topicChecklist}
                    completedTopicIds={completedTopicIds}
                    onToggleTopic={onToggleTopic}
                    cacheMeta={{
                      board: track,
                      classLevel: classLabel,
                      subject: subjectName,
                      chapterKey: activeChapterStorageId,
                    }}
                    jumpRequest={videoJumpRequest}
                    language={effectiveLang}
                    onLanguageChange={(nextLang) => {
                      stopAudio();
                      onLanguageChange?.(nextLang);
                      if (!autoTranslateAI) {
                        setManualTranslateLang(nextLang);
                      } else {
                        setManualTranslateLang(null);
                      }
                    }}
                    onSwitchToLive={() => {
                      stopAudioForMode('recorded');
                      stopAudio();
                      setActiveTab('live_video');
                    }}
                    showModeHeaderBadge
                  />
                </ErrorBoundary>
              ) : (
                <ErrorBoundary
                  key={`ws-err-live-${lesson.chapterId}-${effectiveLang}`}
                  compact
                  title="Live Class encountered an issue"
                  onReset={() => stopAudioForMode('live')}
                >
                  <LiveVideoSection
                    key={`ws-live-${lesson.chapterId}-${effectiveLang}`}
                    lesson={lesson}
                    chapterMeta={{
                      chapterNumber: chapterItem.chapterNumber,
                      author: chapterItem.author,
                      pageNumber: chapterItem.pageNumber,
                      textbookTitle: chapterItem.textbookTitle,
                    }}
                    topicChecklist={topicChecklist}
                    completedTopicIds={completedTopicIds}
                    onToggleTopic={onToggleTopic}
                    cacheMeta={{
                      board: track,
                      classLevel: classLabel,
                      subject: subjectName,
                      chapterKey: activeChapterStorageId,
                    }}
                    jumpRequest={videoJumpRequest}
                    language={effectiveLang}
                    onLanguageChange={(nextLang) => {
                      stopAudio();
                      onLanguageChange?.(nextLang);
                      if (!autoTranslateAI) {
                        setManualTranslateLang(nextLang);
                      } else {
                        setManualTranslateLang(null);
                      }
                    }}
                    onSwitchToRecorded={() => {
                      stopAudioForMode('live');
                      stopAudio();
                      setActiveTab('recorded_video');
                    }}
                    showModeHeaderBadge
                    authToken={authToken}
                    onAskLiveDoubt={async (q, slideCtx, audioDataUrl, imageDataUrl) => {
                      if (imageDataUrl) {
                        const imgRes = await solveStudioImageDoubt({
                          track,
                          language: effectiveLang,
                          promptText: q,
                          slideContext: `${lesson.chapterTitle} (${slideCtx})`,
                          imageDataUrl,
                          audioDataUrl,
                          authToken,
                        });
                        if (!imgRes) return null;
                        void saveStudentQAEntry({
                          userId: auth.currentUser?.uid,
                          board: track,
                          classLevel: classLabel,
                          subject: subjectName,
                          chapter: lesson.chapterTitle,
                          chapterId: activeChapterStorageId,
                          language: effectiveLang,
                          question: imgRes.transcribedVoice || q || 'Photo question',
                          answer: imgRes.reply,
                          mode: audioDataUrl ? 'voice' : 'text',
                          teacherName: 'আমাৰ সপোন · Classroom Mentor',
                        }).then((saved) => {
                          setQaHistory((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
                        });
                        return imgRes;
                      }

                      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                      if (authToken) {
                        headers.Authorization = `Bearer ${authToken}`;
                      }
                      const { ok, data } = await fetchAIWithRetry<{
                        transcribedVoice?: string;
                        reply?: string;
                      }>(
                        '/api/ai/teach-followup',
                        {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({
                            chapterTitle: `${lesson.chapterTitle} (${slideCtx})`,
                            subjectName,
                            track,
                            classLabel,
                            language: effectiveLang,
                            question: q,
                            audioDataUrl,
                          }),
                        },
                        { language: effectiveLang, maxRetries: 1, silentRetryStatus: true }
                      );
                      if (!ok || !data.reply) return null;
                      void saveStudentQAEntry({
                        userId: auth.currentUser?.uid,
                        board: track,
                        classLevel: classLabel,
                        subject: subjectName,
                        chapter: lesson.chapterTitle,
                        chapterId: activeChapterStorageId,
                        language: effectiveLang,
                        question: data.transcribedVoice || q || 'Voice question',
                        answer: data.reply,
                        mode: audioDataUrl ? 'voice' : 'text',
                        teacherName: 'আমাৰ সপোন · Classroom Mentor',
                      }).then((saved) => {
                        setQaHistory((prev) => [...prev.filter((p) => p.id !== saved.id), saved]);
                      });
                      return {
                        reply: data.reply,
                        transcribedVoice: data.transcribedVoice,
                      };
                    }}
                  />
                </ErrorBoundary>
              )}
            </div>

            {/* Checklist & Doubt Box accessible below Video & Live Class for seamless full-page scrolling */}
            <div className="grid gap-6 border-t border-slate-200 pt-6 lg:grid-cols-12 dark:border-slate-800">
              <div
                id="lesson-checklist-section"
                className="scroll-mt-32 rounded-xl border border-slate-200 bg-slate-50/70 p-4 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Chapter Topic Checklist
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      openVideoPresentation({
                        sourceItemId: 'checklist',
                        sceneGroup: 'checklist',
                      })
                    }
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-300"
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>Play as Video</span>
                  </button>
                </div>
                <ul className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {topicChecklist.map((topic) => {
                    const checked = completedTopicIds.includes(topic.id);
                    return (
                      <li key={topic.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleTopic(topic.id)}
                            className="flex flex-1 items-start gap-2.5 text-left"
                          >
                            {checked ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <div className="flex-1">
                              <p
                                className={`text-sm ${
                                  checked
                                    ? 'text-slate-500 line-through dark:text-slate-400'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {topic.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-400">{topic.subtitle}</p>
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={generatingPractice}
                            onClick={() => void handleGeneratePracticeSet(topic.title)}
                            className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-300"
                          >
                            Practice
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div
                id="lesson-doubt-box"
                className="scroll-mt-32 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-7 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Ask Doubt (Photo / Voice / Text)
                  </h4>
                  <span className="text-[11px] font-semibold text-[#0D9488] dark:text-teal-300">
                    আমাৰ সপোন · Doubt Desk
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Saved automatically for this chapter and included in your PDF download.
                </p>

                {audioStatus.state === 'playing' || audioStatus.state === 'paused' ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/60 px-2.5 py-1.5 text-[11px] dark:border-indigo-900/60 dark:bg-indigo-950/35">
                    <span className="font-medium text-indigo-950 dark:text-indigo-200">
                      {audioStatus.state === 'paused'
                        ? 'Lesson voice paused for your doubt'
                        : 'Lesson voice playing'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (audioStatus.state === 'paused') {
                          primeBrowserAudioPlayback();
                          void resumeActiveAudio();
                        } else {
                          pauseActiveAudio();
                        }
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline dark:text-blue-300"
                    >
                      {audioStatus.state === 'paused' ? (
                        <>
                          <Play className="h-3 w-3" />
                          <span>Resume Voice</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>Pause Voice</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : null}

                {qaHistory.length > 0 && (
                  <div className="smooth-scroll-region mt-3 max-h-60 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {qaHistory.map((item) => (
                      <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
                        <p className="font-semibold text-slate-900 dark:text-white">You: {item.question}</p>
                        <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">{item.answer}</p>
                      </div>
                    ))}
                  </div>
                )}

                {followupError && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{followupError}</p>
                )}

                {followupImageDataUrl && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2 dark:border-indigo-900 dark:bg-indigo-950/40">
                    <div className="flex items-center gap-2">
                      <img
                        src={followupImageDataUrl}
                        alt="Question photo preview"
                        className="h-9 w-9 rounded-md object-cover"
                      />
                      <span className="text-[11px] font-semibold text-indigo-950 dark:text-indigo-200">
                        Photo attached
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFollowupImageDataUrl(null)}
                      aria-label="Remove attached photo"
                      className="rounded p-1 text-indigo-800 hover:bg-indigo-100 dark:text-indigo-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitFollowup(followupInput);
                  }}
                  className="mt-3 flex items-center gap-1.5"
                >
                  <input
                    ref={doubtPhotoInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => void handleFollowupPhotoChange(e)}
                  />
                  <input
                    ref={doubtInputRef}
                    type="text"
                    value={followupInput}
                    onChange={(e) => setFollowupInput(e.target.value)}
                    placeholder="Ask in any language while studying..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => doubtPhotoInputRef.current?.click()}
                    title="Upload or capture question photo"
                    className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                      followupImageDataUrl
                        ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] dark:border-blue-500 dark:bg-blue-950 dark:text-blue-300'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleVoiceRecording()}
                    title={recording ? 'Stop voice recording' : 'Ask by voice'}
                    className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                      recording
                        ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-600 dark:bg-rose-950 dark:text-rose-300'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {recording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="submit"
                    disabled={followupLoading || (!followupInput.trim() && !followupImageDataUrl)}
                    aria-label="Send question to AI teacher"
                    className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-900 p-2 text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
                  >
                    {followupLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid items-start gap-8 lg:grid-cols-12">
            {/* Main Teaching Canvas */}
            <div id="lesson-content-anchor" className="scroll-mt-32 space-y-6 lg:col-span-8">
              {activeTab === 'bilingual' ? (
                <>
                  {/* Classroom Tabs */}
                  <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-800/80">
                    {(
                      [
                        ['recorded_video', 'Video Class'],
                        ['live_video', 'Live Class'],
                        ['bilingual', 'Bilingual Mode'],
                        ['vocab', `${ui.wordMeaningsTab} (${lesson?.wordMeanings?.length ?? '…'})`],
                        ['mcq', `${ui.mcqPractice} (${lesson?.mcqs.length ?? '…'})`],
                        ['mock_test', 'Timed Mock Test'],
                        ['concept', `${ui.conceptQuestionsTab} (${lesson?.conceptQuestions.length ?? '…'})`],
                        ['statement', `${ui.statementQuestionsTab} (${lesson?.statementQuestions.length ?? '…'})`],
                        ['2m', `${ui.qa2Marks} (${lesson?.qa2Marks.length ?? '…'})`],
                        ['3m', `${ui.qa3Marks} (${lesson?.qa3Marks.length ?? '…'})`],
                        ['4m', `${ui.qa4Marks} (${lesson?.qa4Marks.length ?? '…'})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          if (key === 'recorded_video' || key === 'live_video') stopAudio();
                          setActiveTab(key);
                        }}
                        className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          activeTab === key
                            ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                            : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <BilingualLearningStudio
                    chapterItem={chapterItem}
                    track={track}
                    classLabel={classLabel}
                    subjectName={subjectName}
                    appLanguage={effectiveLang}
                    authToken={authToken}
                  />
                </>
              ) : loadingLesson ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center dark:border-slate-800 dark:bg-slate-950/60">
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-800 dark:text-indigo-400" />
                  <h4 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                    Loading {chapterItem.title}...
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Structuring step-by-step explanations, MCQs, Concept Q&amp;As, Statement Q&amp;As, and 2/3/4 Marks answers in{' '}
                    {LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName}.
                  </p>
                </div>
              ) : lessonError ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900 dark:bg-rose-950/40">
                  <p className="text-sm font-medium text-rose-800 dark:text-rose-200">
                    {lessonError}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void loadTeachingLesson(effectiveLang, true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry AI Class</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => activateFallbackLesson(effectiveLang)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-medium text-white hover:bg-teal-700"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Start Instant Syllabus Live Class</span>
                    </button>
                  </div>
                </div>
              ) : lesson ? (
                <>
                  {/* Classroom Tabs */}
                  <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-800/80">
                    {(
                      [
                        ['recorded_video', 'Video Class'],
                        ['live_video', 'Live Class'],
                        ...(isEnglishSubject ? ([['bilingual', 'Bilingual Mode']] as const) : []),
                        ['vocab', `${ui.wordMeaningsTab} (${lesson.wordMeanings?.length || 0})`],
                        ['mcq', `${ui.mcqPractice} (${lesson.mcqs.length})`],
                        ['mock_test', 'Timed Mock Test'],
                        ['concept', `${ui.conceptQuestionsTab} (${lesson.conceptQuestions.length})`],
                        ['statement', `${ui.statementQuestionsTab} (${lesson.statementQuestions.length})`],
                        ['2m', `${ui.qa2Marks} (${lesson.qa2Marks.length})`],
                        ['3m', `${ui.qa3Marks} (${lesson.qa3Marks.length})`],
                        ['4m', `${ui.qa4Marks} (${lesson.qa4Marks.length})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          if (key === 'recorded_video' || key === 'live_video') stopAudio();
                          setActiveTab(key);
                        }}
                        className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          activeTab === key
                            ? key === 'live_video'
                              ? 'bg-[#0D9488] text-white shadow-xs dark:bg-teal-600'
                              : 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                            : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {practiceStatus && (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3.5 py-2 text-xs font-medium text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                      {practiceStatus}
                    </div>
                  )}

                  {/* Medium-Wise Word Meanings (শব্দাৰ্থ) Dedicated Tab */}
                  {activeTab === 'vocab' && (() => {
                    const allowSynAnt = isEnglishOrAssameseMilSubject(
                      lesson.subject || subjectName,
                      lesson.chapterId || chapterItem.id
                    );
                    return (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                        <div>
                          <h4 className="text-base font-bold text-slate-900 dark:text-white">
                            {allowSynAnt
                              ? `শব্দাৰ্থ · Word Meanings, Antonyms & Synonyms (${lesson.languageName})`
                              : `শব্দাৰ্থ · Medium-Wise Word Meanings & Key Terms (${lesson.languageName})`}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {allowSynAnt
                              ? `Word meanings with বিপৰীত শব্দ (Antonyms) & সমার্থক শব্দ (Synonyms) grounded in ${lesson.chapterTitle}.`
                              : `Essential chapter vocabulary & subject key terms needed to understand ${lesson.chapterTitle}.`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                            <button
                              type="button"
                              onClick={() => setVocabFilterImportant(false)}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                                !vocabFilterImportant
                                  ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              All ({lesson.wordMeanings?.length || 0})
                            </button>
                            <button
                              type="button"
                              onClick={() => setVocabFilterImportant(true)}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                                vocabFilterImportant
                                  ? 'bg-[#D97706] text-white'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              Exam Important (
                              {(lesson.wordMeanings || []).filter((w) => w.examImportant).length})
                            </button>
                          </div>

                          {(lesson.wordMeanings || []).length > 0 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  openVideoPresentation({
                                    sourceItemId: 'vocab-all',
                                    sceneGroup: 'explanation',
                                  })
                                }
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                              >
                                <Video className="h-3.5 w-3.5" />
                                <span>Play as Video</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleReadAloud(
                                    'vocab-all',
                                    (lesson.wordMeanings || [])
                                      .map((w) => `${w.term}: ${w.meaning}`)
                                      .join('. ')
                                  )
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <Volume2 className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                                <span>
                                  {playingAudioId === 'vocab-all' ? ui.stopAudio : 'Listen All'}
                                </span>
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {!(lesson.wordMeanings && lesson.wordMeanings.length > 0) ? (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No word meanings available for this unit yet. Click Refresh or reload the lesson.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-200 dark:divide-slate-800">
                          {lesson.wordMeanings
                            .filter((wm) => (vocabFilterImportant ? wm.examImportant : true))
                            .map((wm, idx) => {
                              const audioId = `wm-${wm.id || idx}`;
                              return (
                                <article key={wm.id || idx} className="py-4 first:pt-0 last:pb-0">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span className="tabular-nums font-bold text-slate-400">
                                        {String(idx + 1).padStart(2, '0')}
                                      </span>
                                      {wm.examImportant && (
                                        <span className="font-bold text-[#D97706] dark:text-amber-400">
                                          ★ Exam Important
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleReadAloud(
                                          audioId,
                                          `${wm.term}. ${wm.meaning}. ${wm.usageContext}`
                                        )
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#1E3A8A] dark:text-slate-400 dark:hover:text-blue-300"
                                    >
                                      <Volume2 className="h-3.5 w-3.5" />
                                      <span>
                                        {playingAudioId === audioId ? ui.stopAudio : 'Listen'}
                                      </span>
                                    </button>
                                  </div>
                                  <h5 className="mt-1 text-base font-bold text-[#1E3A8A] dark:text-blue-300">
                                    {wm.term}
                                    {wm.englishWord && wm.englishWord !== wm.term && (
                                      <span className="ml-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                                        ({wm.englishWord})
                                      </span>
                                    )}
                                  </h5>
                                  <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                                    {wm.meaning}
                                  </p>
                                  {allowSynAnt && (wm.antonym || wm.synonym) && (
                                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                      {wm.synonym && (
                                        <p className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                                          <strong className="text-[#0D9488] dark:text-teal-400">
                                            {isEnglishSubject
                                              ? 'Synonyms (English):'
                                              : (
                                                  CARD_LOCALE_COPY[effectiveLang] ||
                                                  CARD_LOCALE_COPY.en
                                                ).synonymLabel}
                                          </strong>{' '}
                                          {wm.synonym}
                                        </p>
                                      )}
                                      {wm.antonym && (
                                        <p className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                                          <strong className="text-rose-700 dark:text-rose-400">
                                            {isEnglishSubject
                                              ? 'Antonyms (English):'
                                              : (
                                                  CARD_LOCALE_COPY[effectiveLang] ||
                                                  CARD_LOCALE_COPY.en
                                                ).antonymLabel}
                                          </strong>{' '}
                                          {wm.antonym}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                  {wm.usageContext && (
                                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                                      <strong>Usage / Exam Context:</strong> {wm.usageContext}
                                    </p>
                                  )}
                                </article>
                              );
                            })}
                        </div>
                      )}
                    </div>
                    );
                  })()}

                  {/* MCQ Tab */}
                  {activeTab === 'mcq' &&
                    (() => {
                      const filteredMcqs = lesson.mcqs.filter((m) =>
                        matchesQAFilters(m.difficulty, m.topicTag)
                      );
                      return (
                        <div className="space-y-6">
                          {renderQAFilterAndExpandBar(
                            'mcq',
                            lesson.mcqs.length,
                            filteredMcqs.length,
                            'MCQs',
                            'top'
                          )}
                          {filteredMcqs.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/70 bg-teal-50/40 px-4 py-2.5 dark:border-teal-900/60 dark:bg-teal-950/20">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                MCQ Practice Walkthrough Video ({filteredMcqs.length} Questions)
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  openVideoPresentation({
                                    sceneGroup: 'practice_qa',
                                    sourceItemId: `mcq-${filteredMcqs[0].id || 'm-0'}`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                              >
                                <Video className="h-3.5 w-3.5" />
                                <span>Play MCQs as Video</span>
                              </button>
                            </div>
                          )}
                          {filteredMcqs.length === 0 ? (
                            <p className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                              No MCQs match the active filter. Click &ldquo;Load More / Generate More MCQs&rdquo; below or reset filters.
                            </p>
                          ) : (
                            filteredMcqs.map((mcq, idx) => {
                              const qKey = mcq.id || `m-${idx}`;
                              const picked = selectedMcqAnswers[qKey];
                              const answered = picked !== undefined;
                              const audioId = `mcq-${qKey}`;
                              return (
                                <div
                                  key={qKey}
                                  className="border-b border-slate-200 pb-6 last:border-none last:pb-0 dark:border-slate-800"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-400">
                                      MCQ · Question {idx + 1}
                                      {mcq.difficulty ? ` · ${mcq.difficulty}` : ''}
                                      {mcq.topicTag ? ` · ${mcq.topicTag}` : ''}
                                    </p>
                                      <div className="flex flex-wrap items-center gap-3">
                                        {!answered && mcq.answerLogic && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setHintShownIds((prev) => ({
                                                ...prev,
                                                [audioId]: !prev[audioId],
                                              }))
                                            }
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline dark:text-teal-300"
                                          >
                                            <Lightbulb className="h-3.5 w-3.5" />
                                            <span>
                                              {hintShownIds[audioId]
                                                ? (
                                                    CARD_LOCALE_COPY[effectiveLang] ||
                                                    CARD_LOCALE_COPY.en
                                                  ).hideHintBtn
                                                : (
                                                    CARD_LOCALE_COPY[effectiveLang] ||
                                                    CARD_LOCALE_COPY.en
                                                  ).thinkHintBtn}
                                            </span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openVideoPresentation({
                                              sourceItemId: audioId,
                                              sceneGroup: 'practice_qa',
                                            })
                                          }
                                          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-300"
                                        >
                                          <Video className="h-3.5 w-3.5" />
                                          <span>Play as Video</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleReadAloud(
                                              audioId,
                                              `${mcq.question}. Correct answer: ${mcq.options[mcq.correctIndex] || ''}. ${mcq.explanation}`
                                            )
                                          }
                                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-800 dark:text-slate-400 dark:hover:text-indigo-300"
                                        >
                                          <Volume2 className="h-3.5 w-3.5" />
                                          <span>
                                            {playingAudioId === audioId ? ui.stopAudio : 'Listen'}
                                          </span>
                                        </button>
                                      </div>
                                    </div>
                                    <h4 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                                      {mcq.question}
                                    </h4>
                                    {!answered && hintShownIds[audioId] && (
                                      <AnswerLogicCard
                                        answerLogic={mcq.answerLogic}
                                        language={effectiveLang}
                                        clueOnly
                                      />
                                    )}
                                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                      {mcq.options.map((opt, optIdx) => {
                                        const isCorrect = optIdx === mcq.correctIndex;
                                        const isPicked = picked === optIdx;
                                        let btnClass =
                                          'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200';
                                        if (answered) {
                                          if (isCorrect) {
                                            btnClass =
                                              'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200';
                                          } else if (isPicked) {
                                            btnClass =
                                              'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/60 dark:text-rose-200';
                                          }
                                        }
                                        return (
                                          <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() =>
                                              setSelectedMcqAnswers((prev) => ({
                                                ...prev,
                                                [qKey]: optIdx,
                                              }))
                                            }
                                            className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${btnClass}`}
                                          >
                                            <span>
                                              <strong className="mr-1.5 font-semibold">
                                                {OPTION_LETTERS[optIdx] || optIdx + 1}.
                                              </strong>
                                              {opt}
                                            </span>
                                            {answered && isCorrect && (
                                              <Check className="h-4 w-4 shrink-0" />
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>
                                    {answered && (
                                      <div className="mt-3 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                                        <p>
                                          <strong className="text-emerald-700 dark:text-emerald-400">
                                            Correct Answer ({OPTION_LETTERS[mcq.correctIndex]}):
                                          </strong>{' '}
                                          {mcq.explanation}
                                        </p>
                                        {mcq.distractorNote && (
                                          <p className="text-slate-600 dark:text-slate-400">
                                            <strong className="text-slate-800 dark:text-slate-200">
                                              Why other options are wrong:
                                            </strong>{' '}
                                            {mcq.distractorNote}
                                          </p>
                                        )}
                                        <MathStepsCard
                                          mathSteps={mcq.mathSteps}
                                          language={effectiveLang}
                                        />
                                        <AnswerLogicCard
                                          answerLogic={mcq.answerLogic}
                                          language={effectiveLang}
                                        />
                                      </div>
                                    )}
                                  </div>
                              );
                            })
                          )}
                          {renderQAFilterAndExpandBar(
                            'mcq',
                            lesson.mcqs.length,
                            filteredMcqs.length,
                            'MCQs',
                            'bottom'
                          )}
                        </div>
                      );
                    })()}

                  {/* Concept-Based Questions Tab */}
                  {activeTab === 'concept' &&
                    (() => {
                      const filteredConcepts = lesson.conceptQuestions.filter((c) =>
                        matchesQAFilters(c.difficulty, c.topicTag)
                      );
                      return (
                        <div>
                          {renderQAFilterAndExpandBar(
                            'concept',
                            lesson.conceptQuestions.length,
                            filteredConcepts.length,
                            'Concept Q&As',
                            'top'
                          )}
                          {filteredConcepts.length > 0 && (
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/70 bg-teal-50/40 px-4 py-2.5 dark:border-teal-900/60 dark:bg-teal-950/20">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Concept Q&amp;A Presentation Slides ({filteredConcepts.length})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  openVideoPresentation({
                                    sceneGroup: 'practice_qa',
                                    sourceItemId: `concept-${filteredConcepts[0].id || 0}`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                              >
                                <Video className="h-3.5 w-3.5" />
                                <span>Play Concept Q&amp;As as Video</span>
                              </button>
                            </div>
                          )}
                          {filteredConcepts.length === 0 ? (
                            <p className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                              No Concept questions match the active filter. Click &ldquo;Load More / Generate More Concept Q&amp;As&rdquo; below or reset filters.
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-200 dark:divide-slate-800">
                              {filteredConcepts.map((cq, idx) => {
                                const audioId = `concept-${cq.id || idx}`;
                                return (
                                  <article
                                    key={cq.id || idx}
                                    className="py-5 first:pt-0 last:pb-0"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                      <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-400">
                                        Concept-Based Question {idx + 1} · {cq.corePrinciple}
                                        {cq.difficulty ? ` · ${cq.difficulty}` : ''}
                                        {cq.topicTag ? ` · ${cq.topicTag}` : ''}
                                      </span>
                                      <div className="flex items-center gap-3">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openVideoPresentation({
                                              sourceItemId: audioId,
                                              sceneGroup: 'practice_qa',
                                            })
                                          }
                                          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-300"
                                        >
                                          <Video className="h-3.5 w-3.5" />
                                          <span>Play as Video</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleReadAloud(
                                              audioId,
                                              `${cq.question}. ${cq.answer}. ${cq.examApplication}`
                                            )
                                          }
                                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-800 dark:text-slate-400 dark:hover:text-indigo-300"
                                        >
                                          <Volume2 className="h-3.5 w-3.5" />
                                          <span>
                                            {playingAudioId === audioId ? ui.stopAudio : 'Listen'}
                                          </span>
                                        </button>
                                      </div>
                                    </div>
                                    <h4 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                                      {cq.question}
                                    </h4>
                                    {selfPracticeMode && !revealedSelfPracticeIds[audioId] ? (
                                      <div className="mt-3 space-y-2.5">
                                        <AnswerLogicCard
                                          answerLogic={cq.answerLogic}
                                          language={effectiveLang}
                                          clueOnly
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setRevealedSelfPracticeIds((prev) => ({
                                              ...prev,
                                              [audioId]: true,
                                            }))
                                          }
                                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                                        >
                                          <Eye className="h-3.5 w-3.5" />
                                          <span>
                                            {
                                              (
                                                CARD_LOCALE_COPY[effectiveLang] ||
                                                CARD_LOCALE_COPY.en
                                              ).revealAnswerBtn
                                            }
                                          </span>
                                        </button>
                                      </div>
                                    ) : (
                                      <>
                                        {selfPracticeMode && (
                                          <div className="mt-2 flex justify-end">
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setRevealedSelfPracticeIds((prev) => ({
                                                  ...prev,
                                                  [audioId]: false,
                                                }))
                                              }
                                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400"
                                            >
                                              <EyeOff className="h-3.5 w-3.5" />
                                              <span>
                                                {
                                                  (
                                                    CARD_LOCALE_COPY[effectiveLang] ||
                                                    CARD_LOCALE_COPY.en
                                                  ).hideAnswerBtn
                                                }
                                              </span>
                                            </button>
                                          </div>
                                        )}
                                        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                          {cq.answer}
                                        </p>
                                        {cq.examApplication && (
                                          <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                                            <strong className="text-slate-800 dark:text-slate-200">
                                              Why / Exam Application:
                                            </strong>{' '}
                                            {cq.examApplication}
                                          </p>
                                        )}
                                        <MathStepsCard
                                          mathSteps={cq.mathSteps}
                                          language={effectiveLang}
                                        />
                                        <AnswerLogicCard
                                          answerLogic={cq.answerLogic}
                                          language={effectiveLang}
                                        />
                                      </>
                                    )}
                                  </article>
                                );
                              })}
                            </div>
                          )}
                          {renderQAFilterAndExpandBar(
                            'concept',
                            lesson.conceptQuestions.length,
                            filteredConcepts.length,
                            'Concept Q&As',
                            'bottom'
                          )}
                        </div>
                      );
                    })()}

                  {/* Statement-Based Questions Tab */}
                  {activeTab === 'statement' &&
                    (() => {
                      const filteredStatements = lesson.statementQuestions.filter((s) =>
                        matchesQAFilters(s.difficulty, s.topicTag)
                      );
                      return (
                        <div className="space-y-6">
                          {renderQAFilterAndExpandBar(
                            'statement',
                            lesson.statementQuestions.length,
                            filteredStatements.length,
                            'Statement Q&As',
                            'top'
                          )}
                          {filteredStatements.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/70 bg-teal-50/40 px-4 py-2.5 dark:border-teal-900/60 dark:bg-teal-950/20">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Statement Q&amp;A Presentation Slides ({filteredStatements.length})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  openVideoPresentation({
                                    sceneGroup: 'practice_qa',
                                    sourceItemId: `stmt-${filteredStatements[0].id || 'stmt-0'}`,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#059669]"
                              >
                                <Video className="h-3.5 w-3.5" />
                                <span>Play Statement Q&amp;As as Video</span>
                              </button>
                            </div>
                          )}
                          {filteredStatements.length === 0 ? (
                            <p className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                              No Statement questions match the active filter. Click &ldquo;Load More / Generate More Statement Q&amp;As&rdquo; below or reset filters.
                            </p>
                          ) : (
                            filteredStatements.map((sq, idx) => {
                              const sKey = sq.id || `stmt-${idx}`;
                              const picked = selectedStmtAnswers[sKey];
                              const isRevealed =
                                picked !== undefined || Boolean(revealedStmtIds[sKey]);
                              const audioId = `stmt-${sKey}`;
                              return (
                                <article
                                  key={sKey}
                                  className="border-b border-slate-200 pb-6 last:border-none last:pb-0 dark:border-slate-800"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-400">
                                      {sq.style} · Question {idx + 1}
                                      {sq.difficulty ? ` · ${sq.difficulty}` : ''}
                                      {sq.topicTag ? ` · ${sq.topicTag}` : ''}
                                    </span>
                                      <div className="flex flex-wrap items-center gap-3">
                                        {!isRevealed && sq.answerLogic && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setHintShownIds((prev) => ({
                                                ...prev,
                                                [audioId]: !prev[audioId],
                                              }))
                                            }
                                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline dark:text-teal-300"
                                          >
                                            <Lightbulb className="h-3.5 w-3.5" />
                                            <span>
                                              {hintShownIds[audioId]
                                                ? (
                                                    CARD_LOCALE_COPY[effectiveLang] ||
                                                    CARD_LOCALE_COPY.en
                                                  ).hideHintBtn
                                                : (
                                                    CARD_LOCALE_COPY[effectiveLang] ||
                                                    CARD_LOCALE_COPY.en
                                                  ).thinkHintBtn}
                                            </span>
                                          </button>
                                        )}
                                        {!isRevealed && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setRevealedStmtIds((prev) => ({
                                                ...prev,
                                                [sKey]: true,
                                              }))
                                            }
                                            className="text-xs font-semibold text-indigo-800 hover:underline dark:text-indigo-400"
                                          >
                                            Verify Statements
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openVideoPresentation({
                                              sourceItemId: audioId,
                                              sceneGroup: 'practice_qa',
                                            })
                                          }
                                          className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-300"
                                        >
                                          <Video className="h-3.5 w-3.5" />
                                          <span>Play as Video</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleReadAloud(
                                              audioId,
                                              `${sq.leadQuestion}. ${sq.statements.map((st) => `${st.label}: ${st.text}`).join('. ')}. ${sq.stepByStepExplanation}`
                                            )
                                          }
                                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-indigo-800 dark:text-slate-400 dark:hover:text-indigo-300"
                                        >
                                          <Volume2 className="h-3.5 w-3.5" />
                                          <span>
                                            {playingAudioId === audioId ? ui.stopAudio : 'Listen'}
                                          </span>
                                        </button>
                                      </div>
                                    </div>

                                    <h4 className="mt-1.5 text-base font-semibold text-slate-900 dark:text-white">
                                      {sq.leadQuestion}
                                    </h4>

                                    {!isRevealed && hintShownIds[audioId] && (
                                      <AnswerLogicCard
                                        answerLogic={sq.answerLogic}
                                        language={effectiveLang}
                                        clueOnly
                                      />
                                    )}

                                    {/* Statements List */}
                                    <div className="mt-3 space-y-2">
                                      {sq.statements.map((st, sIdx) => (
                                        <div
                                          key={sIdx}
                                          className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950"
                                        >
                                          <div className="flex items-start justify-between gap-3">
                                            <p className="text-slate-800 dark:text-slate-200">
                                              <strong className="mr-1.5 font-semibold text-slate-900 dark:text-white">
                                                {st.label}:
                                              </strong>
                                              {st.text}
                                            </p>
                                            {isRevealed && (
                                              <span
                                                className={`shrink-0 text-xs font-semibold ${
                                                  st.isTrue
                                                    ? 'text-emerald-700 dark:text-emerald-400'
                                                    : 'text-rose-700 dark:text-rose-400'
                                                }`}
                                              >
                                                {st.isTrue ? 'True' : 'False'}
                                              </span>
                                            )}
                                          </div>
                                          {isRevealed && st.verification && (
                                            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                                              {st.verification}
                                            </p>
                                          )}
                                        </div>
                                      ))}
                                    </div>

                                    {/* 4 Options */}
                                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                      {sq.options.map((opt, optIdx) => {
                                        const isCorrect = optIdx === sq.correctIndex;
                                        const isPicked = picked === optIdx;
                                        let btnClass =
                                          'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200';
                                        if (isRevealed) {
                                          if (isCorrect) {
                                            btnClass =
                                              'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200';
                                          } else if (isPicked) {
                                            btnClass =
                                              'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-600 dark:bg-rose-950/60 dark:text-rose-200';
                                          }
                                        }
                                        return (
                                          <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() =>
                                              setSelectedStmtAnswers((prev) => ({
                                                ...prev,
                                                [sKey]: optIdx,
                                              }))
                                            }
                                            className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors sm:text-sm ${btnClass}`}
                                          >
                                            <span>
                                              <strong className="mr-1.5 font-semibold">
                                                {OPTION_LETTERS[optIdx] || optIdx + 1}.
                                              </strong>
                                              {opt}
                                            </span>
                                            {isRevealed && isCorrect && (
                                              <Check className="h-4 w-4 shrink-0" />
                                            )}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {isRevealed && (
                                      <div className="mt-3 space-y-2 rounded-lg border border-indigo-200/80 bg-indigo-50/50 p-3 text-xs leading-relaxed text-slate-700 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-slate-300">
                                        <p>
                                          <strong className="text-indigo-900 dark:text-indigo-300">
                                            Logical Step-by-Step Explanation (Answer{' '}
                                            {OPTION_LETTERS[sq.correctIndex]}):
                                          </strong>{' '}
                                          {sq.stepByStepExplanation}
                                        </p>
                                        <MathStepsCard
                                          mathSteps={sq.mathSteps}
                                          language={effectiveLang}
                                        />
                                        <AnswerLogicCard
                                          answerLogic={sq.answerLogic}
                                          language={effectiveLang}
                                        />
                                      </div>
                                    )}
                                  </article>
                              );
                            })
                          )}
                          {renderQAFilterAndExpandBar(
                            'statement',
                            lesson.statementQuestions.length,
                            filteredStatements.length,
                            'Statement Q&As',
                            'bottom'
                          )}
                        </div>
                      );
                    })()}

                  {activeTab === 'mock_test' && (
                    <TimedChapterMockPanel
                      lesson={lesson}
                      track={track}
                      classLabel={classLabel}
                      subjectName={subjectName}
                      language={effectiveLang}
                      subscriptionTier={subscriptionTier}
                      authToken={authToken}
                      isFreeSample={chapterItem.isFreeSample}
                      onUpgradeClick={onUpgradeClick}
                    />
                  )}
                  {activeTab === '2m' && renderQAList(lesson.qa2Marks, '2 Marks', '2m')}
                  {activeTab === '3m' && renderQAList(lesson.qa3Marks, '3 Marks', '3m')}
                  {activeTab === '4m' && renderQAList(lesson.qa4Marks, '4 Marks', '4m')}
                </>
              ) : null}
            </div>

            {/* Right Column: Sticky Scrollable Topic Checklist & Interactive Photo/Voice/Text Follow-Up Teacher Box */}
            <aside className="space-y-6 lg:col-span-4 lg:sticky lg:top-32 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto smooth-scroll-region lg:pr-1">
              {/* Subtopic Progress Checklist + Per-Topic Practice Generator */}
              <div
                id="lesson-checklist-section"
                className="scroll-mt-32 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Chapter Topic Checklist
                  </h4>
                  {lesson && (
                    <button
                      type="button"
                      onClick={() =>
                        openVideoPresentation({
                          sourceItemId: 'checklist',
                          sceneGroup: 'checklist',
                        })
                      }
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-[#0D9488] hover:underline dark:text-teal-300"
                    >
                      <Video className="h-3.5 w-3.5" />
                      <span>Play as Video</span>
                    </button>
                  )}
                </div>
                <ul className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {topicChecklist.map((topic) => {
                    const checked = completedTopicIds.includes(topic.id);
                    return (
                      <li key={topic.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleTopic(topic.id)}
                            className="flex flex-1 items-start gap-2.5 text-left"
                          >
                            {checked ? (
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <div className="flex-1">
                              <p
                                className={`text-sm ${
                                  checked
                                    ? 'text-slate-500 line-through dark:text-slate-400'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {topic.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-400">{topic.subtitle}</p>
                            </div>
                          </button>
                          {lesson && (
                            <button
                              type="button"
                              disabled={generatingPractice}
                              onClick={() => void handleGeneratePracticeSet(topic.title)}
                              title={`Generate MCQs, Concept & Statement Q&As for ${topic.title}`}
                              className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-indigo-300"
                            >
                              Practice
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Interactive Photo, Voice & Text Follow-Up Box */}
              <div
                id="lesson-doubt-box"
                className="scroll-mt-32 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Ask Doubt (Photo / Voice / Text)
                  </h4>
                  <span className="text-[11px] font-semibold text-[#0D9488] dark:text-teal-300">
                    আমাৰ সপোন · Doubt Desk
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Every question &amp; answer is saved automatically for this chapter and included in your PDF export.
                </p>

                {audioStatus.state === 'playing' || audioStatus.state === 'paused' ? (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-indigo-200/80 bg-indigo-50/60 px-2.5 py-1.5 text-[11px] dark:border-indigo-900/60 dark:bg-indigo-950/35">
                    <span className="font-medium text-indigo-950 dark:text-indigo-200">
                      {audioStatus.state === 'paused'
                        ? 'Lesson voice paused for your doubt'
                        : 'Lesson voice playing'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (audioStatus.state === 'paused') {
                          primeBrowserAudioPlayback();
                          void resumeActiveAudio();
                        } else {
                          pauseActiveAudio();
                        }
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline dark:text-blue-300"
                    >
                      {audioStatus.state === 'paused' ? (
                        <>
                          <Play className="h-3 w-3" />
                          <span>Resume Voice</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3 w-3" />
                          <span>Pause Voice</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    'Explain this part again',
                    'Give a simpler example',
                    'Give a statement-based trick question',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={followupLoading}
                      onClick={() => void submitFollowup(preset)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {(qaHistory.length > 0 || followups.length > 0) && (
                  <div className="smooth-scroll-region mt-4 max-h-80 space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {qaHistory.map((item) => {
                      const audioId = `qa-hist-${item.id}`;
                      return (
                        <div key={item.id} className="space-y-2">
                          <div className="rounded-lg bg-slate-100 p-2.5 text-xs leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                You · {item.mode === 'voice' ? 'Voice' : 'Text'}
                              </span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                {new Date(item.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="whitespace-pre-line">{item.question}</p>
                          </div>
                          <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/50 p-3 text-xs leading-relaxed text-slate-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-slate-200">
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {item.teacherName || 'আমাৰ সপোন · Classroom Mentor'}
                              </span>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => void handleReadAloud(audioId, item.answer)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-800 hover:underline dark:text-indigo-400"
                                >
                                  <Volume2 className="h-3 w-3" />
                                  <span>{playingAudioId === audioId ? ui.stopAudio : 'Listen'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggleHistoryBookmark(item)}
                                  title={item.bookmarked ? 'Remove bookmark' : 'Bookmark Q&A'}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-indigo-800 dark:text-slate-300 dark:hover:text-indigo-300"
                                >
                                  {item.bookmarked ? (
                                    <>
                                      <BookmarkCheck className="h-3 w-3 text-[#0D9488] dark:text-teal-400" />
                                      <span>Saved</span>
                                    </>
                                  ) : (
                                    <>
                                      <Bookmark className="h-3 w-3" />
                                      <span>Save</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                            <p className="whitespace-pre-line">{item.answer}</p>
                          </div>
                        </div>
                      );
                    })}

                    {followups.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-lg p-3 text-xs leading-relaxed ${
                          msg.role === 'student'
                            ? 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                            : 'border border-indigo-200/80 bg-indigo-50/50 text-slate-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-slate-200'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {msg.role === 'student' ? 'You' : 'আমাৰ সপোন · Classroom Mentor'}
                          </span>
                          {msg.role === 'teacher' && (
                            <button
                              type="button"
                              onClick={() => void handleReadAloud(msg.id, msg.text)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-800 hover:underline dark:text-indigo-400"
                            >
                              <Volume2 className="h-3 w-3" />
                              <span>{playingAudioId === msg.id ? ui.stopAudio : 'Listen'}</span>
                            </button>
                          )}
                        </div>
                        <p className="whitespace-pre-line">{msg.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                {followupError && (
                  <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{followupError}</p>
                )}

                {followupImageDataUrl && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2 dark:border-indigo-900 dark:bg-indigo-950/40">
                    <div className="flex items-center gap-2">
                      <img
                        src={followupImageDataUrl}
                        alt="Question photo preview"
                        className="h-9 w-9 rounded-md object-cover"
                      />
                      <span className="text-[11px] font-semibold text-indigo-950 dark:text-indigo-200">
                        Photo attached
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFollowupImageDataUrl(null)}
                      aria-label="Remove attached photo"
                      className="rounded p-1 text-indigo-800 hover:bg-indigo-100 dark:text-indigo-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitFollowup(followupInput);
                  }}
                  className="mt-3 flex items-center gap-1.5"
                >
                  <input
                    ref={doubtPhotoInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => void handleFollowupPhotoChange(e)}
                  />
                  <input
                    ref={doubtInputRef}
                    type="text"
                    value={followupInput}
                    onChange={(e) => setFollowupInput(e.target.value)}
                    placeholder="Ask in any language..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => doubtPhotoInputRef.current?.click()}
                    title="Upload or capture question photo"
                    className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                      followupImageDataUrl
                        ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] dark:border-blue-500 dark:bg-blue-950 dark:text-blue-300'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleVoiceRecording()}
                    title={recording ? 'Stop voice recording' : 'Ask by voice'}
                    className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-2 transition-colors ${
                      recording
                        ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-600 dark:bg-rose-950 dark:text-rose-300'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {recording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="submit"
                    disabled={followupLoading || (!followupInput.trim() && !followupImageDataUrl)}
                    aria-label="Send question to classroom doubt desk"
                    className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-900 p-2 text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
                  >
                    {followupLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                  </button>
                </form>
              </div>
            </aside>
          </div>
        )}
      </div>

      {/* Centralized Watermarked PDF Modal for AI Classroom Notes, 2/3/4 Marks, MCQs, Concept & Statement Q&As */}
      <WatermarkedPdfModal
        open={pdfModalOpen}
        onClose={() => setPdfModalOpen(false)}
        spec={lessonPdfSpec}
        isLocked={isLocked}
        onUpgradeClick={onUpgradeClick}
      />
    </div>
  );
};
