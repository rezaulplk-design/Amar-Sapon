import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  AITeachingLesson,
  ExamTrack,
  GovtMockQuestion,
  LanguageCode,
  SubscriptionTier,
} from '../types/edu';
import { fetchAIWithRetry } from '../utils/aiFetch';
import {
  loadMockTestHistory,
  MockTestAttemptRecord,
  saveMockTestAttempt,
} from '../utils/studentPerksStorage';

interface TimedChapterMockPanelProps {
  lesson: AITeachingLesson;
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  language: LanguageCode;
  subscriptionTier: SubscriptionTier;
  authToken: string | null;
  isFreeSample: boolean;
  onUpgradeClick: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function formatTimerClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function buildLocalQuestionsFromLesson(
  lesson: AITeachingLesson,
  count: number
): GovtMockQuestion[] {
  const fromLesson: GovtMockQuestion[] = lesson.mcqs.map((m, idx) => ({
    id: m.id || `local-mcq-${idx + 1}`,
    questionType: 'MCQ',
    subjectLabel: lesson.subject,
    topicTag: m.topicTag || lesson.chapterTitle,
    question: m.question,
    options: m.options,
    correctIndex: m.correctIndex,
    explanation: m.explanation,
    distractorNote: m.distractorNote,
    whiteboardTrick:
      m.answerLogic?.howAnswerIsFramed ||
      m.answerLogic?.whatQuestionAsks ||
      'Recall the core concept and verify each option.',
  }));

  const fromStatements: GovtMockQuestion[] = lesson.statementQuestions.map((sq, idx) => ({
    id: sq.id || `local-stmt-${idx + 1}`,
    questionType: 'Statement-Based',
    statementStyle: 'Statement I & II',
    subjectLabel: lesson.subject,
    topicTag: sq.topicTag || lesson.chapterTitle,
    question: sq.leadQuestion,
    statements: sq.statements,
    options: sq.options,
    correctIndex: sq.correctIndex,
    explanation: sq.stepByStepExplanation,
    whiteboardTrick:
      sq.answerLogic?.howAnswerIsFramed || 'Evaluate each statement independently before selecting.',
  }));

  return [...fromLesson, ...fromStatements].slice(0, count);
}

export const TimedChapterMockPanel: React.FC<TimedChapterMockPanelProps> = ({
  lesson,
  track,
  classLabel,
  subjectName,
  language,
  subscriptionTier,
  authToken,
  isFreeSample,
  onUpgradeClick,
}) => {
  const isProUser = subscriptionTier !== 'free';

  const [selectedMode, setSelectedMode] = useState<'sample_5' | 'pro_timed_10'>(() =>
    isProUser ? 'pro_timed_10' : 'sample_5'
  );
  const [questions, setQuestions] = useState<GovtMockQuestion[]>(() =>
    buildLocalQuestionsFromLesson(lesson, isProUser ? 10 : 5)
  );
  const [durationSec, setDurationSec] = useState<number>(isProUser ? 12 * 60 : 5 * 60);
  const [remainingSec, setRemainingSec] = useState<number>(isProUser ? 12 * 60 : 5 * 60);
  const [status, setStatus] = useState<'ready' | 'running' | 'submitted'>('ready');
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [loadingPaper, setLoadingPaper] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [latestScorecard, setLatestScorecard] = useState<MockTestAttemptRecord | null>(null);
  const [chapterAttempts, setChapterAttempts] = useState<MockTestAttemptRecord[]>(() =>
    loadMockTestHistory().filter((item) => item.chapterId === lesson.chapterId)
  );

  // Sync local chapter attempt history on chapter change
  useEffect(() => {
    setChapterAttempts(loadMockTestHistory().filter((item) => item.chapterId === lesson.chapterId));
    const defaultMode = isProUser ? 'pro_timed_10' : 'sample_5';
    setSelectedMode(defaultMode);
    const secs = defaultMode === 'pro_timed_10' ? 12 * 60 : 5 * 60;
    setQuestions(buildLocalQuestionsFromLesson(lesson, defaultMode === 'pro_timed_10' ? 10 : 5));
    setDurationSec(secs);
    setRemainingSec(secs);
    setStatus('ready');
    setActiveIdx(0);
    setAnswers({});
    setLatestScorecard(null);
    setLoadError(null);
  }, [lesson, isProUser]);

  const finishAndScoreTest = () => {
    const total = Math.max(1, questions.length);
    let correct = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) correct += 1;
    });
    const accuracyPct = Math.round((correct / total) * 100);
    const timeTakenSec = Math.max(1, durationSec - remainingSec);
    const attempt: MockTestAttemptRecord = {
      id: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      track,
      classLabel,
      subject: subjectName,
      chapterId: lesson.chapterId,
      chapterTitle: lesson.chapterTitle,
      language,
      mode: selectedMode,
      score: correct,
      total: questions.length,
      accuracyPct,
      durationSec,
      timeTakenSec,
      completedAt: new Date().toISOString(),
    };
    const allSaved = saveMockTestAttempt(attempt);
    setChapterAttempts(allSaved.filter((item) => item.chapterId === lesson.chapterId));
    setLatestScorecard(attempt);
    setStatus('submitted');
  };

  // Countdown tick while test is running
  useEffect(() => {
    if (status !== 'running') return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (status === 'running' && remainingSec === 0) {
      finishAndScoreTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, remainingSec]);

  const handleStartTest = async (modeToStart: 'sample_5' | 'pro_timed_10', forceRefresh = false) => {
    if (modeToStart === 'pro_timed_10' && !isProUser) {
      onUpgradeClick();
      return;
    }
    setSelectedMode(modeToStart);
    setLoadError(null);
    setLoadingPaper(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const { ok, status: httpStatus, data } = await fetchAIWithRetry<{
        paper?: { durationMinutes?: number; questions?: GovtMockQuestion[] };
        error?: string;
      }>(
        '/api/ai/chapter-mock-test',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chapterId: lesson.chapterId,
            chapterTitle: lesson.chapterTitle,
            track,
            classLabel,
            subjectName,
            subtopics: lesson.stepByStepExplanation?.slice(0, 6).map((s) => s.heading) || [],
            isFreeSample,
            language,
            mode: modeToStart,
            forceRefresh,
          }),
        },
        { language, maxRetries: 1, silentRetryStatus: true }
      );

      if (httpStatus === 403) {
        setLoadError(data?.error || 'Full Timed Mock Tests require a Pro subscription.');
        setLoadingPaper(false);
        return;
      }

      if (ok && data?.paper?.questions && data.paper.questions.length > 0) {
        const secs = (data.paper.durationMinutes || (modeToStart === 'pro_timed_10' ? 12 : 5)) * 60;
        setQuestions(data.paper.questions);
        setDurationSec(secs);
        setRemainingSec(secs);
        setAnswers({});
        setActiveIdx(0);
        setLatestScorecard(null);
        setStatus('running');
        return;
      }
    } catch {
      // Fallback smoothly below
    } finally {
      setLoadingPaper(false);
    }

    // Immediate offline/fallback test deck from lesson questions
    const count = modeToStart === 'pro_timed_10' ? 10 : 5;
    const secs = modeToStart === 'pro_timed_10' ? 12 * 60 : 5 * 60;
    const localQs = buildLocalQuestionsFromLesson(lesson, count);
    if (localQs.length === 0) {
      setLoadError('No mock questions found for this chapter yet.');
      return;
    }
    setQuestions(localQs);
    setDurationSec(secs);
    setRemainingSec(secs);
    setAnswers({});
    setActiveIdx(0);
    setLatestScorecard(null);
    setStatus('running');
  };

  const currentQuestion = questions[activeIdx];
  const answeredCount = useMemo(
    () => questions.filter((q) => typeof answers[q.id] === 'number').length,
    [questions, answers]
  );

  return (
    <div className="space-y-5">
      {/* Header & Mode Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              Timed Chapter Mock Test &amp; Instant Scorecard
            </h4>
            {isProUser ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" />
                <span>Pro Unlimited Unlocked</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                Free 5-Q Sample · Pro unlocks unlimited 10-Q Timed Sets
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Practice exam-speed accuracy on {lesson.chapterTitle} with countdown clock, instant scorecard, and framing feedback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingPaper}
            onClick={() => void handleStartTest('sample_5', status === 'submitted')}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Play className="h-3.5 w-3.5 text-[#0D9488]" />
            <span>5-Q Quick Mock (5m)</span>
          </button>

          <button
            type="button"
            disabled={loadingPaper}
            onClick={() => void handleStartTest('pro_timed_10', true)}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
              isProUser
                ? 'bg-[#1E3A8A] hover:bg-[#1D4ED8] dark:bg-blue-600'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {loadingPaper ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isProUser ? (
              <Trophy className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            <span>{isProUser ? '10-Q Pro Timed Test (12m)' : 'Unlock Unlimited 10-Q Pro Mock'}</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <span>{loadError}</span>
          {!isProUser && (
            <button
              type="button"
              onClick={onUpgradeClick}
              className="rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Upgrade to Pro
            </button>
          )}
        </div>
      )}

      {/* Ready Landing State */}
      {status === 'ready' && (
        <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 text-center dark:border-slate-800 dark:bg-slate-950/50">
          <Clock className="mx-auto h-8 w-8 text-[#1E3A8A] dark:text-blue-400" />
          <h5 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
            Ready to Start Timed Mock Test?
          </h5>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            Test covers MCQs, Concept checks, and Statement questions strictly from{' '}
            <strong>{lesson.chapterTitle}</strong>. Your accuracy and scorecards are saved automatically in your Progress Tracker.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              disabled={loadingPaper}
              onClick={() => void handleStartTest(isProUser ? 'pro_timed_10' : 'sample_5')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50"
            >
              {loadingPaper ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>
                {isProUser ? 'Start 10-Question Timed Test (12 Min)' : 'Start Free 5-Question Sample (5 Min)'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Active Timed Exam Runner */}
      {status === 'running' && currentQuestion && (
        <div className="space-y-4">
          {/* Countdown Strip & Question Palette */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-3 text-white dark:border-slate-700">
            <div className="flex items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-bold tabular-nums ${
                  remainingSec <= 60 ? 'bg-rose-600 text-white' : 'bg-white/10 text-amber-200'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatTimerClock(remainingSec)}</span>
              </span>
              <span className="tabular-nums text-xs text-slate-300">
                Answered: {answeredCount}/{questions.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {questions.map((q, idx) => {
                const isAnswered = typeof answers[q.id] === 'number';
                const isCurrent = idx === activeIdx;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`tabular-nums h-7 w-7 rounded-md text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-teal-400 text-slate-950 ring-2 ring-white'
                        : isAnswered
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={finishAndScoreTest}
              className="whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-600"
            >
              Submit Test
            </button>
          </div>

          {/* Question Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-bold text-[#1E3A8A] dark:text-blue-400">
                Question {activeIdx + 1} of {questions.length} · {currentQuestion.questionType}
              </span>
              <span>{currentQuestion.topicTag}</span>
            </div>

            <h5 className="mt-2.5 text-base font-bold leading-snug text-slate-900 dark:text-white">
              {currentQuestion.question}
            </h5>

            {currentQuestion.statements && currentQuestion.statements.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {currentQuestion.statements.map((st, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <strong className="mr-1.5 text-[#0D9488]">{st.label}:</strong>
                    {st.text}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {currentQuestion.options.map((opt, optIdx) => {
                const picked = answers[currentQuestion.id] === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [currentQuestion.id]: optIdx,
                      }))
                    }
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                      picked
                        ? 'border-[#1E3A8A] bg-indigo-50/80 font-semibold text-[#1E3A8A] ring-1 ring-[#1E3A8A]/40 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-200'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <span>
                      <strong className="mr-1.5">{OPTION_LETTERS[optIdx]}.</strong>
                      {opt}
                    </span>
                    {picked && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1E3A8A] dark:text-blue-400" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>

              {activeIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishAndScoreTest}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-4 py-1.5 text-xs font-bold text-white hover:bg-teal-700"
                >
                  <span>Finish &amp; View Scorecard</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Instant Scorecard & Solution Review */}
      {status === 'submitted' && latestScorecard && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/70 dark:bg-emerald-950/30">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Award className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Instant Scorecard · {latestScorecard.mode === 'pro_timed_10' ? 'Pro Timed' : 'Sample'}
                  </p>
                  <h5 className="tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                    {latestScorecard.score} / {latestScorecard.total} ({latestScorecard.accuracyPct}%)
                  </h5>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs dark:border-emerald-900 dark:bg-slate-900">
                  <span className="text-slate-500 dark:text-slate-400">Time Taken: </span>
                  <strong className="tabular-nums text-slate-900 dark:text-white">
                    {formatTimerClock(latestScorecard.timeTakenSec)}
                  </strong>
                </div>
                <button
                  type="button"
                  onClick={() => void handleStartTest(selectedMode, true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-600"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Take Another Set</span>
                </button>
              </div>
            </div>
          </div>

          {/* Solution Breakdown */}
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white p-5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/60">
            {questions.map((q, idx) => {
              const picked = answers[q.id];
              const isCorrect = picked === q.correctIndex;
              return (
                <div key={q.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      <span className="tabular-nums mr-1.5 text-[#1E3A8A] dark:text-blue-400">
                        Q{idx + 1}.
                      </span>
                      {q.question}
                    </p>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        isCorrect
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                      }`}
                    >
                      {isCorrect ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                      <span>{isCorrect ? 'Correct' : 'Review'}</span>
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                    <p>
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        Correct Option ({OPTION_LETTERS[q.correctIndex]}):
                      </strong>{' '}
                      {q.options[q.correctIndex]}
                      {typeof picked === 'number' && !isCorrect && (
                        <span className="ml-2 text-rose-600 dark:text-rose-400">
                          (Your answer: {OPTION_LETTERS[picked]})
                        </span>
                      )}
                    </p>
                    <p>{q.explanation}</p>
                    {q.whiteboardTrick && (
                      <p className="font-medium text-indigo-800 dark:text-indigo-300">
                        নিজে উত্তৰ বুজি লওক / Tip: {q.whiteboardTrick}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Chapter Attempts */}
      {chapterAttempts.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <h6 className="mb-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            Recent Mock Test Scorecards ({lesson.chapterTitle})
          </h6>
          <div className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
            {chapterAttempts.slice(0, 4).map((att) => (
              <div key={att.id} className="flex items-center justify-between gap-2 py-1.5 first:pt-0 last:pb-0">
                <span className="text-slate-600 dark:text-slate-300">
                  {new Date(att.completedAt).toLocaleDateString()} ·{' '}
                  {att.mode === 'pro_timed_10' ? 'Pro 10-Q' : 'Sample 5-Q'}
                </span>
                <span className="tabular-nums font-bold text-[#0D9488] dark:text-teal-400">
                  {att.score}/{att.total} ({att.accuracyPct}%) · {formatTimerClock(att.timeTakenSec)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
