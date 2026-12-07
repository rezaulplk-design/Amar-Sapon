import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileText,
  Globe,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  Radio,
  RefreshCw,
  Send,
  Video,
} from 'lucide-react';
import {
  getDefaultSyllabusIndex,
  getSubjectsForTrackAndClass,
  TRACK_CLASSES_AND_STAGES,
} from '../data/curriculumCatalog';
import { LIVE_SESSIONS } from '../data/syllabusData';
import { LANGUAGES, TRACK_META, UI_TRANSLATIONS } from '../data/translations';
import {
  AITeachingLesson,
  BlogVideoLaunchRequest,
  ExamTrack,
  LanguageCode,
  LiveQAMessage,
  LiveSession,
  SavedQAEntry,
  SubscriptionTier,
  SyllabusChapter,
  SyllabusIndexItem,
} from '../types/edu';
import { fetchAIWithRetry, RetryStatusInfo } from '../utils/aiFetch';
import { stopAllAppAudio } from '../utils/audioPlayer';
import { buildLessonPdfSpec } from '../utils/pdfExport';
import { RecordedVideoSection } from '../recorded-video/RecordedVideoSection';
import {
  buildRecordedFallbackLesson,
  loadRecordedLessonForClassroom,
} from '../recorded-video/recordedLessonStore';
import { LiveVideoSection } from '../live-video/LiveVideoSection';
import {
  requestLiveSessionChatReply,
  resolveLiveClassroomDoubt,
} from '../live-video/liveSessionEngine';
import { BrandLogo } from './BrandLogo';
import { SyllabusWorkspace } from './SyllabusWorkspace';
import { WatermarkedPdfModal } from './WatermarkedPdfModal';

interface ClassesHubProps {
  chapters: SyllabusChapter[];
  selectedTrack: ExamTrack;
  language: LanguageCode;
  autoTranslateAI: boolean;
  subscriptionTier: SubscriptionTier;
  authToken: string | null;
  completedTopicIds: string[];
  savedQAs: SavedQAEntry[];
  onToggleTopic: (topicId: string) => void;
  onToggleSaveQA: (entry: SavedQAEntry) => void;
  onSelectTrack: (track: ExamTrack) => void;
  onLanguageChange?: (lang: LanguageCode) => void;
  onUpgradeClick: () => void;
  launchRequest?: BlogVideoLaunchRequest | null;
  onLaunchRequestHandled?: () => void;
}


function getDefaultStudioClassId(track: ExamTrack): string {
  if (track === 'SEBA' || track === 'CBSE') return 'X';
  if (track === 'JEE' || track === 'NEET') return 'XI';
  if (track === 'UPSC') return 'PRELIMS';
  if (track === 'APSC') return 'APSC_PRELIMS';
  return 'ADRE';
}

const STUDIO_TRACK_KEYS: ExamTrack[] = ['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'];

export const ClassesHub: React.FC<ClassesHubProps> = ({
  chapters,
  selectedTrack,
  language,
  autoTranslateAI,
  subscriptionTier,
  authToken,
  completedTopicIds,
  savedQAs,
  onToggleTopic,
  onToggleSaveQA,
  onSelectTrack,
  onLanguageChange,
  onUpgradeClick,
  launchRequest,
  onLaunchRequestHandled,
}) => {
  const ui = UI_TRANSLATIONS[language];
  const [subView, setSubView] = useState<'classroom' | 'video' | 'live'>('classroom');
  const [autoPopUpNonce, setAutoPopUpNonce] = useState<number>(0);
  const [manualStudioLang, setManualStudioLang] = useState<LanguageCode | null>(null);
  const effectiveLang: LanguageCode = autoTranslateAI
    ? language
    : manualStudioLang ?? language;

  // Reference Source Selector (Track -> Class/Stage -> Subject -> সূচীপত্ৰ Chapter) for Recorded & Live Video Class
  const [studioClassId, setStudioClassId] = useState<string>(() =>
    getDefaultStudioClassId(selectedTrack)
  );
  const [studioSubjectId, setStudioSubjectId] = useState<string>('');
  const [studioChapterId, setStudioChapterId] = useState<string>('');
  const studioRequestSeqRef = useRef<number>(0);
  const [studioLesson, setStudioLesson] = useState<AITeachingLesson | null>(null);
  const [studioPdfOpen, setStudioPdfOpen] = useState<boolean>(false);
  const [loadingStudioLesson, setLoadingStudioLesson] = useState<boolean>(false);
  const [studioRetryStatus, setStudioRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [usingStudioFallback, setUsingStudioFallback] = useState<boolean>(false);

  useEffect(() => {
    setManualStudioLang(null);
  }, [language, autoTranslateAI]);

  const studioClassOptions = TRACK_CLASSES_AND_STAGES[selectedTrack];
  const effectiveStudioClassId = useMemo(() => {
    return studioClassOptions.some((c) => c.id === studioClassId)
      ? studioClassId
      : getDefaultStudioClassId(selectedTrack);
  }, [studioClassOptions, studioClassId, selectedTrack]);

  const studioSubjects = useMemo(
    () => getSubjectsForTrackAndClass(selectedTrack, effectiveStudioClassId),
    [selectedTrack, effectiveStudioClassId]
  );

  const effectiveStudioSubjectId = useMemo(() => {
    return studioSubjects.some((s) => s.id === studioSubjectId)
      ? studioSubjectId
      : studioSubjects[0]?.id ?? '';
  }, [studioSubjects, studioSubjectId]);

  const activeStudioClassObj =
    studioClassOptions.find((c) => c.id === effectiveStudioClassId) || studioClassOptions[0];
  const activeStudioSubjectObj =
    studioSubjects.find((s) => s.id === effectiveStudioSubjectId) || studioSubjects[0];

  const studioChapterList: SyllabusIndexItem[] = useMemo(() => {
    if (!activeStudioSubjectObj) return [];
    const base = getDefaultSyllabusIndex(
      selectedTrack,
      effectiveStudioClassId,
      activeStudioSubjectObj
    );
    const targetSubjToken = activeStudioSubjectObj.name.toLowerCase().split(' ')[0];
    const targetClassLabel = (activeStudioClassObj?.label || '').toLowerCase();
    const targetClassToken = effectiveStudioClassId.toLowerCase();
    const matchingChapters = chapters.filter((c) => {
      if (c.track !== selectedTrack) return false;
      if (!c.subject.toLowerCase().includes(targetSubjToken)) return false;
      if (!c.classOrLevel || !targetClassLabel) return true;
      const cl = c.classOrLevel.toLowerCase();
      return (
        cl === targetClassLabel ||
        cl.includes(`class ${targetClassToken}`) ||
        cl.endsWith(` ${targetClassToken}`) ||
        cl === targetClassToken
      );
    });
    for (const sc of matchingChapters) {
      if (!base.some((b) => b.linkedChapterId === sc.id || b.id === sc.id)) {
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
    return base.sort((a, b) => a.chapterNumber - b.chapterNumber);
  }, [chapters, selectedTrack, effectiveStudioClassId, activeStudioClassObj, activeStudioSubjectObj]);

  const activeStudioChapter: SyllabusIndexItem | undefined = useMemo(() => {
    if (studioChapterList.length === 0) return undefined;
    return (
      studioChapterList.find((ch) => ch.id === studioChapterId) || studioChapterList[0]
    );
  }, [studioChapterList, studioChapterId]);

  const isStudioChapterLocked = Boolean(
    activeStudioChapter && !activeStudioChapter.isFreeSample && subscriptionTier === 'free'
  );

  useEffect(() => {
    if (launchRequest) return;
    setStudioClassId(getDefaultStudioClassId(selectedTrack));
    setStudioSubjectId('');
    setStudioChapterId('');
  }, [selectedTrack, launchRequest]);

  useEffect(() => {
    if (!launchRequest) return;
    const targetTrack = launchRequest.track;
    const classOptions = TRACK_CLASSES_AND_STAGES[targetTrack];
    const reqClassLower = (launchRequest.classLabel || '').toLowerCase();
    const matchedClass =
      classOptions.find(
        (c) =>
          c.label.toLowerCase() === reqClassLower ||
          reqClassLower.includes(c.id.toLowerCase()) ||
          c.label.toLowerCase().includes(reqClassLower)
      ) ||
      classOptions.find((c) => c.id === getDefaultStudioClassId(targetTrack)) ||
      classOptions[0];

    const resolvedClassId = matchedClass?.id || getDefaultStudioClassId(targetTrack);
    const subjOptions = getSubjectsForTrackAndClass(targetTrack, resolvedClassId);
    const reqSubjLower = (launchRequest.subject || '').toLowerCase();
    const firstWord = reqSubjLower.split(/[\s&(/-]+/)[0] || '';
    const matchedSubj =
      subjOptions.find((s) => s.name.toLowerCase() === reqSubjLower) ||
      subjOptions.find(
        (s) =>
          (reqSubjLower && s.name.toLowerCase().includes(reqSubjLower)) ||
          (firstWord.length >= 3 && s.name.toLowerCase().includes(firstWord))
      ) ||
      subjOptions[0];

    setSubView('video');
    setStudioClassId(resolvedClassId);
    if (matchedSubj) {
      setStudioSubjectId(matchedSubj.id);
      const baseIndex = getDefaultSyllabusIndex(targetTrack, resolvedClassId, matchedSubj);
      const chapTitleLower = (launchRequest.chapterTitle || '').toLowerCase();
      const chapIdTarget = (launchRequest.chapterId || '').toLowerCase();
      const matchedChap =
        baseIndex.find(
          (ch) =>
            (chapIdTarget &&
              (ch.id.toLowerCase() === chapIdTarget ||
                (ch.linkedChapterId || '').toLowerCase() === chapIdTarget)) ||
            (chapTitleLower && ch.title.toLowerCase().includes(chapTitleLower))
        ) || baseIndex[0];
      if (matchedChap) {
        setStudioChapterId(matchedChap.id);
      } else {
        setStudioChapterId('');
      }
    }
    if (!autoTranslateAI) {
      setManualStudioLang(launchRequest.language);
    }
    setAutoPopUpNonce(launchRequest.openPopUpNonce);
    onLaunchRequestHandled?.();
  }, [launchRequest, autoTranslateAI, onLaunchRequestHandled]);

  const activateStudioFallbackLesson = () => {
    if (!activeStudioChapter || !activeStudioSubjectObj || !activeStudioClassObj) return;
    const chapterStorageId = activeStudioChapter.linkedChapterId || activeStudioChapter.id;
    const fallback = buildRecordedFallbackLesson({
      board: selectedTrack,
      classLevel: activeStudioClassObj.label,
      subjectName: activeStudioSubjectObj.name,
      chapterStorageId,
      chapterTitle: activeStudioChapter.title,
      briefOverview: activeStudioChapter.briefOverview,
      subtopics: activeStudioChapter.subtopics,
      author: activeStudioChapter.author,
      pageNumber: activeStudioChapter.pageNumber,
      textbookTitle: activeStudioChapter.textbookTitle,
      language: effectiveLang,
    });
    setStudioLesson(fallback);
    setStudioError(null);
    setLoadingStudioLesson(false);
    setUsingStudioFallback(false);
  };

  const loadStudioLesson = async (forceReload = false) => {
    if (!activeStudioChapter || !activeStudioSubjectObj || !activeStudioClassObj) {
      setStudioError('Please select a valid Track, Class, Subject, and Chapter.');
      return;
    }
    if (isStudioChapterLocked) {
      setStudioLesson(null);
      return;
    }

    const chapterStorageId = activeStudioChapter.linkedChapterId || activeStudioChapter.id;
    const reqSeq = ++studioRequestSeqRef.current;

    setStudioLesson((prev) => {
      if (!prev || prev.chapterId !== chapterStorageId) return null;
      const rawLang = (prev.languageName || '').trim().toLowerCase();
      if (effectiveLang === 'as' && (rawLang.includes('assam') || rawLang.includes('অসমীয়া') || rawLang === 'as')) return prev;
      if (effectiveLang === 'hi' && (rawLang.includes('hindi') || rawLang.includes('हिन्दी') || rawLang === 'hi')) return prev;
      if (effectiveLang === 'bn' && (rawLang.includes('bangla') || rawLang.includes('bengali') || rawLang.includes('বাংলা') || rawLang === 'bn')) return prev;
      if (effectiveLang === 'en' && (rawLang.includes('english') || rawLang === 'en')) return prev;
      return null;
    });

    if (!forceReload) {
      setStudioError(null);
    }
    setLoadingStudioLesson(true);
    setStudioRetryStatus(null);
    setUsingStudioFallback(false);

    try {
      const result = await loadRecordedLessonForClassroom({
        board: selectedTrack,
        classLevel: activeStudioClassObj.label,
        subjectName: activeStudioSubjectObj.name,
        chapterStorageId,
        chapterTitle: activeStudioChapter.title,
        briefOverview: activeStudioChapter.briefOverview,
        subtopics: activeStudioChapter.subtopics,
        author: activeStudioChapter.author,
        pageNumber: activeStudioChapter.pageNumber,
        textbookTitle: activeStudioChapter.textbookTitle,
        isFreeSample: activeStudioChapter.isFreeSample,
        language: effectiveLang,
        authToken,
        forceReload,
        isCurrentRequest: () => studioRequestSeqRef.current === reqSeq,
        onInstantFallback: (fallbackLesson) => {
          if (studioRequestSeqRef.current !== reqSeq) return;
          setStudioLesson(fallbackLesson);
          setStudioError(null);
          setLoadingStudioLesson(false);
          setUsingStudioFallback(false);
        },
      });
      if (studioRequestSeqRef.current !== reqSeq) return;
      setStudioLesson(result.lesson);
      setStudioError(null);
      setUsingStudioFallback(false);
    } catch {
      if (studioRequestSeqRef.current === reqSeq) {
        activateStudioFallbackLesson();
      }
    } finally {
      if (studioRequestSeqRef.current === reqSeq) {
        setStudioRetryStatus(null);
        setLoadingStudioLesson(false);
      }
    }
  };

  useEffect(() => {
    if (subView !== 'video' && subView !== 'live') return;
    if (!activeStudioChapter || isStudioChapterLocked) return;
    void loadStudioLesson();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subView, activeStudioChapter?.id, effectiveLang, isStudioChapterLocked]);

  // Live class & replay archive state
  const [sessionFilter, setSessionFilter] = useState<'ALL' | 'LIVE' | 'UPCOMING' | 'REPLAY'>('ALL');
  const [activeLiveSession, setActiveLiveSession] = useState<LiveSession>(LIVE_SESSIONS[0]);
  const [liveQuestion, setLiveQuestion] = useState('');
  const [liveSending, setLiveSending] = useState(false);
  const [liveChat, setLiveChat] = useState<LiveQAMessage[]>([
    {
      id: 'msg-init-1',
      sessionId: 'live-seba-hslc',
      sender: 'আমাৰ সপোন · Classroom Mentor',
      role: 'mentor',
      text: 'নমস্কাৰ! লাইভ ক্লাছলৈ স্বাগতম। পাঠ্যপুথিৰ সূচীপত্ৰ বা অনুশীলনীৰ যিকোনো প্ৰশ্ন তলত সোধক।',
      timestamp: '10:02 AM',
    },
  ]);

  useEffect(() => {
    return () => {
      stopAllAppAudio();
    };
  }, []);

  useEffect(() => {
    stopAllAppAudio();
  }, [language, subView]);

  const handleStageLiveDoubt = async (
    questionText: string,
    slideContext: string,
    audioDataUrl?: string,
    imageDataUrl?: string
  ): Promise<{ reply: string; transcribedVoice?: string } | null> => {
    const chapterStorageId =
      activeStudioChapter?.linkedChapterId || activeStudioChapter?.id || 'chapter';
    return resolveLiveClassroomDoubt({
      track: selectedTrack,
      classLabel: activeStudioClassObj?.label || '',
      subjectName: activeStudioSubjectObj?.name || '',
      chapterId: chapterStorageId,
      chapterTitle: activeStudioChapter?.title || 'Chapter',
      slideContext,
      sessionTitle: activeLiveSession.title,
      language: effectiveLang,
      questionText,
      audioDataUrl,
      imageDataUrl,
      authToken,
      teacherName: 'Amar Sapon Voice Narrator',
      persistToHistory: true,
    });
  };

  const handlePostLiveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveQuestion.trim()) return;
    const text = liveQuestion.trim();
    setLiveQuestion('');
    const studentMsg: LiveQAMessage = {
      id: `q-${Date.now()}`,
      sessionId: activeLiveSession.id,
      sender: 'You',
      role: 'student',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setLiveChat((prev) => [...prev, studentMsg]);
    setLiveSending(true);
    try {
      const reply = await requestLiveSessionChatReply({
        sessionTitle: activeLiveSession.title,
        track: activeLiveSession.track,
        classLabel: activeStudioClassObj?.label || '',
        subjectName: activeStudioSubjectObj?.name || '',
        chapterTitle: activeStudioChapter?.title || '',
        language: effectiveLang,
        question: text,
        authToken,
      });
      setLiveChat((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sessionId: activeLiveSession.id,
          sender: `${activeLiveSession.instructor} · AI Classroom Assistant`,
          role: 'mentor',
          text:
            reply ||
            'Could not reach live AI teacher right now — please click Ask Doubt in the Live Classroom above to retry.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      setLiveChat((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sessionId: activeLiveSession.id,
          sender: `${activeLiveSession.instructor} · AI Classroom Assistant`,
          role: 'mentor',
          text: 'Network interruption — please try submitting your question again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLiveSending(false);
    }
  };

  const filteredSessions = LIVE_SESSIONS.filter((s) =>
    sessionFilter === 'ALL' ? true : s.status === sessionFilter
  );

  const langLabel = LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName || 'অসমীয়া';

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BrandLogo className="h-7 w-7" />
            <span className="brand-wordmark text-lg font-extrabold">আমাৰ সপোন</span>
            <span className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
              Amar Sapon · {TRACK_META[selectedTrack].shortLabel} · {langLabel}
            </span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {subView === 'classroom'
              ? `${ui.selectClassLabel} & ${ui.allSubjectsLabel}`
              : subView === 'video'
                ? ui.videoClassesTitle
                : ui.liveClassesTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              stopAllAppAudio();
              setSubView('classroom');
            }}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subView === 'classroom'
                ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Class I–XII &amp; AI Class
          </button>
          <button
            type="button"
            onClick={() => {
              stopAllAppAudio();
              setSubView('video');
            }}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subView === 'video'
                ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Recorded Video Slideshow
          </button>
          <button
            type="button"
            onClick={() => {
              stopAllAppAudio();
              setSubView('live');
            }}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subView === 'live'
                ? 'bg-[#0D9488] text-white shadow-xs dark:bg-teal-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Live Video Slideshow
          </button>
        </div>
      </div>

      {subView === 'classroom' && (
        <SyllabusWorkspace
          chapters={chapters}
          selectedTrack={selectedTrack}
          language={language}
          autoTranslateAI={autoTranslateAI}
          subscriptionTier={subscriptionTier}
          authToken={authToken}
          completedTopicIds={completedTopicIds}
          savedQAs={savedQAs}
          onToggleTopic={onToggleTopic}
          onToggleSaveQA={onToggleSaveQA}
          onSelectTrack={onSelectTrack}
          onLanguageChange={onLanguageChange}
          onUpgradeClick={onUpgradeClick}
          compactHeader
        />
      )}

      {(subView === 'video' || subView === 'live') && (
        <div className="mb-8 space-y-6">
          {/* Reference Source Selector Bar (Track -> Class -> Subject -> সূচীপত্ৰ Chapter) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-300">
                  Reference Textbook &amp; সূচীপত্ৰ Source
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onLanguageChange && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                    <Globe className="h-3.5 w-3.5 text-[#0D9488] dark:text-teal-400" />
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {ui.mediumLabel}:
                    </span>
                    <select
                      aria-label="Select video class medium"
                      value={effectiveLang}
                      onChange={(e) => {
                        const nextLang = e.target.value as LanguageCode;
                        stopAllAppAudio();
                        if (!autoTranslateAI) {
                          setManualStudioLang(nextLang);
                        }
                        onLanguageChange(nextLang);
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
                )}
                <button
                  type="button"
                  onClick={() => void loadStudioLesson(true)}
                  disabled={loadingStudioLesson || isStudioChapterLocked}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingStudioLesson ? 'animate-spin' : ''}`} />
                  <span>Reload Lesson</span>
                </button>

                {studioLesson && (
                  <button
                    type="button"
                    onClick={() =>
                      isStudioChapterLocked ? onUpgradeClick() : setStudioPdfOpen(true)
                    }
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                  >
                    {isStudioChapterLocked ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <FileText className="h-3 w-3" />
                    )}
                    <span>{isStudioChapterLocked ? 'Upgrade PDF' : ui.exportPdf}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Track / Exam
                </label>
                <select
                  aria-label="Select reference track"
                  value={selectedTrack}
                  onChange={(e) => onSelectTrack(e.target.value as ExamTrack)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {STUDIO_TRACK_KEYS.map((tk) => (
                    <option key={tk} value={tk}>
                      {TRACK_META[tk].shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {ui.selectClassLabel}
                </label>
                <select
                  aria-label="Select reference class"
                  value={effectiveStudioClassId}
                  onChange={(e) => {
                    setStudioClassId(e.target.value);
                    setStudioSubjectId('');
                    setStudioChapterId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {studioClassOptions.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {ui.allSubjectsLabel}
                </label>
                <select
                  aria-label="Select reference subject"
                  value={effectiveStudioSubjectId}
                  onChange={(e) => {
                    setStudioSubjectId(e.target.value);
                    setStudioChapterId('');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {studioSubjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.nativeNames[language] || subj.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  সূচীপত্ৰ (Chapter / Topic)
                </label>
                <select
                  aria-label="Select reference chapter from সূচীপত্ৰ"
                  value={activeStudioChapter?.id || ''}
                  onChange={(e) => setStudioChapterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {studioChapterList.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.chapterNumber}. {ch.title}
                      {!ch.isFreeSample && subscriptionTier === 'free' ? ' (Pro)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {isStudioChapterLocked ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <Lock className="mx-auto h-8 w-8 text-amber-600 dark:text-amber-400" />
              <h4 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                Pro Reference Chapter — Unlock Full Video &amp; Live Class
              </h4>
              <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600 dark:text-slate-400">
                Chapters 1–2 of every subject are free sample Video &amp; Live Classes. Select Chapter 1 or 2 above, or upgrade to Pro to unlock all সূচীপত্ৰ chapters.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                {studioChapterList[0] && (
                  <button
                    type="button"
                    onClick={() => setStudioChapterId(studioChapterList[0].id)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Open Free Sample (Ch. 1)
                  </button>
                )}
                <button
                  type="button"
                  onClick={onUpgradeClick}
                  className="rounded-lg bg-indigo-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  Upgrade to Pro
                </button>
              </div>
            </div>
          ) : loadingStudioLesson ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-indigo-800 dark:text-indigo-400" />
              <h4 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                Loading {activeStudioChapter?.title}...
              </h4>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Preparing Whiteboard &amp; Presentation in {langLabel}.
              </p>
            </div>
          ) : studioError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-900 dark:bg-rose-950/40">
              <AlertCircle className="mx-auto h-6 w-6 text-rose-600 dark:text-rose-400" />
              <p className="mt-2 text-sm font-medium text-rose-800 dark:text-rose-200">
                {studioError}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void loadStudioLesson(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry AI Classroom</span>
                </button>
                <button
                  type="button"
                  onClick={activateStudioFallbackLesson}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-medium text-white hover:bg-teal-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Start Instant Syllabus Live Class</span>
                </button>
              </div>
            </div>
          ) : studioLesson ? (
            <div className="space-y-3">
              {subView === 'video' ? (
                <RecordedVideoSection
                  key={`recorded-${studioLesson.chapterId}-${effectiveLang}`}
                  lesson={studioLesson}
                  chapterMeta={{
                    chapterNumber: activeStudioChapter?.chapterNumber,
                    author: activeStudioChapter?.author,
                    pageNumber: activeStudioChapter?.pageNumber,
                    textbookTitle: activeStudioChapter?.textbookTitle,
                  }}
                  completedTopicIds={completedTopicIds}
                  onToggleTopic={onToggleTopic}
                  cacheMeta={{
                    board: selectedTrack,
                    classLevel: activeStudioClassObj?.label || '',
                    subject: activeStudioSubjectObj?.name || '',
                    chapterKey: activeStudioChapter?.linkedChapterId || activeStudioChapter?.id || studioLesson.chapterId,
                  }}
                  language={effectiveLang}
                  onLanguageChange={(nextLang) => {
                    stopAllAppAudio();
                    if (!autoTranslateAI) {
                      setManualStudioLang(nextLang);
                    }
                    onLanguageChange?.(nextLang);
                  }}
                  onSwitchToLive={() => {
                    stopAllAppAudio();
                    setSubView('live');
                  }}
                  showModeHeaderBadge
                  autoOpenPopUpNonce={autoPopUpNonce}
                />
              ) : (
                <LiveVideoSection
                  key={`live-${studioLesson.chapterId}-${effectiveLang}`}
                  lesson={studioLesson}
                  chapterMeta={{
                    chapterNumber: activeStudioChapter?.chapterNumber,
                    author: activeStudioChapter?.author,
                    pageNumber: activeStudioChapter?.pageNumber,
                    textbookTitle: activeStudioChapter?.textbookTitle,
                  }}
                  completedTopicIds={completedTopicIds}
                  onToggleTopic={onToggleTopic}
                  cacheMeta={{
                    board: selectedTrack,
                    classLevel: activeStudioClassObj?.label || '',
                    subject: activeStudioSubjectObj?.name || '',
                    chapterKey: activeStudioChapter?.linkedChapterId || activeStudioChapter?.id || studioLesson.chapterId,
                  }}
                  language={effectiveLang}
                  onLanguageChange={(nextLang) => {
                    stopAllAppAudio();
                    if (!autoTranslateAI) {
                      setManualStudioLang(nextLang);
                    }
                    onLanguageChange?.(nextLang);
                  }}
                  onSwitchToRecorded={() => {
                    stopAllAppAudio();
                    setSubView('video');
                  }}
                  showModeHeaderBadge
                  authToken={authToken}
                  onAskLiveDoubt={handleStageLiveDoubt}
                />
              )}
            </div>
          ) : null}
        </div>
      )}

      {subView === 'live' && (
        <div className="space-y-8">
          {/* Filter tabs */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 sm:w-fit dark:bg-slate-800">
            {(
              [
                ['ALL', 'All Sessions'],
                ['LIVE', 'Live Now'],
                ['UPCOMING', 'Upcoming'],
                ['REPLAY', 'Recorded Replays'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSessionFilter(key)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  sessionFilter === key
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredSessions.map((session) => {
              const locked = session.isPremiumOnly && subscriptionTier === 'free';
              return (
                <article
                  key={session.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex flex-col justify-between bg-gradient-to-br from-[#0F2557] via-[#1E3A8A] to-[#0D9488] p-4 text-white">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-white">
                        <Radio className="h-3 w-3 text-amber-300" />
                        <span>{session.status}</span>
                      </span>
                      <span className="rounded-md bg-white/15 px-2 py-0.5 text-blue-100">
                        {session.track} · {session.durationLabel}
                      </span>
                    </div>
                    <p className="mt-3 line-clamp-1 text-xs font-medium text-blue-100">
                      PPT Slideshow &amp; Step-by-Step Board Notes
                    </p>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {session.title}
                    </h3>
                    <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {session.topicSummary}
                    </p>
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                      {session.scheduleLabel}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        if (locked) {
                          onUpgradeClick();
                          return;
                        }
                        setActiveLiveSession(session);
                        window.setTimeout(() => {
                          document
                            .getElementById('classes-live-doubt-box')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }, 40);
                      }}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-900 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:bg-indigo-600"
                    >
                      {locked ? (
                        <>
                          <Lock className="h-3.5 w-3.5" />
                          <span>Unlock Pro Session</span>
                        </>
                      ) : (
                        <>
                          <Radio className="h-3.5 w-3.5" />
                          <span>
                            {session.status === 'REPLAY' ? 'Watch Replay & Q&A' : 'Open Live Doubt Box'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Interactive Live Q&A / Doubt Box */}
          <div
            id="classes-live-doubt-box"
            className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium text-indigo-800 dark:text-indigo-400">
                  Interactive Classroom Q&amp;A · {activeLiveSession.status}
                </p>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {activeLiveSession.title}
                </h3>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeLiveSession.track} · {activeLiveSession.scheduleLabel}
              </span>
            </div>

            <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
              {liveChat.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg border p-3.5 text-sm ${
                    msg.role === 'mentor'
                      ? 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-900 dark:bg-indigo-950/30'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {msg.sender}
                    </span>
                    <span className="tabular-nums">{msg.timestamp}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{msg.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handlePostLiveQuestion} className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <MessageSquare className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={liveQuestion}
                  onChange={(e) => setLiveQuestion(e.target.value)}
                  placeholder={`Ask a live question in ${langLabel}...`}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                disabled={liveSending}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-indigo-900 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-800 disabled:opacity-50 dark:bg-indigo-600"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{liveSending ? 'Replying...' : 'Send Doubt'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      <WatermarkedPdfModal
        open={studioPdfOpen}
        onClose={() => setStudioPdfOpen(false)}
        spec={
          studioLesson && activeStudioClassObj && activeStudioSubjectObj
            ? buildLessonPdfSpec(
                studioLesson,
                TRACK_META[selectedTrack].shortLabel,
                activeStudioClassObj.label,
                activeStudioSubjectObj.name
              )
            : null
        }
        isLocked={isStudioChapterLocked}
        onUpgradeClick={onUpgradeClick}
      />
    </section>
  );
};
