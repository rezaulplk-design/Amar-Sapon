import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Atom,
  Award,
  BookOpen,
  Bookmark,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  FileText,
  Globe,
  GraduationCap,
  Landmark,
  Languages,
  Layers,
  ListOrdered,
  Loader2,
  Lock,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  getDefaultSyllabusIndex,
  getSubjectsForTrackAndClass,
  PRESET_SYLLABUS_INDEXES,
  TRACK_CLASSES_AND_STAGES,
} from '../data/curriculumCatalog';
import { LANGUAGES, TRACK_META, UI_TRANSLATIONS } from '../data/translations';
import {
  ExamTrack,
  LanguageCode,
  SavedQAEntry,
  SubscriptionTier,
  SyllabusChapter,
  SyllabusCompanionUnit,
  SyllabusIndexItem,
} from '../types/edu';
import { fetchAIWithRetry, RetryStatusInfo } from '../utils/aiFetch';
import {
  buildSavedQAsPdfSpec,
  buildSyllabusIndexPdfSpec,
  PdfDocumentSpec,
} from '../utils/pdfExport';
import { isEnglishSubjectOnly } from '../utils/subjectPolicy';
import { AITeachingWorkspace, LessonTab } from './AITeachingWorkspace';
import { AssamMapBackdrop } from './AssamMapBackdrop';
import { BrandLogo } from './BrandLogo';
import { VideoClassMode } from './GirlsTeacherWhiteboardStage';
import { GovtJobsHub } from './GovtJobsHub';
import { RevisionCapsuleTrackerPanel } from './RevisionCapsuleTrackerPanel';
import { WatermarkedPdfModal } from './WatermarkedPdfModal';

interface SyllabusWorkspaceProps {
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
  onUpgradeClick: () => void;
  onSelectTrack?: (track: ExamTrack) => void;
  onLanguageChange?: (lang: LanguageCode) => void;
  compactHeader?: boolean;
}

const TRACK_KEYS: ExamTrack[] = ['SEBA', 'CBSE', 'JEE', 'NEET', 'UPSC', 'APSC', 'GOVT_JOBS'];

const TRACK_CARD_META: Record<
  ExamTrack,
  { focus: string; Icon: React.FC<{ className?: string }> }
> = {
  SEBA: { focus: 'Classes I–XII · HSLC & HS', Icon: GraduationCap },
  CBSE: { focus: 'Classes I–XII · NCERT', Icon: BookOpen },
  JEE: { focus: 'Main & Advanced', Icon: Atom },
  NEET: { focus: 'MBBS · NCERT Bio/Chem/Phy', Icon: Stethoscope },
  UPSC: { focus: 'CSE Prelims & Mains', Icon: Landmark },
  APSC: { focus: 'CCE & Assam GK', Icon: Award },
  GOVT_JOBS: { focus: 'ADRE · SSC · Banking', Icon: Briefcase },
};

function getDefaultClassId(track: ExamTrack): string {
  if (track === 'SEBA' || track === 'CBSE') return 'X';
  if (track === 'JEE' || track === 'NEET') return 'XI';
  if (track === 'UPSC') return 'PRELIMS';
  if (track === 'APSC') return 'APSC_PRELIMS';
  return 'ADRE';
}

function matchesSubjectAndClass(
  chap: SyllabusChapter,
  classId: string,
  subjectName: string
): boolean {
  const normSubj = chap.subject.toLowerCase();
  const targetSubj = subjectName.toLowerCase();
  const subjectHit =
    normSubj === targetSubj ||
    normSubj.includes(targetSubj.split(' ')[0]) ||
    targetSubj.includes(normSubj.split(' ')[0]);

  if (!subjectHit) return false;
  const level = chap.classOrLevel.toUpperCase();
  const cid = classId.toUpperCase();
  if (cid === 'FULL') return true;
  if (cid === 'X') return level.includes('CLASS X') && !level.includes('XI');
  if (cid === 'IX') return level.includes('CLASS IX');
  if (cid === 'XI') return level.includes('CLASS XI') && !level.includes('XII');
  if (cid === 'XII') return level.includes('CLASS XII');
  return level.includes(cid);
}

type WorkspaceStage = 'subjects' | 'index' | 'classroom';

export const SyllabusWorkspace: React.FC<SyllabusWorkspaceProps> = ({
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
  onUpgradeClick,
  onSelectTrack,
  onLanguageChange,
  compactHeader = false,
}) => {
  const ui = UI_TRANSLATIONS[language];
  const classOptions = TRACK_CLASSES_AND_STAGES[selectedTrack];

  const [selectedClassId, setSelectedClassId] = useState<string>(() =>
    getDefaultClassId(selectedTrack)
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [stage, setStage] = useState<WorkspaceStage>('subjects');
  const [activeChapterItem, setActiveChapterItem] = useState<SyllabusIndexItem | null>(null);
  const [classroomInitialTab, setClassroomInitialTab] = useState<LessonTab>('recorded_video');
  const [classroomInitialVideoMode, setClassroomInitialVideoMode] =
    useState<VideoClassMode>('recorded');
  const [showSavedView, setShowSavedView] = useState<boolean>(false);
  const [showRevisionHubView, setShowRevisionHubView] = useState<boolean>(false);
  const [activePdfSpec, setActivePdfSpec] = useState<PdfDocumentSpec | null>(null);

  // Cached AI-generated syllabus indexes keyed by `${track}::${classId}::${subjectId}::${lang}`
  const [aiIndexCache, setAiIndexCache] = useState<Record<string, SyllabusIndexItem[]>>({});
  const [loadingIndexKey, setLoadingIndexKey] = useState<string | null>(null);
  const [indexRetryStatus, setIndexRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [indexError, setIndexError] = useState<string | null>(null);
  const [subjectCategoryFilter, setSubjectCategoryFilter] = useState<
    'all' | 'core' | 'elective_vocational'
  >('all');

  const effectiveClassId = useMemo(() => {
    const valid = classOptions.some((c) => c.id === selectedClassId);
    return valid ? selectedClassId : getDefaultClassId(selectedTrack);
  }, [classOptions, selectedClassId, selectedTrack]);

  const subjects = useMemo(
    () => getSubjectsForTrackAndClass(selectedTrack, effectiveClassId),
    [selectedTrack, effectiveClassId]
  );

  const effectiveSubjectId = useMemo(() => {
    if (subjects.some((s) => s.id === selectedSubjectId)) return selectedSubjectId;
    return subjects[0]?.id ?? '';
  }, [subjects, selectedSubjectId]);

  // Reset back to Class + Subjects selector whenever Track changes
  useEffect(() => {
    setSelectedClassId(getDefaultClassId(selectedTrack));
    setSelectedSubjectId('');
    setActiveChapterItem(null);
    setStage('subjects');
    setShowSavedView(false);
    setShowRevisionHubView(false);
    setSubjectCategoryFilter('all');
  }, [selectedTrack]);

  const coreSubjects = useMemo(
    () => subjects.filter((s) => !s.isVocational && !s.categoryTag),
    [subjects]
  );
  const electiveAndVocationalSubjects = useMemo(
    () => subjects.filter((s) => Boolean(s.isVocational || s.categoryTag)),
    [subjects]
  );

  const activeClassObj =
    classOptions.find((c) => c.id === effectiveClassId) || classOptions[0];
  const activeSubjectObj =
    subjects.find((s) => s.id === effectiveSubjectId) || subjects[0];

  const effectiveLang: LanguageCode = autoTranslateAI ? language : 'en';
  const comboKey = activeSubjectObj
    ? `${selectedTrack}::${effectiveClassId}::${activeSubjectObj.id}`
    : '';
  const aiCacheKey = comboKey ? `${comboKey}::${effectiveLang}` : '';
  const hasExplicitPreset = Boolean(comboKey && PRESET_SYLLABUS_INDEXES[comboKey]);

  // Admin / seed chapters matching this track + class + subject
  const matchingStoreChapters = useMemo(() => {
    if (!activeSubjectObj) return [];
    return chapters.filter(
      (c) =>
        c.track === selectedTrack &&
        matchesSubjectAndClass(c, effectiveClassId, activeSubjectObj.name)
    );
  }, [chapters, selectedTrack, effectiveClassId, activeSubjectObj]);

  // Guaranteed non-empty fallback chapters for every Track + Class I-XII + Subject
  const defaultItems = useMemo(() => {
    if (!activeSubjectObj) return [];
    return getDefaultSyllabusIndex(selectedTrack, effectiveClassId, activeSubjectObj);
  }, [selectedTrack, effectiveClassId, activeSubjectObj]);

  const mergedIndexItems: SyllabusIndexItem[] = useMemo(() => {
    const aiItems = aiCacheKey ? aiIndexCache[aiCacheKey] || [] : [];
    const base = aiItems.length > 0 ? [...aiItems] : [...defaultItems];

    for (const sc of matchingStoreChapters) {
      const alreadyLinked = base.some(
        (b) => b.linkedChapterId === sc.id || b.id === sc.id
      );
      if (!alreadyLinked) {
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
  }, [aiCacheKey, aiIndexCache, defaultItems, matchingStoreChapters]);

  const fetchAISyllabusIndex = async (
    targetTrack: ExamTrack,
    targetClassId: string,
    targetClassLabel: string,
    targetSubjectId: string,
    targetSubjectName: string,
    targetLang: LanguageCode,
    forceRefresh = false
  ) => {
    const targetKey = `${targetTrack}::${targetClassId}::${targetSubjectId}::${targetLang}`;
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
            track: targetTrack,
            classId: targetClassId,
            classLabel: targetClassLabel,
            subjectId: targetSubjectId,
            subjectName: targetSubjectName,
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
      const chapters = data.chapters;
      if (!ok) {
        setIndexError(data.error || 'Could not load AI chapter index; showing core syllabus.');
      } else if (Array.isArray(chapters) && chapters.length > 0) {
        setAiIndexCache((prev) => ({ ...prev, [targetKey]: chapters }));
      }
    } catch {
      setIndexError('Network error loading full AI index; showing core syllabus.');
    } finally {
      setIndexRetryStatus(null);
      setLoadingIndexKey(null);
    }
  };

  // Automatically generate exam-accurate AI সূচীপত্ৰ whenever the user opens a Subject's Syllabus Index
  // that doesn't already have an explicit pre-populated preset; for explicit non-language presets
  // (e.g. Math, Science, Social), translate titles/overviews smoothly into the active Medium.
  useEffect(() => {
    if (
      stage !== 'index' ||
      showSavedView ||
      !activeSubjectObj ||
      !activeClassObj ||
      !aiCacheKey ||
      aiIndexCache[aiCacheKey]
    ) {
      return;
    }

    if (!hasExplicitPreset) {
      void fetchAISyllabusIndex(
        selectedTrack,
        effectiveClassId,
        activeClassObj.label,
        activeSubjectObj.id,
        activeSubjectObj.name,
        effectiveLang,
        false
      );
      return;
    }

    const skipPresetTranslation =
      effectiveLang === 'en' ||
      activeSubjectObj.id === 'english' ||
      activeSubjectObj.id === 'assamese';
    if (skipPresetTranslation || defaultItems.length === 0) return;

    let cancelled = false;
    const translatePreset = async () => {
      setLoadingIndexKey(aiCacheKey);
      try {
        const { ok, data } = await fetchAIWithRetry<{ chapters?: SyllabusIndexItem[] }>(
          '/api/ai/translate-index',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              cacheKey: comboKey,
              subjectName: activeSubjectObj.name,
              classLabel: activeClassObj.label,
              language: effectiveLang,
              items: defaultItems,
            }),
          },
          { language: effectiveLang, maxRetries: 2 }
        );
        const translated = data.chapters;
        if (!cancelled && ok && Array.isArray(translated) && translated.length > 0) {
          setAiIndexCache((prev) => ({ ...prev, [aiCacheKey]: translated }));
        }
      } catch {
        // Keep immediate preset items if translation request is interrupted
      } finally {
        if (!cancelled) {
          setLoadingIndexKey((prev) => (prev === aiCacheKey ? null : prev));
        }
      }
    };
    void translatePreset();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, aiCacheKey, showSavedView, hasExplicitPreset]);

  const handleOpenSubjectIndex = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    setActiveChapterItem(null);
    setShowSavedView(false);
    setShowRevisionHubView(false);
    setIndexError(null);
    setStage('index');
    window.setTimeout(() => {
      document.getElementById('study-navigator')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 30);
  };

  const handleStartChapterClass = (
    item: SyllabusIndexItem,
    tab: LessonTab = 'recorded_video',
    videoMode: VideoClassMode = 'recorded'
  ) => {
    setClassroomInitialTab(tab);
    setClassroomInitialVideoMode(videoMode);
    setActiveChapterItem(item);
    setStage('classroom');
    window.setTimeout(() => {
      document.getElementById('study-navigator')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 30);
  };

  const handleStartCompanionUnit = (
    parentItem: SyllabusIndexItem,
    unit: SyllabusCompanionUnit
  ) => {
    handleStartChapterClass({
      id: unit.id,
      chapterNumber: parentItem.chapterNumber,
      title: unit.kind === 'Poem' ? `Poem: ${unit.title}` : unit.title,
      author: unit.author,
      pageNumber: unit.pageNumber,
      textbookTitle: parentItem.textbookTitle,
      briefOverview: unit.briefOverview,
      subtopics: unit.subtopics,
      isFreeSample: parentItem.isFreeSample,
    });
  };

  const trackProgress = useMemo(() => {
    const trackChapters = chapters.filter((c) => c.track === selectedTrack);
    const allTopics = trackChapters.flatMap((c) => c.topics);
    if (allTopics.length === 0) return { done: 0, total: 0, pct: 0 };
    const done = allTopics.filter((t) => completedTopicIds.includes(t.id)).length;
    return { done, total: allTopics.length, pct: Math.round((done / allTopics.length) * 100) };
  }, [chapters, selectedTrack, completedTopicIds]);

  const getSubjectDisplayName = (subj: (typeof subjects)[number]) => {
    if (autoTranslateAI && language !== 'en') {
      return subj.nativeNames[language] || subj.name;
    }
    return language === 'en' ? subj.name : subj.nativeNames[language] || subj.name;
  };

  const linkedStoreChapter = useMemo(() => {
    if (!activeChapterItem) return undefined;
    return chapters.find(
      (c) => c.id === activeChapterItem.linkedChapterId || c.id === activeChapterItem.id
    );
  }, [chapters, activeChapterItem]);

  return (
    <section
      id="study-navigator"
      className={compactHeader ? 'scroll-mt-28' : 'mx-auto max-w-6xl scroll-mt-20 px-4 py-6 pb-24 sm:px-6'}
    >
      {/* Track Summary Header */}
      {!compactHeader && (
        <div className="relative mb-6 flex flex-col justify-between gap-4 overflow-hidden border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
          <AssamMapBackdrop
            variant="header"
            className="absolute -right-8 -top-3 z-0 h-36 w-60 opacity-80 sm:right-28"
          />
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <BrandLogo className="h-7 w-7" />
              <span className="brand-wordmark text-lg font-extrabold">আমাৰ সপোন</span>
              <span className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
                Amar Sapon · {TRACK_META[selectedTrack].fullTitle}
              </span>
            </div>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {ui.syllabusTrackerTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {TRACK_META[selectedTrack].subtitle}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShowSavedView(false);
                setShowRevisionHubView((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                showRevisionHubView
                  ? 'border-[#0D9488] bg-[#0D9488] text-white dark:border-teal-500 dark:bg-teal-600'
                  : 'border-teal-200 bg-teal-50/70 text-[#0D9488] hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Revision Capsule &amp; Tracker</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowRevisionHubView(false);
                setShowSavedView((s) => !s);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                showSavedView
                  ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A] dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span>Saved Q&amp;As ({savedQAs.length})</span>
            </button>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="text-right">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Track Progress
                </p>
                <p className="tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                  {trackProgress.done}/{trackProgress.total}{' '}
                  <span className="text-xs font-semibold text-[#0D9488] dark:text-teal-400">
                    ({trackProgress.pct}%)
                  </span>
                </p>
              </div>
              <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-[#0D9488] transition-all duration-300 dark:bg-teal-500"
                  style={{ width: `${trackProgress.pct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Q&As Revision Sheet View */}
      {showSavedView ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Saved Exam Q&amp;As ({savedQAs.length})
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              {savedQAs.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setActivePdfSpec(
                      buildSavedQAsPdfSpec(
                        savedQAs,
                        TRACK_META[selectedTrack].shortLabel,
                        LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName || 'English'
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-indigo-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>{ui.exportPdf}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSavedView(false)}
                className="text-xs font-semibold text-indigo-800 hover:underline dark:text-indigo-400"
              >
                Return to Study View
              </button>
            </div>
          </div>
          {savedQAs.length === 0 ? (
            <div className="py-10 text-center">
              <Bookmark className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                No saved Q&amp;As yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Open any chapter AI class and click Save on 2, 3, or 4 Marks questions to build your revision sheet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {savedQAs.map((sq) => (
                <div key={sq.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {sq.track} · {sq.chapterTitle} · {sq.marks} Marks
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleSaveQA(sq)}
                      className="text-rose-600 hover:underline dark:text-rose-400"
                    >
                      Remove
                    </button>
                  </div>
                  <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                    {sq.question}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
                    {sq.answer}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : showRevisionHubView ? (
        <RevisionCapsuleTrackerPanel
          selectedTrack={selectedTrack}
          language={effectiveLang}
          languageName={LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName || 'Assamese'}
          chapters={chapters}
          completedTopicIds={completedTopicIds}
          savedQAs={savedQAs}
          subscriptionTier={subscriptionTier}
          onToggleSaveQA={onToggleSaveQA}
          onUpgradeClick={onUpgradeClick}
          onOpenPdfSpec={(spec) => setActivePdfSpec(spec)}
          onClosePanel={() => setShowRevisionHubView(false)}
          onJumpToChapter={(chap) => {
            const matchedSubj = subjects.find(
              (s) =>
                s.name.toLowerCase() === chap.subject.toLowerCase() ||
                chap.subject.toLowerCase().includes(s.name.toLowerCase().split(' ')[0])
            );
            if (matchedSubj) setSelectedSubjectId(matchedSubj.id);
            setShowRevisionHubView(false);
            handleStartChapterClass(
              {
                id: chap.id,
                chapterNumber: 1,
                title: chap.title,
                briefOverview: chap.notes.overview,
                subtopics: chap.topics.map((t) => t.title),
                isFreeSample: chap.isFreeSample,
                linkedChapterId: chap.id,
              },
              'recorded_video',
              'recorded'
            );
          }}
        />
      ) : stage === 'classroom' && activeChapterItem && activeSubjectObj && activeClassObj ? (
        /* STAGE 3: Click-to-Teach Interactive AI Classroom */
        <AITeachingWorkspace
          chapterItem={activeChapterItem}
          linkedChapter={linkedStoreChapter}
          track={selectedTrack}
          classLabel={activeClassObj.label}
          subjectName={getSubjectDisplayName(activeSubjectObj)}
          language={language}
          autoTranslateAI={autoTranslateAI}
          subscriptionTier={subscriptionTier}
          authToken={authToken}
          completedTopicIds={completedTopicIds}
          savedQAs={savedQAs}
          onToggleTopic={onToggleTopic}
          onToggleSaveQA={onToggleSaveQA}
          onBackToIndex={() => {
            setActiveChapterItem(null);
            setStage('index');
          }}
          onLanguageChange={onLanguageChange}
          onUpgradeClick={onUpgradeClick}
          initialTab={classroomInitialTab}
          initialVideoMode={classroomInitialVideoMode}
        />
      ) : stage === 'index' && activeSubjectObj && activeClassObj ? (
        /* STAGE 2: Dedicated Complete Syllabus Index (সূচীপত্ৰ) Panel for Clicked Subject */
        <div className="space-y-4">
          {/* Breadcrumb Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setStage('subjects');
                  setActiveChapterItem(null);
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] hover:underline dark:text-blue-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Subjects ({activeClassObj.label})</span>
              </button>
              <span className="text-slate-400">/</span>
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {TRACK_META[selectedTrack].shortLabel}
              </span>
              <span className="text-slate-400">/</span>
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {activeClassObj.label}
              </span>
              <span className="text-slate-400">/</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {getSubjectDisplayName(activeSubjectObj)} · সূচীপত্ৰ
              </span>
            </div>

            {/* Quick Subject Switcher inside Index View */}
            <div className="flex flex-wrap items-center gap-1.5">
              {subjects.map((subj) => (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => handleOpenSubjectIndex(subj.id)}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    subj.id === activeSubjectObj.id
                      ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {getSubjectDisplayName(subj)}
                </button>
              ))}
            </div>
          </div>

          {/* Dedicated সূচীপত্ৰ Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
                  <ListOrdered className="h-3.5 w-3.5" />
                  <span>
                    {ui.syllabusIndexTitle} (সূচীপত্ৰ) · {mergedIndexItems.length} Chapters
                  </span>
                </p>
                <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                  {getSubjectDisplayName(activeSubjectObj)} — {TRACK_META[selectedTrack].shortLabel}{' '}
                  ({activeClassObj.label})
                </h3>
                {mergedIndexItems[0]?.textbookTitle && (
                  <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    Textbook: {mergedIndexItems[0].textbookTitle}
                  </p>
                )}
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  সূচীপত্ৰৰ যিকোনো অধ্যায় বা কবিতাত ক্লিক কৰিলে AI-য়ে পঢ়াবলৈ আৰম্ভ কৰিব · Click any chapter, part, or poem to start AI Teaching immediately.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onLanguageChange && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                    <Globe className="h-3.5 w-3.5 text-indigo-800 dark:text-indigo-400" />
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {ui.mediumLabel}:
                    </span>
                    <select
                      aria-label="Switch study medium"
                      value={language}
                      onChange={(e) => onLanguageChange(e.target.value as LanguageCode)}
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
                  onClick={() =>
                    setActivePdfSpec(
                      buildSyllabusIndexPdfSpec(
                        mergedIndexItems,
                        TRACK_META[selectedTrack].shortLabel,
                        activeClassObj.label,
                        getSubjectDisplayName(activeSubjectObj),
                        LANGUAGES.find((l) => l.code === effectiveLang)?.nativeName || 'English'
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>সূচীপত্ৰ PDF</span>
                </button>

                <button
                  type="button"
                  disabled={loadingIndexKey === aiCacheKey}
                  onClick={() =>
                    void fetchAISyllabusIndex(
                      selectedTrack,
                      effectiveClassId,
                      activeClassObj.label,
                      activeSubjectObj.id,
                      activeSubjectObj.name,
                      effectiveLang,
                      true
                    )
                  }
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {loadingIndexKey === aiCacheKey ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-indigo-800 dark:text-indigo-400" />
                  )}
                  <span>
                    {loadingIndexKey === aiCacheKey
                      ? 'Generating Full সূচীপত্ৰ with AI...'
                      : 'Generate / Refresh Full সূচীপত্ৰ with AI'}
                  </span>
                </button>
              </div>
            </div>

            {loadingIndexKey === aiCacheKey && (
              <div className="mt-4 flex flex-col gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs font-medium text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  <span>
                    Preparing complete exam-accurate chapter list (সূচীপত্ৰ) for{' '}
                    {TRACK_META[selectedTrack].shortLabel} {activeClassObj.label}{' '}
                    {getSubjectDisplayName(activeSubjectObj)}...
                  </span>
                </div>
                {indexRetryStatus && (
                  <p className="pl-6 text-amber-800 dark:text-amber-200">
                    {indexRetryStatus.message}
                  </p>
                )}
              </div>
            )}

            {indexError && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                {indexError}
              </div>
            )}

            <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {mergedIndexItems.map((item) => {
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
                const allDone =
                  topicIdsToCheck.length > 0 && doneCount === topicIdsToCheck.length;

                return (
                  <div key={item.id} className="py-4">
                    <div className="flex w-full flex-col justify-between gap-4 rounded-lg py-1 transition-colors hover:bg-slate-50/80 sm:flex-row sm:items-center sm:px-3 dark:hover:bg-slate-800/40">
                      <button
                        type="button"
                        onClick={() => handleStartChapterClass(item, 'recorded_video', 'recorded')}
                        className="group min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="tabular-nums font-semibold text-indigo-800 dark:text-indigo-400">
                            Chapter {String(item.chapterNumber).padStart(2, '0')}
                          </span>
                          {item.pageNumber !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">p. {item.pageNumber}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          {locked ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                              <Lock className="h-3 w-3" />
                              <span>Pro Module</span>
                            </span>
                          ) : (
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              Free Sample
                            </span>
                          )}
                          {topicIdsToCheck.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums inline-flex items-center gap-1">
                                {allDone && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                )}
                                {doneCount}/{topicIdsToCheck.length} topics completed
                              </span>
                            </>
                          )}
                        </div>

                        <h4 className="mt-1 text-base font-semibold text-slate-900 group-hover:text-indigo-900 dark:text-white dark:group-hover:text-indigo-300">
                          {item.title}
                          {item.author && (
                            <span className="ml-2 text-sm font-normal text-slate-600 dark:text-slate-400">
                              — {item.author}
                            </span>
                          )}
                        </h4>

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
                      </button>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {!locked &&
                          isEnglishSubjectOnly(
                            activeSubjectObj.name,
                            item.id,
                            activeSubjectObj.id
                          ) && (
                            <button
                              type="button"
                              onClick={() => handleStartChapterClass(item, 'bilingual', 'recorded')}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-600/30 bg-indigo-50 px-3 py-2 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-indigo-100 dark:border-indigo-500/40 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-900/50"
                            >
                              <Languages className="h-3.5 w-3.5" />
                              <span>Bilingual Mode</span>
                            </button>
                          )}
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => handleStartChapterClass(item, 'live_video', 'live')}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-teal-600/30 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 dark:border-teal-500/40 dark:bg-teal-950/40 dark:text-teal-300 dark:hover:bg-teal-900/50"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Live Class</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleStartChapterClass(item, 'recorded_video', 'recorded')}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          {locked ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              <span>Unlock &amp; Learn</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>{ui.startAiClass}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {item.companionUnits && item.companionUnits.length > 0 && (
                      <div className="mt-2.5 space-y-1.5 pl-3 sm:pl-6">
                        {item.companionUnits.map((unit) => (
                          <button
                            key={unit.id}
                            type="button"
                            onClick={() => handleStartCompanionUnit(item, unit)}
                            className="group flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="font-semibold text-indigo-800 dark:text-indigo-400">
                                  {unit.kind}
                                </span>
                                {unit.author && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>{unit.author}</span>
                                  </>
                                )}
                                {unit.pageNumber !== undefined && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums">p. {unit.pageNumber}</span>
                                  </>
                                )}
                              </div>
                              <p className="mt-0.5 text-sm font-semibold text-slate-900 group-hover:text-indigo-900 dark:text-slate-100 dark:group-hover:text-indigo-300">
                                {unit.title}
                              </p>
                            </div>
                            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold text-indigo-800 group-hover:underline dark:text-indigo-400">
                              <span>{locked ? 'Unlock' : 'Study with AI'}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* STAGE 1: Interactive Track Cards -> Class I–XII / Stage Cards -> All Subjects Grid */
        <div className="space-y-6">
          {onSelectTrack && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Choose Your Exam Track · SEBA • CBSE • JEE • NEET • UPSC • APSC • Govt Jobs
                </h3>
                <span className="text-xs font-medium text-[#0D9488] dark:text-teal-400">
                  Active: {TRACK_META[selectedTrack].fullTitle}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
                {TRACK_KEYS.map((tk) => {
                  const isActive = selectedTrack === tk;
                  const meta = TRACK_CARD_META[tk];
                  const TrackIcon = meta.Icon;
                  return (
                    <button
                      key={tk}
                      type="button"
                      onClick={() => onSelectTrack(tk)}
                      className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                        isActive
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-sm dark:border-blue-500 dark:bg-blue-600'
                          : 'border-slate-200 bg-[#F8FAFC] text-slate-800 hover:-translate-y-0.5 hover:border-[#1E3A8A]/50 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:border-blue-500/60 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${
                            isActive
                              ? 'bg-white/15 text-amber-300'
                              : 'bg-[#1E3A8A]/8 text-[#1E3A8A] dark:bg-blue-950/80 dark:text-blue-400'
                          }`}
                        >
                          <TrackIcon className="h-4 w-4" />
                        </span>
                        {isActive && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-200">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5">
                        <p className="text-xs font-bold sm:text-sm">
                          {TRACK_META[tk].shortLabel}
                        </p>
                        <p
                          className={`mt-0.5 line-clamp-1 text-[11px] ${
                            isActive
                              ? 'text-blue-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {meta.focus}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedTrack === 'GOVT_JOBS' ? (
            <GovtJobsHub
              chapters={chapters}
              language={language}
              autoTranslateAI={autoTranslateAI}
              subscriptionTier={subscriptionTier}
              authToken={authToken}
              completedTopicIds={completedTopicIds}
              savedQAs={savedQAs}
              onToggleTopic={onToggleTopic}
              onToggleSaveQA={onToggleSaveQA}
              onUpgradeClick={onUpgradeClick}
              onLanguageChange={onLanguageChange}
            />
          ) : (
            <>
              {/* 1. Class I–XII / Exam Stage Interactive Cards */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      1. {ui.selectClassLabel} ({TRACK_META[selectedTrack].shortLabel})
                    </h3>
                  </div>
                  {activeClassObj && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Selected:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {activeClassObj.label}
                      </strong>{' '}
                      · {activeClassObj.description}
                    </p>
                  )}
                </div>

                <div
                  className={
                    classOptions.length > 6
                      ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
                      : 'grid grid-cols-1 gap-3 sm:grid-cols-3'
                  }
                >
                  {classOptions.map((cls) => {
                    const isSelected = cls.id === effectiveClassId;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          setSelectedClassId(cls.id);
                          setActiveChapterItem(null);
                        }}
                        className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                          isSelected
                            ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-sm dark:border-blue-500 dark:bg-blue-600'
                            : 'border-slate-200 bg-[#F8FAFC] text-slate-800 hover:border-[#1E3A8A]/50 hover:bg-white hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="whitespace-nowrap text-xs font-bold sm:text-sm">
                            {selectedTrack === 'SEBA' || selectedTrack === 'CBSE'
                              ? `Class ${cls.shortLabel}`
                              : cls.shortLabel}
                          </span>
                          <ChevronRight
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isSelected ? 'text-amber-300' : 'text-slate-400 group-hover:text-[#1E3A8A]'
                            }`}
                          />
                        </div>
                        <p
                          className={`mt-1 line-clamp-1 text-[11px] ${
                            isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {cls.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. All Subjects Grid -> Clicking any Subject opens dedicated সূচীপত্ৰ */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      2. {ui.allSubjectsLabel} — {TRACK_META[selectedTrack].shortLabel} ·{' '}
                      {activeClassObj?.label} (<span className="tabular-nums">{subjects.length}</span>)
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Click any Core, Elective, or NSQF Vocational subject to open its full Syllabus Index (সূচীপত্ৰ) &amp; AI Class
                    </p>
                  </div>

                  {electiveAndVocationalSubjects.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-800">
                      {(
                        [
                          ['all', `All (${subjects.length})`],
                          ['core', `Core (${coreSubjects.length})`],
                          [
                            'elective_vocational',
                            `Electives & Vocational (${electiveAndVocationalSubjects.length})`,
                          ],
                        ] as const
                      ).map(([catKey, catLabel]) => (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => setSubjectCategoryFilter(catKey)}
                          className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                            subjectCategoryFilter === catKey
                              ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                          }`}
                        >
                          {catLabel}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {(subjectCategoryFilter === 'all' || subjectCategoryFilter === 'core') &&
                  coreSubjects.length > 0 && (
                    <div>
                      {electiveAndVocationalSubjects.length > 0 && (
                        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Core Board Subjects ({coreSubjects.length})
                        </p>
                      )}
                      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        {coreSubjects.map((subj) => {
                          const displayName = getSubjectDisplayName(subj);
                          const presetCount =
                            PRESET_SYLLABUS_INDEXES[
                              `${selectedTrack}::${effectiveClassId}::${subj.id}`
                            ]?.length;
                          return (
                            <button
                              key={subj.id}
                              type="button"
                              onClick={() => handleOpenSubjectIndex(subj.id)}
                              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FBFBFD] p-4 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#1E3A8A] hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-blue-500 dark:hover:bg-slate-900"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A]/8 text-[#1E3A8A] transition-colors group-hover:bg-[#1E3A8A] group-hover:text-white dark:bg-blue-950 dark:text-blue-400">
                                      <BookOpen className="h-4 w-4" />
                                    </span>
                                    <p className="text-sm font-bold text-slate-900 group-hover:text-[#1E3A8A] dark:text-white dark:group-hover:text-blue-300">
                                      {displayName}
                                    </p>
                                  </div>
                                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#1E3A8A] dark:group-hover:text-blue-400" />
                                </div>
                                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                  {subj.description}
                                </p>
                              </div>
                              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] dark:text-teal-400">
                                <ListOrdered className="h-3.5 w-3.5" />
                                <span>
                                  Open সূচীপত্ৰ{' '}
                                  {presetCount ? `(${presetCount} Chapters)` : '(Full Index)'}
                                </span>
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {(subjectCategoryFilter === 'all' ||
                  subjectCategoryFilter === 'elective_vocational') &&
                  electiveAndVocationalSubjects.length > 0 && (
                    <div
                      className={
                        subjectCategoryFilter === 'all' && coreSubjects.length > 0
                          ? 'mt-6 border-t border-slate-200 pt-5 dark:border-slate-800'
                          : ''
                      }
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488] dark:text-teal-400">
                          Elective Subjects &amp; NSQF Vocational Trades (
                          {electiveAndVocationalSubjects.length})
                        </p>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Full সূচীপত্ৰ · Word Meanings · 2/3/4 Marks · Recorded &amp; Live AI Class
                        </span>
                      </div>
                      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                        {electiveAndVocationalSubjects.map((subj) => {
                          const displayName = getSubjectDisplayName(subj);
                          const presetCount =
                            PRESET_SYLLABUS_INDEXES[
                              `${selectedTrack}::${effectiveClassId}::${subj.id}`
                            ]?.length;
                          const unitCount = subj.isVocational ? 6 : presetCount;
                          return (
                            <button
                              key={subj.id}
                              type="button"
                              onClick={() => handleOpenSubjectIndex(subj.id)}
                              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#FBFBFD] p-4 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#0D9488] hover:bg-white hover:shadow-md dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-teal-500 dark:hover:bg-slate-900"
                            >
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0D9488]/10 text-[#0D9488] transition-colors group-hover:bg-[#0D9488] group-hover:text-white dark:bg-teal-950 dark:text-teal-400">
                                      <Briefcase className="h-4 w-4" />
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-sm font-bold text-slate-900 group-hover:text-[#0D9488] dark:text-white dark:group-hover:text-teal-300">
                                        {displayName}
                                      </p>
                                      {subj.categoryTag && (
                                        <p className="text-[11px] font-semibold text-[#D97706] dark:text-amber-400">
                                          {subj.categoryTag}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400 group-hover:text-[#0D9488] dark:group-hover:text-teal-400" />
                                </div>
                                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                  {subj.description}
                                </p>
                              </div>
                              <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] dark:text-teal-400">
                                <ListOrdered className="h-3.5 w-3.5" />
                                <span>
                                  Open সূচীপত্ৰ{' '}
                                  {unitCount ? `(${unitCount} Units)` : '(Full Index)'}
                                </span>
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
              </div>
            </>
          )}
        </div>
      )}

      <WatermarkedPdfModal
        open={Boolean(activePdfSpec)}
        onClose={() => setActivePdfSpec(null)}
        spec={activePdfSpec}
      />
    </section>
  );
};
