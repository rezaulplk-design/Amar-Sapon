import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Lock,
  Play,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { TRACK_META } from '../data/translations';
import {
  ExamTrack,
  LanguageCode,
  SavedQAEntry,
  SubscriptionTier,
  SyllabusChapter,
} from '../types/edu';
import { buildLocalFallbackTeachingLesson } from '../utils/fallbackLesson';
import { PdfDocumentSpec, sanitizeFilenameSlug } from '../utils/pdfExport';
import {
  computeTrackAccuracySummary,
  loadMockTestHistory,
  MockTestAttemptRecord,
} from '../utils/studentPerksStorage';

interface RevisionCapsuleEntry {
  id: string;
  marks: 2 | 3 | 4;
  chapterId: string;
  chapterTitle: string;
  subject: string;
  classLabel: string;
  isFreeSample: boolean;
  question: string;
  answer: string;
  framingTip?: string;
}

interface RevisionCapsuleTrackerPanelProps {
  selectedTrack: ExamTrack;
  language: LanguageCode;
  languageName: string;
  chapters: SyllabusChapter[];
  completedTopicIds: string[];
  savedQAs: SavedQAEntry[];
  subscriptionTier: SubscriptionTier;
  onToggleSaveQA: (entry: SavedQAEntry) => void;
  onUpgradeClick: () => void;
  onOpenPdfSpec: (spec: PdfDocumentSpec) => void;
  onClosePanel: () => void;
  onJumpToChapter?: (chapter: SyllabusChapter) => void;
}

export const RevisionCapsuleTrackerPanel: React.FC<RevisionCapsuleTrackerPanelProps> = ({
  selectedTrack,
  language,
  languageName,
  chapters,
  completedTopicIds,
  savedQAs,
  subscriptionTier,
  onToggleSaveQA,
  onUpgradeClick,
  onOpenPdfSpec,
  onClosePanel,
  onJumpToChapter,
}) => {
  const isProUser = subscriptionTier !== 'free';
  const [subTab, setSubTab] = useState<'capsule' | 'tracker'>('capsule');
  const [marksFilter, setMarksFilter] = useState<'all' | 2 | 3 | 4>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mockHistory, setMockHistory] = useState<MockTestAttemptRecord[]>(() => loadMockTestHistory());

  useEffect(() => {
    const syncResults = () => setMockHistory(loadMockTestHistory());
    window.addEventListener('amarsapon:mock-results-updated', syncResults);
    return () => window.removeEventListener('amarsapon:mock-results-updated', syncResults);
  }, []);

  const trackChapters = useMemo(
    () => chapters.filter((c) => c.track === selectedTrack),
    [chapters, selectedTrack]
  );

  const capsuleEntries = useMemo<RevisionCapsuleEntry[]>(() => {
    const entries: RevisionCapsuleEntry[] = [];
    trackChapters.slice(0, 12).forEach((chap) => {
      const lesson = buildLocalFallbackTeachingLesson({
        chapterId: chap.id,
        chapterTitle: chap.title,
        briefOverview: chap.notes.overview,
        subtopics: chap.topics.map((t) => t.title),
        track: chap.track,
        classLabel: chap.classOrLevel,
        subjectName: chap.subject,
        language,
      });

      const addList = (list: typeof lesson.qa2Marks, marks: 2 | 3 | 4) => {
        list.slice(0, 2).forEach((qa, idx) => {
          entries.push({
            id: `${chap.id}-${marks}m-${qa.id || idx}`,
            marks,
            chapterId: chap.id,
            chapterTitle: chap.title,
            subject: chap.subject,
            classLabel: chap.classOrLevel,
            isFreeSample: chap.isFreeSample,
            question: qa.question,
            answer: qa.answer,
            framingTip: qa.answerLogic?.howAnswerIsFramed || qa.answerLogic?.whatQuestionAsks,
          });
        });
      };

      addList(lesson.qa2Marks, 2);
      addList(lesson.qa3Marks, 3);
      addList(lesson.qa4Marks, 4);
    });
    return entries;
  }, [trackChapters, language]);

  const filteredCapsule = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return capsuleEntries.filter((entry) => {
      if (marksFilter !== 'all' && entry.marks !== marksFilter) return false;
      if (!q) return true;
      return (
        entry.question.toLowerCase().includes(q) ||
        entry.chapterTitle.toLowerCase().includes(q) ||
        entry.subject.toLowerCase().includes(q)
      );
    });
  }, [capsuleEntries, marksFilter, searchQuery]);

  const trackTopicStats = useMemo(() => {
    const allTopics = trackChapters.flatMap((c) => c.topics);
    const done = allTopics.filter((t) => completedTopicIds.includes(t.id)).length;
    const pct = allTopics.length > 0 ? Math.round((done / allTopics.length) * 100) : 0;
    return { done, total: allTopics.length, pct };
  }, [trackChapters, completedTopicIds]);

  const trackMockStats = useMemo(
    () => computeTrackAccuracySummary(mockHistory, selectedTrack),
    [mockHistory, selectedTrack]
  );

  const trackMockList = useMemo(
    () => mockHistory.filter((item) => item.track === selectedTrack),
    [mockHistory, selectedTrack]
  );

  const savedIdSet = useMemo(() => new Set(savedQAs.map((s) => s.id)), [savedQAs]);

  const handleExportCapsulePdf = () => {
    if (!isProUser) {
      onUpgradeClick();
      return;
    }
    const items = filteredCapsule.slice(0, 24).map((entry) => ({
      kicker: `${entry.subject} (${entry.classLabel}) · ${entry.chapterTitle} · ${entry.marks} Marks`,
      title: entry.question,
      body: entry.answer,
      meta: entry.framingTip ? `নিজে উত্তৰ বুজি লওক: ${entry.framingTip}` : undefined,
    }));
    onOpenPdfSpec({
      title: `${TRACK_META[selectedTrack].shortLabel} Exam Revision Capsule`,
      subtitle: `${languageName} · Top 2/3/4 Marks High-Yield Bank (${filteredCapsule.length} Questions)`,
      documentTypeLabel: 'Exam Revision Capsule',
      filenameSlug: sanitizeFilenameSlug(`${selectedTrack}-exam-revision-capsule`),
      sections: [
        {
          heading: 'High-Yield 2 / 3 / 4 Marks Exam Questions',
          items,
        },
      ],
    });
  };

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] dark:text-blue-400">
              <Layers className="h-4 w-4" />
              <span>{TRACK_META[selectedTrack].shortLabel} Exam Booster &amp; Progress Hub</span>
            </span>
            {isProUser ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" />
                <span>Full Pro Access</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Sample View · Pro unlocks full bank &amp; PDF export
              </span>
            )}
          </div>
          <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
            Exam Revision Capsule (2/3/4 Marks) &amp; Revision Tracker
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSubTab('capsule')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                subTab === 'capsule'
                  ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Revision Capsule ({capsuleEntries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('tracker')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                subTab === 'tracker'
                  ? 'bg-[#0D9488] text-white dark:bg-teal-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Progress &amp; Revision Tracker</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClosePanel}
            className="whitespace-nowrap text-xs font-semibold text-[#1E3A8A] hover:underline dark:text-blue-400"
          >
            Return to Study View
          </button>
        </div>
      </div>

      {/* Tab 1: Exam Revision Capsule (2/3/4 Marks Bank) */}
      {subTab === 'capsule' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 2, 3, 4] as const).map((mk) => (
                <button
                  key={String(mk)}
                  type="button"
                  onClick={() => setMarksFilter(mk)}
                  className={`whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    marksFilter === mk
                      ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-blue-500 dark:bg-blue-600'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {mk === 'all' ? 'All Marks (2/3/4)' : `${mk} Marks`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter chapter or question..."
                  className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1E3A8A] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="button"
                onClick={handleExportCapsulePdf}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
              >
                {!isProUser && <Lock className="h-3.5 w-3.5" />}
                <FileText className="h-3.5 w-3.5" />
                <span>Export Revision PDF</span>
              </button>
            </div>
          </div>

          {filteredCapsule.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              No Revision Capsule items match the selected filter in {TRACK_META[selectedTrack].shortLabel}.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredCapsule.map((entry) => {
                const locked = !isProUser && !entry.isFreeSample;
                const isSaved = savedIdSet.has(entry.id);
                return (
                  <article key={entry.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#0D9488] dark:text-teal-400">
                        {entry.subject} · {entry.chapterTitle} · {entry.marks} Marks
                      </span>
                      {!locked ? (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleSaveQA({
                              id: entry.id,
                              chapterId: entry.chapterId,
                              chapterTitle: entry.chapterTitle,
                              track: selectedTrack,
                              marks: entry.marks,
                              question: entry.question,
                              answer: entry.answer,
                              savedAt: new Date().toISOString(),
                            })
                          }
                          className="inline-flex items-center gap-1 font-semibold text-[#1E3A8A] hover:underline dark:text-blue-400"
                        >
                          {isSaved ? (
                            <>
                              <BookmarkCheck className="h-3.5 w-3.5" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="h-3.5 w-3.5" />
                              <span>Save Q&amp;A</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={onUpgradeClick}
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-amber-300"
                        >
                          <Lock className="h-3 w-3" />
                          <span>Unlock Answer (Pro)</span>
                        </button>
                      )}
                    </div>

                    <h4 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                      {entry.question}
                    </h4>

                    {locked ? (
                      <div className="mt-2 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                        Full high-yield {entry.marks}-marks answer &amp; &ldquo;নিজে উত্তৰ বুজি লওক&rdquo; framing guide is unlocked for Pro subscribers.
                      </div>
                    ) : (
                      <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        <p className="whitespace-pre-line">{entry.answer}</p>
                        {entry.framingTip && (
                          <p className="font-medium text-indigo-800 dark:text-indigo-300">
                            নিজে উত্তৰ বুজি লওক: {entry.framingTip}
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Student Progress & Revision Tracker */}
      {subTab === 'tracker' && (
        <div className="space-y-6">
          {/* Key Progress Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Syllabus Topics Mastered
              </p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {trackTopicStats.pct}%
              </p>
              <p className="tabular-nums text-[11px] text-[#0D9488] dark:text-teal-400">
                {trackTopicStats.done} / {trackTopicStats.total} topics completed
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Timed Mock Accuracy
              </p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {trackMockStats.totalAttempts > 0 ? `${trackMockStats.avgAccuracyPct}%` : '—'}
              </p>
              <p className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                {trackMockStats.totalAttempts} timed tests completed
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Best Mock Score
              </p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {trackMockStats.totalAttempts > 0 ? `${trackMockStats.bestAccuracyPct}%` : '—'}
              </p>
              <p className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                Latest: {trackMockStats.latestAccuracyPct !== null ? `${trackMockStats.latestAccuracyPct}%` : 'No attempt yet'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Saved Exam Q&amp;As
              </p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {savedQAs.length}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ready for PDF revision sheet
              </p>
            </div>
          </div>

          {/* Chapter-by-Chapter Revision Status */}
          <div>
            <h4 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Chapter-Wise Mastery &amp; Revision Queue ({TRACK_META[selectedTrack].shortLabel})
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              {trackChapters.map((chap) => {
                const totalT = chap.topics.length;
                const doneT = chap.topics.filter((t) => completedTopicIds.includes(t.id)).length;
                const pct = totalT > 0 ? Math.round((doneT / totalT) * 100) : 0;
                const latestChapMock = trackMockList.find((m) => m.chapterId === chap.id);
                const statusLabel =
                  pct === 100 ? 'Mastered' : pct > 0 ? 'In Revision' : 'Needs Start';

                return (
                  <div
                    key={chap.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-[#1E3A8A] dark:text-blue-400">
                            {chap.subject} · {chap.classOrLevel}
                          </p>
                          <h5 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                            {chap.title}
                          </h5>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            pct === 100
                              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : pct > 0
                                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {pct === 100 ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          <span>{statusLabel}</span>
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full bg-[#0D9488] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          {doneT}/{totalT} ({pct}%)
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {latestChapMock
                          ? `Last Mock: ${latestChapMock.score}/${latestChapMock.total} (${latestChapMock.accuracyPct}%)`
                          : 'No timed mock recorded yet'}
                      </span>
                      {onJumpToChapter && (
                        <button
                          type="button"
                          onClick={() => onJumpToChapter(chap)}
                          className="inline-flex items-center gap-1 font-semibold text-[#0D9488] hover:underline dark:text-teal-400"
                        >
                          <Play className="h-3 w-3" />
                          <span>Revise Now</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recorded Mock Scorecard History */}
          {trackMockList.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
              <h4 className="mb-2.5 inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Award className="h-4 w-4 text-[#0D9488]" />
                <span>Recent Timed Mock Scorecards ({TRACK_META[selectedTrack].shortLabel})</span>
              </h4>
              <div className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
                {trackMockList.slice(0, 10).map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {att.subject} — {att.chapterTitle}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(att.completedAt).toLocaleString()} ·{' '}
                        {att.mode === 'pro_timed_10' ? 'Pro 10-Q Timed' : 'Sample 5-Q'}
                      </p>
                    </div>
                    <span className="tabular-nums rounded-md bg-emerald-100 px-2.5 py-1 font-bold text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300">
                      {att.score}/{att.total} ({att.accuracyPct}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
