import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  Layers,
  ListOrdered,
  Loader2,
  Lock,
  Play,
  Presentation,
  Radio,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Video,
  XCircle,
} from 'lucide-react';
import {
  getDefaultSyllabusIndex,
  getSubjectsForTrackAndClass,
  PRESET_SYLLABUS_INDEXES,
} from '../data/curriculumCatalog';
import { GOVT_EXAM_CATEGORIES, GOVT_JOB_EXAMS, getGovtExamById } from '../data/govtJobsCatalog';
import { LANGUAGES, UI_TRANSLATIONS } from '../data/translations';
import {
  AITeachingLesson,
  GovtExamDefinition,
  GovtMockQuestion,
  GovtMockScope,
  GovtMockTestPaper,
  LanguageCode,
  SavedQAEntry,
  SubscriptionTier,
  SyllabusChapter,
  SyllabusIndexItem,
} from '../types/edu';
import { fetchAIWithRetry, RetryStatusInfo, solveStudioImageDoubt } from '../utils/aiFetch';
import { stopAllAppAudio } from '../utils/audioPlayer';
import { buildLocalFallbackTeachingLesson } from '../utils/fallbackLesson';
import {
  buildGovtMockTestPdfSpec,
  buildSyllabusIndexPdfSpec,
  PdfDocumentSpec,
} from '../utils/pdfExport';
import { AITeachingWorkspace, LessonTab } from './AITeachingWorkspace';
import {
  GirlsTeacherWhiteboardStage,
  VideoClassMode,
} from './GirlsTeacherWhiteboardStage';
import { WatermarkedPdfModal } from './WatermarkedPdfModal';

interface GovtJobsHubProps {
  chapters: SyllabusChapter[];
  language: LanguageCode;
  autoTranslateAI: boolean;
  subscriptionTier: SubscriptionTier;
  authToken: string | null;
  completedTopicIds: string[];
  savedQAs: SavedQAEntry[];
  onToggleTopic: (topicId: string) => void;
  onToggleSaveQA: (entry: SavedQAEntry) => void;
  onUpgradeClick: () => void;
  onLanguageChange?: (lang: LanguageCode) => void;
}

type GovtHubTab = 'syllabus' | 'mock' | 'classes';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function formatSeconds(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const WALKTHROUGH_COPY: Record<
  LanguageCode,
  {
    trickPrefix: string;
    shortcutPrefix: string;
    correctPrefix: string;
    patternPrefix: string;
    stmtLabel: string;
    durationLabel: string;
    negMarkLabel: string;
    introTpl: (exam: string, langName: string, count: number) => string;
    tip2: string;
    tip3: string;
  }
> = {
  as: {
    trickPrefix: 'ব’ৰ্ড কৌশল',
    shortcutPrefix: 'হোৱাইটবৰ্ড চৰ্টকাট',
    correctPrefix: 'সঠিক',
    patternPrefix: 'পৰীক্ষাৰ ধৰণ',
    stmtLabel: 'বিবৃতি I',
    durationLabel: 'সময় আৰু নম্বৰ',
    negMarkLabel: 'নেগেটিভ মাৰ্কিং',
    introTpl: (exam, langName, count) =>
      `${langName} মাধ্যমত ${exam} মক টেষ্ট AI সমাধানলৈ স্বাগতম। আহক আমি সকলো ${count}টা প্ৰশ্ন সহজ কৌশলৰ সৈতে হোৱাইটবৰ্ডত ধাপে ধাপে সমাধান কৰোঁ।`,
    tip2: 'প্ৰথমে নিশ্চিত MCQ বোৰ সমাধান কৰক, তাৰ পিছত চূড়ান্ত বিকল্প বাছনি কৰাৰ আগতে বিবৃতি I আৰু II পৃথকে পৰীক্ষা কৰক।',
    tip3: 'নেগেটিভ মাৰ্কিঙত অনুমান কৰাৰ আগতে হোৱাইটবৰ্ডৰ মূল শব্দ আৰু চৰ্টকাটসমূহ মনত পেলাওক।',
  },
  hi: {
    trickPrefix: 'बोर्ड ट्रिक',
    shortcutPrefix: 'व्हाइटबोर्ड शॉर्टकट',
    correctPrefix: 'सही',
    patternPrefix: 'परीक्षा पैटर्न',
    stmtLabel: 'कथन I',
    durationLabel: 'अवधि और अंक',
    negMarkLabel: 'नेगेटिव मार्किंग',
    introTpl: (exam, langName, count) =>
      `${langName} माध्यम में ${exam} मॉक टेस्ट AI समाधान में स्वागत है। आइए सभी ${count} प्रश्नों को समय बचाने वाली ट्रिक्स के साथ व्हाइटबोर्ड पर हल करें।`,
    tip2: 'पहले सुनिश्चित MCQ हल करें, फिर अंतिम विकल्प चुनने से पहले कथन I और II की अलग-अलग जांच करें।',
    tip3: 'नेगेटिव मार्किंग के तहत अनुमान लगाने से पहले व्हाइटबोर्ड शॉर्टकट और मुख्य शब्दों की जांच करें।',
  },
  bn: {
    trickPrefix: 'বোর্ড কৌশল',
    shortcutPrefix: 'হোয়াইটবোর্ড শর্টকাট',
    correctPrefix: 'সঠিক',
    patternPrefix: 'পরীক্ষার ধরন',
    stmtLabel: 'বিবৃতি I',
    durationLabel: 'সময় ও নম্বর',
    negMarkLabel: 'নেগেটিভ মার্কিং',
    introTpl: (exam, langName, count) =>
      `${langName} মাধ্যমে ${exam} মক টেস্ট AI সমাধানে স্বাগতম। চলুন সব ${count}টি প্রশ্ন সহজ কৌশলসহ হোয়াইটবোর্ডে ধাপে ধাপে সমাধান করি।`,
    tip2: 'প্রথমে নিশ্চিত MCQ গুলো সমাধান করুন, তারপর চূড়ান্ত বিকল্প বেছে নেওয়ার আগে বিবৃতি I ও II আলাদাভাবে যাচাই করুন।',
    tip3: 'নেগেটিভ মার্কিংয়ে অনুমান করার আগে হোয়াইটবোর্ডের মূল শব্দ ও শর্টকাটগুলো মিলিয়ে নিন।',
  },
  en: {
    trickPrefix: 'Board Trick',
    shortcutPrefix: 'Whiteboard Shortcut',
    correctPrefix: 'Correct',
    patternPrefix: 'Exam Pattern',
    stmtLabel: 'Statement I',
    durationLabel: 'Duration & Marks',
    negMarkLabel: 'Negative Marking',
    introTpl: (exam, langName, count) =>
      `Welcome to ${exam} Mock Test AI Walkthrough in ${langName}. Let us solve all ${count} questions step-by-step on the whiteboard with time-saving exam tricks.`,
    tip2: 'Solve high-certainty direct MCQs first, then verify Statement I & II pairs independently before locking the final option.',
    tip3: 'Keep a mental checklist of key terms and elimination tricks from the whiteboard before guessing under negative marking.',
  },
};

function convertMockPaperToTeachingLesson(
  paper: GovtMockTestPaper,
  exam: GovtExamDefinition,
  targetLang: LanguageCode = paper.language
): AITeachingLesson {
  const copy = WALKTHROUGH_COPY[targetLang] || WALKTHROUGH_COPY[paper.language] || WALKTHROUGH_COPY.en;
  const targetLangName =
    LANGUAGES.find((l) => l.code === targetLang)?.nativeName || paper.languageName;
  const mcqs = paper.questions
    .filter((q) => q.questionType === 'MCQ')
    .map((q) => ({
      id: q.id,
      question: `[${q.subjectLabel}] ${q.question}`,
      options: q.options,
      correctIndex: q.correctIndex,
      explanation: q.whiteboardTrick
        ? `${q.explanation} — ${copy.trickPrefix}: ${q.whiteboardTrick}`
        : q.explanation,
      distractorNote: q.distractorNote,
    }));

  const conceptQuestions = paper.questions
    .filter((q) => q.questionType === 'Concept-Based')
    .map((q) => ({
      id: q.id,
      question: `[${q.subjectLabel}] ${q.question} (${q.options
        .map((opt, idx) => `${OPTION_LETTERS[idx] || idx + 1}. ${opt}`)
        .join(' | ')})`,
      corePrinciple:
        q.corePrinciple ||
        `${exam.shortTitle} · ${q.topicTag} · ${copy.correctPrefix}: ${OPTION_LETTERS[q.correctIndex] || 'A'}`,
      answer: q.whiteboardTrick
        ? `${q.explanation} | ${copy.shortcutPrefix}: ${q.whiteboardTrick}`
        : q.explanation,
      examApplication: q.distractorNote || `${copy.patternPrefix}: ${exam.shortTitle} · ${q.topicTag}`,
    }));

  const statementQuestions = paper.questions
    .filter((q) => q.questionType === 'Statement-Based')
    .map((q) => ({
      id: q.id,
      style: q.statementStyle || ('Statement I & II' as const),
      leadQuestion: `[${q.subjectLabel}] ${q.question}`,
      statements:
        q.statements && q.statements.length > 0
          ? q.statements
          : [
              {
                label: copy.stmtLabel,
                text: q.corePrinciple || q.question,
                isTrue: true,
                verification: q.explanation,
              },
            ],
      options: q.options,
      correctIndex: q.correctIndex,
      stepByStepExplanation: q.whiteboardTrick
        ? `${q.explanation} — ${copy.trickPrefix}: ${q.whiteboardTrick}`
        : q.explanation,
    }));

  const stepByStepExplanation = paper.questions.map((q, idx) => ({
    heading: `Q${idx + 1} (${q.questionType}): ${q.topicTag}`,
    explanation: `${q.question} — ${copy.correctPrefix}: ${OPTION_LETTERS[q.correctIndex] || 'A'} (${
      q.options[q.correctIndex] || ''
    }). ${q.explanation}${q.whiteboardTrick ? ` ${copy.trickPrefix}: ${q.whiteboardTrick}` : ''}`,
  }));

  const keyDefinitionsAndFormulas = paper.questions
    .map((q, idx) => q.whiteboardTrick || q.corePrinciple || `Q${idx + 1}: ${q.topicTag}`)
    .filter(Boolean);

  const wordMeanings = paper.questions.slice(0, 8).map((q, idx) => ({
    id: `govt-wm-${idx + 1}`,
    term: q.topicTag || q.subjectLabel,
    meaning: q.corePrinciple || q.explanation,
    usageContext: q.whiteboardTrick || `${q.subjectLabel} — ${q.questionType}`,
    examImportant: q.questionType === 'Concept-Based' || q.questionType === 'Statement-Based' || idx < 4,
  }));

  const boardExamTips = [
    `${copy.durationLabel}: ${exam.pattern.totalQuestions} (${exam.pattern.duration}) — ${copy.negMarkLabel}: ${exam.pattern.negativeMarking}`,
    copy.tip2,
    copy.tip3,
  ];

  return {
    chapterId: paper.id,
    chapterTitle: `${exam.shortTitle} — ${paper.scopeLabel}`,
    subject: paper.scopeLabel,
    track: 'GOVT_JOBS',
    classLabel: exam.shortTitle,
    languageName: targetLangName,
    teacherIntro: copy.introTpl(exam.shortTitle, targetLangName, paper.questions.length),
    wordMeanings,
    boardExamTips,
    stepByStepExplanation,
    realLifeExamples: [
      `${copy.patternPrefix}: ${exam.pattern.totalQuestions}, ${exam.pattern.duration}, ${copy.negMarkLabel}: ${exam.pattern.negativeMarking}`,
      ...exam.highlights,
    ],
    keyDefinitionsAndFormulas,
    qa2Marks: [],
    qa3Marks: [],
    qa4Marks: [],
    mcqs,
    conceptQuestions,
    statementQuestions,
  };
}

export const GovtJobsHub: React.FC<GovtJobsHubProps> = ({
  chapters,
  language,
  autoTranslateAI,
  subscriptionTier,
  authToken,
  completedTopicIds,
  savedQAs,
  onToggleTopic,
  onToggleSaveQA,
  onUpgradeClick,
  onLanguageChange,
}) => {
  const ui = UI_TRANSLATIONS[language];
  const [manualGovtLang, setManualGovtLang] = useState<LanguageCode | null>(null);
  const effectiveLang: LanguageCode = autoTranslateAI
    ? language
    : manualGovtLang ?? language;
  const effectiveLangName =
    LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName || 'অসমীয়া';

  useEffect(() => {
    setManualGovtLang(null);
  }, [language, autoTranslateAI]);

  const [selectedExamId, setSelectedExamId] = useState<string>('ADRE');
  const [activeHubTab, setActiveHubTab] = useState<GovtHubTab>('syllabus');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('govt_gk');

  // Syllabus index cache keyed by `${examId}::${subjectId}::${lang}`
  const [aiIndexCache, setAiIndexCache] = useState<Record<string, SyllabusIndexItem[]>>({});
  const [loadingIndexKey, setLoadingIndexKey] = useState<string | null>(null);
  const [indexRetryStatus, setIndexRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);

  // Embedded Classroom view (when clicking a chapter in Tab 1)
  const [classroomItem, setClassroomItem] = useState<SyllabusIndexItem | null>(null);
  const [classroomInitialTab, setClassroomInitialTab] = useState<LessonTab>('recorded_video');
  const [classroomInitialMode, setClassroomInitialMode] = useState<VideoClassMode>('recorded');

  // Mock Test Lab State (Tab 2)
  const [mockScope, setMockScope] = useState<GovtMockScope>('topic');
  const [mockSubjectId, setMockSubjectId] = useState<string>('govt_gk');
  const [mockTopicTitle, setMockTopicTitle] = useState<string>('');
  const [mockPaper, setMockPaper] = useState<GovtMockTestPaper | null>(null);
  const [loadingMock, setLoadingMock] = useState<boolean>(false);
  const [mockRetryStatus, setMockRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [mockError, setMockError] = useState<string | null>(null);
  const [mockLockedNotice, setMockLockedNotice] = useState<boolean>(false);
  const [currentMockIdx, setCurrentMockIdx] = useState<number>(0);
  const [selectedMockAnswers, setSelectedMockAnswers] = useState<Record<string, number>>({});
  const [mockSubmitted, setMockSubmitted] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [showMockWalkthrough, setShowMockWalkthrough] = useState<boolean>(false);
  const [walkthroughMode, setWalkthroughMode] = useState<VideoClassMode>('recorded');

  // Recorded & Live Classes Lab State (Tab 3)
  const [liveClassSubjectId, setLiveClassSubjectId] = useState<string>('govt_gk');
  const [liveClassChapterId, setLiveClassChapterId] = useState<string>('');
  const [liveClassMode, setLiveClassMode] = useState<VideoClassMode>('recorded');
  const [liveLesson, setLiveLesson] = useState<AITeachingLesson | null>(null);
  const [loadingLiveLesson, setLoadingLiveLesson] = useState<boolean>(false);
  const [liveRetryStatus, setLiveRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [liveLessonError, setLiveLessonError] = useState<string | null>(null);
  const [liveLessonLocked, setLiveLessonLocked] = useState<boolean>(false);
  const liveLessonCacheRef = useRef<Record<string, AITeachingLesson>>({});
  const liveLessonReqSeqRef = useRef<number>(0);

  // PDF Export modal
  const [activePdfSpec, setActivePdfSpec] = useState<PdfDocumentSpec | null>(null);

  const activeExam = useMemo(() => getGovtExamById(selectedExamId), [selectedExamId]);
  const subjects = useMemo(
    () => getSubjectsForTrackAndClass('GOVT_JOBS', activeExam.id),
    [activeExam.id]
  );

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || subjects[0],
    [subjects, selectedSubjectId]
  );

  const mockSubject = useMemo(
    () => subjects.find((s) => s.id === mockSubjectId) || subjects[0],
    [subjects, mockSubjectId]
  );

  const liveClassSubject = useMemo(
    () => subjects.find((s) => s.id === liveClassSubjectId) || subjects[0],
    [subjects, liveClassSubjectId]
  );

  const getSubjectDisplayName = (subj: (typeof subjects)[number]) => {
    if (autoTranslateAI && language !== 'en') {
      return subj.nativeNames[language] || subj.name;
    }
    return language === 'en' ? subj.name : subj.nativeNames[language] || subj.name;
  };

  // Helper to resolve merged syllabus items for any subject under the active exam
  const getIndexItemsForSubject = (subj: (typeof subjects)[number]) => {
    const comboKey = `${activeExam.id}::${subj.id}`;
    const cacheKey = `GOVT_JOBS::${comboKey}::${effectiveLang}`;
    const aiItems = aiIndexCache[cacheKey];
    const base =
      aiItems && aiItems.length > 0
        ? [...aiItems]
        : [...getDefaultSyllabusIndex('GOVT_JOBS', activeExam.id, subj)];

    // Link matching admin/store chapters if applicable
    for (const sc of chapters) {
      if (sc.track !== 'GOVT_JOBS') continue;
      const normSubj = sc.subject.toLowerCase();
      const targetSubj = subj.name.toLowerCase();
      const subjectHit =
        normSubj === targetSubj ||
        normSubj.includes(targetSubj.split(' ')[0]) ||
        targetSubj.includes(normSubj.split(' ')[0]);
      const levelHit =
        sc.classOrLevel.toUpperCase().includes(activeExam.id) ||
        (activeExam.id === 'ADRE' && sc.classOrLevel.toUpperCase().includes('ADRE'));
      if (subjectHit && levelHit) {
        const exists = base.some((b) => b.linkedChapterId === sc.id || b.id === sc.id);
        if (!exists) {
          base.push({
            id: sc.id,
            chapterNumber: sc.chapterNumber,
            title: sc.title,
            briefOverview: sc.notes.overview.slice(0, 140),
            subtopics: sc.topics.map((t) => t.title),
            isFreeSample: sc.isFreeSample,
            linkedChapterId: sc.id,
          });
        }
      }
    }

    return base.sort((a, b) => a.chapterNumber - b.chapterNumber);
  };

  const activeSubjectItems = useMemo(
    () => (activeSubject ? getIndexItemsForSubject(activeSubject) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeSubject, activeExam.id, effectiveLang, aiIndexCache, chapters]
  );

  const mockSubjectItems = useMemo(
    () => (mockSubject ? getIndexItemsForSubject(mockSubject) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mockSubject, activeExam.id, effectiveLang, aiIndexCache, chapters]
  );

  const liveSubjectItems = useMemo(
    () => (liveClassSubject ? getIndexItemsForSubject(liveClassSubject) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveClassSubject, activeExam.id, effectiveLang, aiIndexCache, chapters]
  );

  const activeLiveChapterItem = useMemo(
    () => liveSubjectItems.find((i) => i.id === liveClassChapterId) || liveSubjectItems[0],
    [liveSubjectItems, liveClassChapterId]
  );

  // Keep selected mock topic synced with subject items
  useEffect(() => {
    if (mockSubjectItems.length > 0) {
      const stillValid = mockSubjectItems.some((item) => item.title === mockTopicTitle);
      if (!stillValid) {
        setMockTopicTitle(mockSubjectItems[0].title);
      }
    }
  }, [mockSubjectItems, mockTopicTitle]);

  // Keep selected live class chapter synced
  useEffect(() => {
    if (liveSubjectItems.length > 0) {
      const stillValid = liveSubjectItems.some((item) => item.id === liveClassChapterId);
      if (!stillValid) {
        setLiveClassChapterId(liveSubjectItems[0].id);
      }
    }
  }, [liveSubjectItems, liveClassChapterId]);

  // Reset classroom & audio when switching exams
  const handleSelectExam = (examId: string) => {
    stopAllAppAudio();
    setSelectedExamId(examId);
    setClassroomItem(null);
    setMockPaper(null);
    setMockSubmitted(false);
    setShowMockWalkthrough(false);
    setMockError(null);
    setMockLockedNotice(false);
    setLiveLesson(null);
  };

  const activeComboKey = activeSubject ? `GOVT_JOBS::${activeExam.id}::${activeSubject.id}` : '';
  const activeCacheKey = activeComboKey ? `${activeComboKey}::${effectiveLang}` : '';
  const hasExplicitPreset = Boolean(
    activeSubject && PRESET_SYLLABUS_INDEXES[`GOVT_JOBS::${activeExam.id}::${activeSubject.id}`]
  );

  const fetchAISyllabusIndex = async (
    targetSubject: (typeof subjects)[number],
    targetLang: LanguageCode,
    forceRefresh = false
  ) => {
    const targetKey = `GOVT_JOBS::${activeExam.id}::${targetSubject.id}::${targetLang}`;
    if (!forceRefresh && aiIndexCache[targetKey]) return;

    setLoadingIndexKey(targetKey);
    setIndexError(null);
    setIndexRetryStatus(null);
    try {
      const { ok, data } = await fetchAIWithRetry<{ chapters?: SyllabusIndexItem[] }>(
        '/api/ai/syllabus-index',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            track: 'GOVT_JOBS',
            classId: activeExam.id,
            classLabel: activeExam.title,
            subjectId: targetSubject.id,
            subjectName: targetSubject.name,
            language: targetLang,
            forceRefresh,
          }),
        },
        {
          language: targetLang,
          maxRetries: 3,
          onStatusChange: (status) => setIndexRetryStatus(status),
        }
      );

      if (!ok) {
        setIndexError(data.error || 'Could not refresh full AI syllabus index; showing core units.');
      } else if (Array.isArray(data.chapters) && data.chapters.length > 0) {
        setAiIndexCache((prev) => ({ ...prev, [targetKey]: data.chapters! }));
      }
    } catch {
      setIndexError('Network error while loading AI index; showing core syllabus.');
    } finally {
      setIndexRetryStatus(null);
      setLoadingIndexKey((prev) => (prev === targetKey ? null : prev));
    }
  };

  // Auto-generate or translate সূচীপত্ৰ in Tab 1 when exam/subject/language changes
  useEffect(() => {
    if (
      activeHubTab !== 'syllabus' ||
      classroomItem ||
      !activeSubject ||
      !activeCacheKey ||
      aiIndexCache[activeCacheKey]
    ) {
      return;
    }

    if (!hasExplicitPreset) {
      void fetchAISyllabusIndex(activeSubject, effectiveLang, false);
      return;
    }

    if (effectiveLang === 'en' || activeSubject.id === 'govt_english') return;

    const defaultItems = getDefaultSyllabusIndex('GOVT_JOBS', activeExam.id, activeSubject);
    if (defaultItems.length === 0) return;

    let cancelled = false;
    const translatePreset = async () => {
      setLoadingIndexKey(activeCacheKey);
      try {
        const { ok, data } = await fetchAIWithRetry<{ chapters?: SyllabusIndexItem[] }>(
          '/api/ai/translate-index',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              cacheKey: activeComboKey,
              subjectName: activeSubject.name,
              classLabel: activeExam.title,
              language: effectiveLang,
              items: defaultItems,
            }),
          },
          { language: effectiveLang, maxRetries: 2 }
        );
        if (!cancelled && ok && Array.isArray(data.chapters) && data.chapters.length > 0) {
          setAiIndexCache((prev) => ({ ...prev, [activeCacheKey]: data.chapters! }));
        }
      } catch {
        // Keep base items seamlessly
      } finally {
        if (!cancelled) {
          setLoadingIndexKey((prev) => (prev === activeCacheKey ? null : prev));
        }
      }
    };
    void translatePreset();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHubTab, classroomItem, activeCacheKey, hasExplicitPreset]);

  // Mock test timer while active
  useEffect(() => {
    if (!mockPaper || mockSubmitted) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [mockPaper, mockSubmitted]);

  const activateLiveFallbackLesson = () => {
    if (!activeLiveChapterItem || !liveClassSubject) return;
    const fallback = buildLocalFallbackTeachingLesson({
      chapterId: activeLiveChapterItem.linkedChapterId || activeLiveChapterItem.id,
      chapterTitle: activeLiveChapterItem.title,
      briefOverview: activeLiveChapterItem.briefOverview,
      subtopics: activeLiveChapterItem.subtopics,
      track: 'GOVT_JOBS',
      classLabel: activeExam.title,
      subjectName: getSubjectDisplayName(liveClassSubject),
      language: effectiveLang,
    });
    setLiveLesson(fallback);
    setLiveLessonError(null);
    setLiveLessonLocked(false);
    setLoadingLiveLesson(false);
  };

  const loadClassLesson = async (forceReload = false) => {
    if (!activeLiveChapterItem || !liveClassSubject) return;

    const isLocked = !activeLiveChapterItem.isFreeSample && subscriptionTier === 'free';
    if (isLocked) {
      liveLessonReqSeqRef.current += 1;
      setLiveLesson(null);
      setLiveLessonError(null);
      setLiveLessonLocked(true);
      setLoadingLiveLesson(false);
      return;
    }

    setLiveLessonLocked(false);
    const cacheKey = `${activeExam.id}::${activeLiveChapterItem.id}::${effectiveLang}`;
    const cached = liveLessonCacheRef.current[cacheKey];
    if (!forceReload && cached) {
      liveLessonReqSeqRef.current += 1;
      setLiveLesson(cached);
      setLiveLessonError(null);
      setLiveRetryStatus(null);
      setLoadingLiveLesson(false);
      return;
    }

    const reqSeq = ++liveLessonReqSeqRef.current;
    setLoadingLiveLesson(true);
    setLiveLessonError(null);
    setLiveRetryStatus(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const { ok, status, data } = await fetchAIWithRetry<{ lesson?: AITeachingLesson }>(
        '/api/ai/teach-chapter',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chapterId: activeLiveChapterItem.linkedChapterId || activeLiveChapterItem.id,
            chapterTitle: activeLiveChapterItem.title,
            track: 'GOVT_JOBS',
            classLabel: activeExam.title,
            subjectName: getSubjectDisplayName(liveClassSubject),
            subtopics: activeLiveChapterItem.subtopics,
            isFreeSample: activeLiveChapterItem.isFreeSample,
            language: effectiveLang,
            forceRefresh: forceReload,
          }),
        },
        {
          language: effectiveLang,
          maxRetries: 3,
          onStatusChange: (st) => {
            if (liveLessonReqSeqRef.current === reqSeq) {
              setLiveRetryStatus(st);
            }
          },
        }
      );

      if (liveLessonReqSeqRef.current !== reqSeq) return;
      if (status === 403) {
        setLiveLesson(null);
        setLiveLessonLocked(true);
        setLiveLessonError(data.error || 'Pro subscription required for this full exam chapter.');
      } else if (!ok) {
        setLiveLessonError(data.error || 'Could not load video slideshow class.');
      } else if (data.lesson) {
        const normalized: AITeachingLesson = {
          ...data.lesson,
          wordMeanings: Array.isArray(data.lesson.wordMeanings) ? data.lesson.wordMeanings : [],
          boardExamTips: Array.isArray(data.lesson.boardExamTips) ? data.lesson.boardExamTips : [],
          datesRulesAndFacts: Array.isArray(data.lesson.datesRulesAndFacts)
            ? data.lesson.datesRulesAndFacts
            : [],
          lineByLineHighlights: Array.isArray(data.lesson.lineByLineHighlights)
            ? data.lesson.lineByLineHighlights
            : [],
          conceptQuestions: Array.isArray(data.lesson.conceptQuestions)
            ? data.lesson.conceptQuestions
            : [],
          statementQuestions: Array.isArray(data.lesson.statementQuestions)
            ? data.lesson.statementQuestions
            : [],
        };
        liveLessonCacheRef.current[cacheKey] = normalized;
        setLiveLesson(normalized);
      }
    } catch {
      if (liveLessonReqSeqRef.current === reqSeq) {
        setLiveLessonError('Network error while preparing video slideshow class.');
      }
    } finally {
      if (liveLessonReqSeqRef.current === reqSeq) {
        setLiveRetryStatus(null);
        setLoadingLiveLesson(false);
      }
    }
  };

  // Load AI Lesson for Tab 3 (Recorded & Live Classes)
  useEffect(() => {
    if (activeHubTab !== 'classes' || !activeLiveChapterItem || !liveClassSubject) return;
    void loadClassLesson(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeHubTab,
    activeExam.id,
    activeLiveChapterItem?.id,
    effectiveLang,
    subscriptionTier,
    authToken,
  ]);

  const handleOpenClassroom = (
    item: SyllabusIndexItem,
    tab: LessonTab = 'recorded_video',
    mode: VideoClassMode = 'recorded'
  ) => {
    stopAllAppAudio();
    setClassroomInitialTab(tab);
    setClassroomInitialMode(mode);
    setClassroomItem(item);
    window.setTimeout(() => {
      document.getElementById('govt-jobs-hub')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 30);
  };

  const handleStartMockTest = async (forceRefresh = false) => {
    stopAllAppAudio();
    setMockError(null);
    setMockLockedNotice(false);
    setMockRetryStatus(null);

    if (mockScope === 'full_length' && subscriptionTier === 'free') {
      setMockLockedNotice(true);
      onUpgradeClick();
      return;
    }

    setLoadingMock(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const { ok, status, data } = await fetchAIWithRetry<{
        paper?: GovtMockTestPaper;
        mockPaper?: GovtMockTestPaper;
      }>(
        '/api/ai/govt-mock-test',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            examId: activeExam.id,
            examTitle: activeExam.title,
            scope: mockScope,
            subjectName:
              mockScope === 'full_length'
                ? 'All Exam Subjects (GK, Quant, Reasoning, English, Science & Computer)'
                : mockSubject?.name || 'General Knowledge',
            topicTitle: mockScope === 'topic' ? mockTopicTitle : '',
            language: effectiveLang,
            isFreeSample: mockScope !== 'full_length',
            forceRefresh,
          }),
        },
        {
          language: effectiveLang,
          maxRetries: 3,
          onStatusChange: (statusInfo) => setMockRetryStatus(statusInfo),
        }
      );

      if (status === 403) {
        setMockLockedNotice(true);
        setMockError(data.error || 'Pro subscription required for Full-Length Govt Exam Mock Tests.');
        return;
      }

      const generatedPaper = data.paper || data.mockPaper;
      if (!ok || !generatedPaper) {
        setMockError(data.error || 'Could not generate mock test right now. Please try again.');
        return;
      }

      setMockPaper(generatedPaper);
      setCurrentMockIdx(0);
      setSelectedMockAnswers({});
      setMockSubmitted(false);
      setElapsedSeconds(0);
      setShowMockWalkthrough(false);
    } catch {
      setMockError('Network error while generating AI Mock Test.');
    } finally {
      setMockRetryStatus(null);
      setLoadingMock(false);
    }
  };

  const mockScoreSummary = useMemo(() => {
    if (!mockPaper) return null;
    const total = mockPaper.questions.length;
    let attempted = 0;
    let correct = 0;
    const byType: Record<'MCQ' | 'Concept-Based' | 'Statement-Based', { total: number; correct: number }> = {
      MCQ: { total: 0, correct: 0 },
      'Concept-Based': { total: 0, correct: 0 },
      'Statement-Based': { total: 0, correct: 0 },
    };

    for (const q of mockPaper.questions) {
      byType[q.questionType].total += 1;
      const ans = selectedMockAnswers[q.id];
      if (ans !== undefined) {
        attempted += 1;
        if (ans === q.correctIndex) {
          correct += 1;
          byType[q.questionType].correct += 1;
        }
      }
    }

    const accuracyPct = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, attempted, correct, accuracyPct, byType };
  }, [mockPaper, selectedMockAnswers]);

  const mockWalkthroughLesson = useMemo(() => {
    if (!mockPaper) return null;
    return convertMockPaperToTeachingLesson(mockPaper, activeExam, effectiveLang);
  }, [mockPaper, activeExam, effectiveLang]);

  const activeMockQuestion: GovtMockQuestion | undefined = mockPaper?.questions[currentMockIdx];

  return (
    <div id="govt-jobs-hub" className="space-y-6">
      {/* 1. Organized Exam Categories & Selector (Assam State + Central & National) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">
              <Briefcase className="h-3.5 w-3.5" />
              <span>All Government Job Exams Hub</span>
            </p>
            <h3 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              Assam State &amp; Central Recruitment Preparation (Assamese Default · 5 Mediums)
            </h3>
          </div>

          {onLanguageChange && (
            <div className="flex items-center gap-1.5 self-start rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800">
              <Globe className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {ui.mediumLabel}:
              </span>
              <select
                aria-label="Switch Govt Jobs Medium"
                value={language}
                onChange={(e) => {
                  stopAllAppAudio();
                  onLanguageChange(e.target.value as LanguageCode);
                }}
                className="bg-transparent text-xs font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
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
          )}
        </div>

        <div className="mt-5 space-y-5">
          {GOVT_EXAM_CATEGORIES.map((category) => {
            const categoryExams = GOVT_JOB_EXAMS.filter((e) => e.category === category.id);
            return (
              <div key={category.id}>
                <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {category.nativeTitles[language] || category.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{category.subtitle}</p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {categoryExams.map((exam) => {
                    const isSelected = exam.id === activeExam.id;
                    const localizedTitle = exam.nativeTitles[language] || exam.title;
                    return (
                      <button
                        key={exam.id}
                        type="button"
                        onClick={() => handleSelectExam(exam.id)}
                        className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                          isSelected
                            ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-sm dark:border-blue-500 dark:bg-blue-600'
                            : 'border-slate-200 bg-[#F8FAFC] text-slate-800 hover:-translate-y-0.5 hover:border-[#1E3A8A]/50 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold tracking-tight sm:text-sm">
                              {exam.shortTitle}
                            </span>
                            <ChevronRight
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isSelected ? 'text-amber-300' : 'text-slate-400 group-hover:text-[#1E3A8A]'
                              }`}
                            />
                          </div>
                          <p
                            className={`mt-1 line-clamp-2 text-[11px] leading-snug ${
                              isSelected ? 'text-blue-100' : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {localizedTitle}
                          </p>
                        </div>
                        <p
                          className={`mt-2.5 line-clamp-1 text-[10px] font-medium ${
                            isSelected ? 'text-teal-200' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {exam.conductingBody} · {exam.eligibilityTag}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Selected Exam Pattern & Posts Overview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 lg:flex-row lg:items-center dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold text-[#0D9488] dark:text-teal-400">
              {activeExam.conductingBody} · {activeExam.eligibilityTag}
            </p>
            <h3 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
              {activeExam.nativeTitles[language] || activeExam.title}
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Posts Covered: {activeExam.postsCovered}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!activeSubject) return;
                setActivePdfSpec(
                  buildSyllabusIndexPdfSpec(
                    activeSubjectItems,
                    activeExam.shortTitle,
                    activeExam.conductingBody,
                    getSubjectDisplayName(activeSubject),
                    effectiveLangName
                  )
                );
              }}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Export সূচীপত্ৰ PDF</span>
            </button>
          </div>
        </div>

        {/* Exam Pattern Summary Grid */}
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ['Selection Stages', activeExam.pattern.stages],
            ['Total Questions', activeExam.pattern.totalQuestions],
            ['Total Marks', activeExam.pattern.totalMarks],
            ['Exam Duration', activeExam.pattern.duration],
            ['Negative Marking', activeExam.pattern.negativeMarking],
          ].map(([label, val]) => (
            <div
              key={label}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="mt-1 text-xs font-bold text-slate-900 dark:text-slate-100">{val}</dd>
            </div>
          ))}
        </dl>

        {/* Sub-Hub Mode Navigation (3 Interactive Tabs) */}
        <div
          role="tablist"
          aria-label="Government Job Exam Preparation Modes"
          className="mt-5 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1.5 dark:border-slate-800 dark:bg-slate-950/60"
        >
          {(
            [
              {
                id: 'syllabus',
                label: 'সূচীপত্ৰ & Course Content',
                Icon: ListOrdered,
              },
              {
                id: 'mock',
                label: 'Mock Tests & AI Walkthrough',
                Icon: Target,
              },
              {
                id: 'classes',
                label: 'Recorded & Live Video Slideshow',
                Icon: Video,
              },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeHubTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  stopAllAppAudio();
                  setActiveHubTab(id);
                }}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  active
                    ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                    : 'text-slate-700 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: সূচীপত্ৰ & Course Content */}
      {activeHubTab === 'syllabus' && (
        classroomItem && activeSubject ? (
          <AITeachingWorkspace
            chapterItem={classroomItem}
            linkedChapter={chapters.find(
              (c) => c.id === classroomItem.linkedChapterId || c.id === classroomItem.id
            )}
            track="GOVT_JOBS"
            classLabel={activeExam.title}
            subjectName={getSubjectDisplayName(activeSubject)}
            language={language}
            autoTranslateAI={autoTranslateAI}
            subscriptionTier={subscriptionTier}
            authToken={authToken}
            completedTopicIds={completedTopicIds}
            savedQAs={savedQAs}
            onToggleTopic={onToggleTopic}
            onToggleSaveQA={onToggleSaveQA}
            onBackToIndex={() => setClassroomItem(null)}
            onLanguageChange={onLanguageChange}
            onUpgradeClick={onUpgradeClick}
            initialTab={classroomInitialTab}
            initialVideoMode={classroomInitialMode}
          />
        ) : (
          <div className="space-y-5">
            {/* 5 Core Subjects Selector */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  5 Core Subjects for {activeExam.shortTitle}
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Select a subject to explore chapters &amp; start Voice-Narrated Slideshow classes
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {subjects.map((subj) => {
                  const selected = subj.id === activeSubject?.id;
                  return (
                    <button
                      key={subj.id}
                      type="button"
                      onClick={() => {
                        setSelectedSubjectId(subj.id);
                        setIndexError(null);
                      }}
                      className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all ${
                        selected
                          ? 'border-[#0D9488] bg-[#0D9488] text-white shadow-xs dark:border-teal-500 dark:bg-teal-700'
                          : 'border-slate-200 bg-[#FBFBFD] text-slate-800 hover:border-[#1E3A8A]/50 hover:bg-white dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-bold leading-snug sm:text-sm">
                          {getSubjectDisplayName(subj)}
                        </span>
                        <BookOpen
                          className={`h-4 w-4 shrink-0 ${
                            selected ? 'text-teal-100' : 'text-[#1E3A8A] dark:text-blue-400'
                          }`}
                        />
                      </div>
                      <p
                        className={`mt-2 line-clamp-2 text-[11px] ${
                          selected ? 'text-teal-50' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {subj.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subject Syllabus Index (সূচীপত্ৰ) List */}
            {activeSubject && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
                      <ListOrdered className="h-3.5 w-3.5" />
                      <span>
                        {ui.syllabusIndexTitle} (সূচীপত্ৰ) · {activeSubjectItems.length} Units
                      </span>
                    </p>
                    <h4 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                      {getSubjectDisplayName(activeSubject)} — {activeExam.shortTitle}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActivePdfSpec(
                          buildSyllabusIndexPdfSpec(
                            activeSubjectItems,
                            activeExam.shortTitle,
                            activeExam.conductingBody,
                            getSubjectDisplayName(activeSubject),
                            effectiveLangName
                          )
                        )
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                      <span>সূচীপত্ৰ PDF</span>
                    </button>

                    <button
                      type="button"
                      disabled={loadingIndexKey === activeCacheKey}
                      onClick={() => void fetchAISyllabusIndex(activeSubject, effectiveLang, true)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600"
                    >
                      {loadingIndexKey === activeCacheKey ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                      )}
                      <span>
                        {loadingIndexKey === activeCacheKey
                          ? 'Generating AI সূচীপত্ৰ...'
                          : 'Refresh Full সূচীপত্ৰ with AI'}
                      </span>
                    </button>
                  </div>
                </div>

                {loadingIndexKey === activeCacheKey && (
                  <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                    <div className="flex items-center gap-2 font-semibold">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        Loading exam-accurate {activeExam.shortTitle} syllabus units in{' '}
                        {effectiveLangName}...
                      </span>
                    </div>
                    {indexRetryStatus && (
                      <p className="mt-1 pl-6 text-amber-800 dark:text-amber-200">
                        {indexRetryStatus.message}
                      </p>
                    )}
                  </div>
                )}

                {indexError && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                    {indexError}
                  </div>
                )}

                <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                  {activeSubjectItems.map((item) => {
                    const linked = chapters.find(
                      (c) => c.id === item.linkedChapterId || c.id === item.id
                    );
                    const locked =
                      (!item.isFreeSample && subscriptionTier === 'free') ||
                      Boolean(linked?.isGated);
                    const topicIdsToCheck =
                      linked && linked.topics.length > 0
                        ? linked.topics.map((t) => t.id)
                        : item.subtopics.map((_, idx) => `${item.id}::sub::${idx}`);
                    const doneCount = topicIdsToCheck.filter((tid) =>
                      completedTopicIds.includes(tid)
                    ).length;

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="tabular-nums font-bold text-[#1E3A8A] dark:text-blue-400">
                              Unit {String(item.chapterNumber).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            {locked ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[#D97706] dark:text-amber-400">
                                <Lock className="h-3 w-3" />
                                <span>Pro Module</span>
                              </span>
                            ) : (
                              <span className="font-semibold text-[#059669] dark:text-emerald-400">
                                Free Sample
                              </span>
                            )}
                            {topicIdsToCheck.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {doneCount}/{topicIdsToCheck.length} topics done
                                </span>
                              </>
                            )}
                          </div>

                          <h5 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </h5>
                          {item.briefOverview && (
                            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                              {item.briefOverview}
                            </p>
                          )}
                          {item.subtopics.length > 0 && (
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                              {item.subtopics.join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenClassroom(item, 'recorded_video', 'recorded')}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                          >
                            {locked ? <Lock className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                            <span>{locked ? 'Unlock & Study' : 'Video Class & Practice'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenClassroom(item, 'recorded_video', 'recorded')}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <Video className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" />
                            <span>Recorded Class</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenClassroom(item, 'live_video', 'live')}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                          >
                            <Radio className="h-3.5 w-3.5" />
                            <span>Live Class</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* TAB 2: Mock Tests & AI Walkthrough */}
      {activeHubTab === 'mock' && (
        <div className="space-y-6">
          {/* Mock Test Generator Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
              <div>
                <h4 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  {activeExam.shortTitle} — Exam-Pattern Mock Test Generator
                </h4>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Balanced mix of MCQ, Concept-Based, and Statement-Based questions in{' '}
                  <strong>{effectiveLangName}</strong> with Voice-Narrated Whiteboard Walkthrough &amp;
                  Watermarked PDF.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-12">
              {/* Scope Selector */}
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  1. Mock Test Scope
                </label>
                <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 dark:border-slate-800 dark:bg-slate-950/60">
                  {(
                    [
                      ['topic', 'Topic-Wise'],
                      ['subject', 'Subject-Wise'],
                      ['full_length', 'Full-Length'],
                    ] as const
                  ).map(([scopeKey, label]) => {
                    const active = mockScope === scopeKey;
                    const isProScope = scopeKey === 'full_length' && subscriptionTier === 'free';
                    return (
                      <button
                        key={scopeKey}
                        type="button"
                        onClick={() => setMockScope(scopeKey)}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                        }`}
                      >
                        {isProScope && <Lock className="h-3 w-3 text-amber-400" />}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {mockScope === 'full_length'
                    ? '12 Mixed Questions across all 5 subjects · Pro Module'
                    : '6 Mixed Questions (MCQ + Concept + Statement) · Free Sample'}
                </p>
              </div>

              {/* Subject Selector */}
              <div className="md:col-span-4">
                <label
                  htmlFor="govt-mock-subject"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  2. Subject {mockScope === 'full_length' ? '(All Combined)' : ''}
                </label>
                <select
                  id="govt-mock-subject"
                  disabled={mockScope === 'full_length'}
                  value={mockSubject?.id || ''}
                  onChange={(e) => setMockSubjectId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 focus:border-[#1E3A8A] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getSubjectDisplayName(s)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Topic Selector (for topic scope) */}
              <div className="md:col-span-4">
                <label
                  htmlFor="govt-mock-topic"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  3. Chapter / Topic
                </label>
                <select
                  id="govt-mock-topic"
                  disabled={mockScope !== 'topic'}
                  value={mockTopicTitle}
                  onChange={(e) => setMockTopicTitle(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-900 focus:border-[#1E3A8A] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {mockSubjectItems.map((item) => (
                    <option key={item.id} value={item.title}>
                      Unit {item.chapterNumber}: {item.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Target Exam: <strong className="text-slate-800 dark:text-slate-200">{activeExam.shortTitle}</strong> · Negative Marking: {activeExam.pattern.negativeMarking}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {mockPaper && (
                  <button
                    type="button"
                    disabled={loadingMock}
                    onClick={() => void handleStartMockTest(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Fresh Paper</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={loadingMock}
                  onClick={() => void handleStartMockTest(false)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {loadingMock ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : mockScope === 'full_length' && subscriptionTier === 'free' ? (
                    <Lock className="h-4 w-4 text-amber-300" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                  <span>
                    {loadingMock
                      ? 'Preparing AI Mock Test...'
                      : mockScope === 'full_length' && subscriptionTier === 'free'
                        ? 'Unlock Full-Length Simulation (Pro)'
                        : 'Generate & Start Mock Test'}
                  </span>
                </button>
              </div>
            </div>

            {mockRetryStatus && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
              >
                {mockRetryStatus.message}
              </div>
            )}

            {mockLockedNotice && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/50">
                <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <Lock className="h-4 w-4 shrink-0 text-[#D97706]" />
                  <span>
                    Full-Length Govt Job Mock Tests (12-question multi-subject papers) require Pro
                    access. Topic-Wise &amp; Subject-Wise mock tests remain free!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onUpgradeClick}
                  className="rounded-lg bg-[#D97706] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  Unlock Pro
                </button>
              </div>
            )}

            {mockError && !mockLockedNotice && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{mockError}</span>
              </div>
            )}
          </div>

          {/* Interactive Mock Test Runner & Results */}
          {mockPaper && activeMockQuestion && (
            <div className="space-y-6">
              {/* Runner / Score Summary Header */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-semibold text-[#0D9488] dark:text-teal-400">
                      {mockPaper.examTitle} · {mockPaper.scopeLabel} · {mockPaper.languageName}
                    </p>
                    <h4 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                      {mockSubmitted
                        ? 'Mock Test Completed — Score & AI Answer Review'
                        : `Question ${currentMockIdx + 1} of ${mockPaper.questions.length}`}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold tabular-nums text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">
                      <Clock className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                      <span>{formatSeconds(elapsedSeconds)}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setActivePdfSpec(
                          buildGovtMockTestPdfSpec(
                            mockPaper,
                            selectedMockAnswers,
                            mockSubmitted ? mockScoreSummary : null
                          )
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
                      <span>Download Mock PDF</span>
                    </button>
                  </div>
                </div>

                {/* Submitted Performance Dashboard */}
                {mockSubmitted && mockScoreSummary && (
                  <div className="mt-5 space-y-5">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Total Score
                        </p>
                        <p className="mt-1 tabular-nums text-xl font-extrabold text-[#1E3A8A] dark:text-blue-400">
                          {mockScoreSummary.correct} / {mockScoreSummary.total}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Accuracy
                        </p>
                        <p className="mt-1 tabular-nums text-xl font-extrabold text-[#059669] dark:text-emerald-400">
                          {mockScoreSummary.accuracyPct}%
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Attempted
                        </p>
                        <p className="mt-1 tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                          {mockScoreSummary.attempted} / {mockScoreSummary.total}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Type Breakdown
                        </p>
                        <p className="mt-1 tabular-nums text-xs font-semibold text-slate-700 dark:text-slate-300">
                          MCQ {mockScoreSummary.byType.MCQ.correct}/{mockScoreSummary.byType.MCQ.total} · Concept{' '}
                          {mockScoreSummary.byType['Concept-Based'].correct}/
                          {mockScoreSummary.byType['Concept-Based'].total} · Statement{' '}
                          {mockScoreSummary.byType['Statement-Based'].correct}/
                          {mockScoreSummary.byType['Statement-Based'].total}
                        </p>
                      </div>
                    </div>

                    {/* Voice-Narrated Walkthrough Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
                      <div className="flex items-center gap-2.5">
                        <Presentation className="h-5 w-5 text-[#1E3A8A] dark:text-blue-400" />
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Voice-Narrated Whiteboard Walkthrough for Every Mock Question
                          </p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            Watch step-by-step solutions, shortcuts, and statement traps explained in{' '}
                            {effectiveLangName}.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setWalkthroughMode('recorded');
                            setShowMockWalkthrough(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                        >
                          <Video className="h-3.5 w-3.5" />
                          <span>Recorded Walkthrough</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setWalkthroughMode('live');
                            setShowMockWalkthrough(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          <Radio className="h-3.5 w-3.5" />
                          <span>Live Doubt Walkthrough</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Question Palette */}
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {mockPaper.questions.map((q, idx) => {
                    const isCurrent = idx === currentMockIdx;
                    const chosen = selectedMockAnswers[q.id];
                    const isAnswered = chosen !== undefined;
                    const isCorrect = mockSubmitted && chosen === q.correctIndex;
                    const isWrong = mockSubmitted && isAnswered && chosen !== q.correctIndex;

                    let paletteStyle =
                      'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
                    if (isCorrect) {
                      paletteStyle =
                        'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500';
                    } else if (isWrong) {
                      paletteStyle = 'border-rose-600 bg-rose-600 text-white dark:border-rose-500';
                    } else if (isAnswered) {
                      paletteStyle =
                        'border-[#0D9488] bg-[#0D9488]/15 text-[#0D9488] dark:border-teal-500 dark:text-teal-300';
                    }
                    if (isCurrent) {
                      paletteStyle += ' ring-2 ring-[#1E3A8A] ring-offset-1 dark:ring-blue-400';
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentMockIdx(idx)}
                        className={`h-8 w-8 rounded-lg border text-xs font-bold tabular-nums transition-all ${paletteStyle}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                {/* Active Question Card */}
                <div className="mt-5 rounded-xl border border-slate-200 bg-[#FBFBFD] p-5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-bold text-[#1E3A8A] dark:text-blue-400">
                      Q{currentMockIdx + 1} · {activeMockQuestion.questionType}
                      {activeMockQuestion.statementStyle
                        ? ` (${activeMockQuestion.statementStyle})`
                        : ''}
                    </span>
                    <span>
                      {activeMockQuestion.subjectLabel} · {activeMockQuestion.topicTag}
                    </span>
                  </div>

                  <p className="mt-2.5 text-base font-semibold leading-relaxed text-slate-900 dark:text-white">
                    {activeMockQuestion.question}
                  </p>

                  {activeMockQuestion.statements && activeMockQuestion.statements.length > 0 && (
                    <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
                      {activeMockQuestion.statements.map((st, sIdx) => (
                        <div key={sIdx} className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                          <span className="font-bold text-[#1E3A8A] dark:text-blue-400">
                            {st.label}:{' '}
                          </span>
                          <span>{st.text}</span>
                          {mockSubmitted && (
                            <span
                              className={`ml-2 font-semibold ${
                                st.isTrue
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              [{st.isTrue ? 'True' : 'False'} — {st.verification}]
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Options A/B/C/D */}
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {activeMockQuestion.options.map((opt, optIdx) => {
                      const chosen = selectedMockAnswers[activeMockQuestion.id];
                      const isSelected = chosen === optIdx;
                      const isRight = optIdx === activeMockQuestion.correctIndex;

                      let optClass =
                        'border-slate-200 bg-white text-slate-800 hover:border-[#1E3A8A] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200';
                      if (mockSubmitted) {
                        if (isRight) {
                          optClass =
                            'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100';
                        } else if (isSelected && !isRight) {
                          optClass =
                            'border-rose-500 bg-rose-50 text-rose-950 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-100';
                        }
                      } else if (isSelected) {
                        optClass =
                          'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A] dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={mockSubmitted}
                          onClick={() =>
                            setSelectedMockAnswers((prev) => ({
                              ...prev,
                              [activeMockQuestion.id]: optIdx,
                            }))
                          }
                          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-left text-xs font-medium transition-colors ${optClass}`}
                        >
                          <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current text-[11px] font-bold">
                            {OPTION_LETTERS[optIdx] || optIdx + 1}
                          </span>
                          <span className="flex-1 leading-relaxed">{opt}</span>
                          {mockSubmitted && isRight && (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          )}
                          {mockSubmitted && isSelected && !isRight && (
                            <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Verified Solution after Submission */}
                  {mockSubmitted && (
                    <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        Verified Answer: {OPTION_LETTERS[activeMockQuestion.correctIndex] || 'A'}
                      </p>
                      {activeMockQuestion.corePrinciple && (
                        <p className="text-slate-700 dark:text-slate-300">
                          <strong>Core Principle:</strong> {activeMockQuestion.corePrinciple}
                        </p>
                      )}
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                        <strong>Explanation:</strong> {activeMockQuestion.explanation}
                      </p>
                      {activeMockQuestion.whiteboardTrick && (
                        <p className="text-[#1E3A8A] dark:text-blue-300">
                          <strong>Whiteboard Trick:</strong> {activeMockQuestion.whiteboardTrick}
                        </p>
                      )}
                      {activeMockQuestion.distractorNote && (
                        <p className="text-amber-800 dark:text-amber-300">
                          <strong>Trap Check:</strong> {activeMockQuestion.distractorNote}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Prev / Next / Submit Controls */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={currentMockIdx === 0}
                        onClick={() => setCurrentMockIdx((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        disabled={currentMockIdx >= mockPaper.questions.length - 1}
                        onClick={() =>
                          setCurrentMockIdx((i) =>
                            Math.min(mockPaper.questions.length - 1, i + 1)
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {!mockSubmitted ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMockSubmitted(true);
                          setShowMockWalkthrough(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 dark:bg-teal-600"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>Submit &amp; Check Answers</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMockAnswers({});
                          setMockSubmitted(false);
                          setCurrentMockIdx(0);
                          setElapsedSeconds(0);
                          setShowMockWalkthrough(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Retake This Paper</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Embedded Voice-Narrated Whiteboard Walkthrough for Mock Test */}
              {mockSubmitted && showMockWalkthrough && mockWalkthroughLesson && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Mock Test Whiteboard Walkthrough ({mockPaper.examTitle})
                      </h4>
                      {mockPaper.language !== effectiveLang && (
                        <button
                          type="button"
                          onClick={() => void handleStartMockTest(true)}
                          disabled={loadingMock}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${loadingMock ? 'animate-spin' : ''}`} />
                          <span>Regenerate Questions in {effectiveLangName}</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        stopAllAppAudio();
                        setShowMockWalkthrough(false);
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    >
                      Hide Walkthrough
                    </button>
                  </div>

                  <GirlsTeacherWhiteboardStage
                    lesson={mockWalkthroughLesson}
                    language={effectiveLang}
                    onLanguageChange={(nextLang) => {
                      stopAllAppAudio();
                      if (!autoTranslateAI) {
                        setManualGovtLang(nextLang);
                      }
                      onLanguageChange?.(nextLang);
                    }}
                    initialMode={walkthroughMode}
                    onModeChange={setWalkthroughMode}
                    onAskLiveDoubt={async (question, slideContext, audioDataUrl, imageDataUrl) => {
                      if (imageDataUrl) {
                        return solveStudioImageDoubt({
                          track: 'GOVT_JOBS',
                          language: effectiveLang,
                          promptText: question,
                          slideContext: `${activeExam.shortTitle} Mock Test (${slideContext})`,
                          imageDataUrl,
                          audioDataUrl,
                          authToken,
                        });
                      }
                      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                      if (authToken) headers.Authorization = `Bearer ${authToken}`;
                      const { ok, data } = await fetchAIWithRetry<{
                        transcribedVoice?: string;
                        reply?: string;
                      }>(
                        '/api/ai/teach-followup',
                        {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({
                            chapterTitle: `${activeExam.shortTitle} Mock Test (${slideContext})`,
                            subjectName: mockPaper.scopeLabel,
                            track: 'GOVT_JOBS',
                            classLabel: activeExam.title,
                            language: effectiveLang,
                            question,
                            audioDataUrl,
                          }),
                        },
                        { language: effectiveLang, maxRetries: 3 }
                      );
                      if (!ok || !data.reply) return null;
                      return {
                        reply: data.reply,
                        transcribedVoice: data.transcribedVoice,
                      };
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Recorded & Live Classes (Voice-Narrated Slideshow) */}
      {activeHubTab === 'classes' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label
                  htmlFor="live-class-subject"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  1. Subject ({activeExam.shortTitle})
                </label>
                <select
                  id="live-class-subject"
                  value={liveClassSubject?.id || ''}
                  onChange={(e) => {
                    stopAllAppAudio();
                    setLiveClassSubjectId(e.target.value);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {getSubjectDisplayName(s)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-5">
                <label
                  htmlFor="live-class-chapter"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  2. সূচীপত্ৰ Chapter / Unit
                </label>
                <select
                  id="live-class-chapter"
                  value={activeLiveChapterItem?.id || ''}
                  onChange={(e) => {
                    stopAllAppAudio();
                    setLiveClassChapterId(e.target.value);
                  }}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {liveSubjectItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      Unit {item.chapterNumber}: {item.title}{' '}
                      {!item.isFreeSample && subscriptionTier === 'free' ? '(Pro)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  3. Class Mode
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 dark:border-slate-800 dark:bg-slate-950/60">
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAppAudio();
                      setLiveClassMode('recorded');
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                      liveClassMode === 'recorded'
                        ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>Recorded</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopAllAppAudio();
                      setLiveClassMode('live');
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${
                      liveClassMode === 'live'
                        ? 'bg-[#D97706] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span>Live</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Gated Pro State or Live/Recorded Whiteboard Stage */}
          {activeLiveChapterItem &&
          !activeLiveChapterItem.isFreeSample &&
          subscriptionTier === 'free' ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-8 text-center dark:border-amber-900 dark:bg-amber-950/40">
              <Lock className="mx-auto h-8 w-8 text-[#D97706]" />
              <h4 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                Pro Exam Unit — {activeLiveChapterItem.title}
              </h4>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-600 dark:text-slate-300">
                Units 1 and 2 of every subject are free samples. Unlock Pro to access all Recorded &amp;
                Live Voice-Narrated Slideshow classes across {activeExam.shortTitle}.
              </p>
              <button
                type="button"
                onClick={onUpgradeClick}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
              >
                <Award className="h-3.5 w-3.5" />
                <span>Unlock Pro Access</span>
              </button>
            </div>
          ) : loadingLiveLesson ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1E3A8A] dark:text-blue-400" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Preparing Voice-Narrated Slideshow Class in {effectiveLangName}...
              </p>
              {liveRetryStatus && (
                <p className="mt-2 text-xs font-medium text-amber-800 dark:text-amber-200">
                  {liveRetryStatus.message}
                </p>
              )}
            </div>
          ) : liveLessonError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900 dark:bg-rose-950/40">
              <p className="text-sm font-medium text-rose-800 dark:text-rose-200">
                {liveLessonError}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                {liveLessonLocked ? (
                  <button
                    type="button"
                    onClick={onUpgradeClick}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    <Award className="h-3.5 w-3.5" />
                    <span>Unlock Pro Access</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void loadClassLesson(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Retry Live Class</span>
                    </button>
                    <button
                      type="button"
                      onClick={activateLiveFallbackLesson}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Start Instant Syllabus Live Class</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : liveLesson ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <GirlsTeacherWhiteboardStage
                lesson={liveLesson}
                chapterMeta={{
                  chapterNumber: activeLiveChapterItem?.chapterNumber,
                }}
                language={effectiveLang}
                onLanguageChange={(nextLang) => {
                  stopAllAppAudio();
                  if (!autoTranslateAI) {
                    setManualGovtLang(nextLang);
                  }
                  onLanguageChange?.(nextLang);
                }}
                initialMode={liveClassMode}
                onModeChange={setLiveClassMode}
                onAskLiveDoubt={async (question, slideContext, audioDataUrl, imageDataUrl) => {
                  if (imageDataUrl) {
                    return solveStudioImageDoubt({
                      track: 'GOVT_JOBS',
                      language: effectiveLang,
                      promptText: question,
                      slideContext: `${liveLesson.chapterTitle} (${slideContext})`,
                      imageDataUrl,
                      audioDataUrl,
                      authToken,
                    });
                  }
                  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                  if (authToken) headers.Authorization = `Bearer ${authToken}`;
                  const { ok, data } = await fetchAIWithRetry<{
                    transcribedVoice?: string;
                    reply?: string;
                  }>(
                    '/api/ai/teach-followup',
                    {
                      method: 'POST',
                      headers,
                      body: JSON.stringify({
                        chapterTitle: `${liveLesson.chapterTitle} (${slideContext})`,
                        subjectName: liveClassSubject
                          ? getSubjectDisplayName(liveClassSubject)
                          : 'Govt Jobs',
                        track: 'GOVT_JOBS',
                        classLabel: activeExam.title,
                        language: effectiveLang,
                        question,
                        audioDataUrl,
                      }),
                    },
                    { language: effectiveLang, maxRetries: 3 }
                  );
                  if (!ok || !data.reply) return null;
                  return {
                    reply: data.reply,
                    transcribedVoice: data.transcribedVoice,
                  };
                }}
              />
            </div>
          ) : null}
        </div>
      )}

      <WatermarkedPdfModal
        open={Boolean(activePdfSpec)}
        onClose={() => setActivePdfSpec(null)}
        spec={activePdfSpec}
      />
    </div>
  );
};
