import { ExamTrack, LanguageCode } from '../types/edu';

export interface MockTestAttemptRecord {
  id: string;
  track: ExamTrack;
  classLabel: string;
  subject: string;
  chapterId: string;
  chapterTitle: string;
  language: LanguageCode;
  mode: 'sample_5' | 'pro_timed_10';
  score: number;
  total: number;
  accuracyPct: number;
  durationSec: number;
  timeTakenSec: number;
  completedAt: string;
}

const MOCK_RESULTS_KEY = 'amarsapon_mock_results_v1';
const MAX_STORED_ATTEMPTS = 60;

export function loadMockTestHistory(): MockTestAttemptRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(MOCK_RESULTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is MockTestAttemptRecord =>
        Boolean(item && typeof item.id === 'string' && typeof item.accuracyPct === 'number')
    );
  } catch {
    return [];
  }
}

export function saveMockTestAttempt(attempt: MockTestAttemptRecord): MockTestAttemptRecord[] {
  const existing = loadMockTestHistory().filter((item) => item.id !== attempt.id);
  const next = [attempt, ...existing].slice(0, MAX_STORED_ATTEMPTS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MOCK_RESULTS_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('amarsapon:mock-results-updated'));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function computeTrackAccuracySummary(
  attempts: MockTestAttemptRecord[],
  track?: ExamTrack
): {
  totalAttempts: number;
  avgAccuracyPct: number;
  bestAccuracyPct: number;
  latestAccuracyPct: number | null;
} {
  const filtered = track ? attempts.filter((a) => a.track === track) : attempts;
  if (filtered.length === 0) {
    return {
      totalAttempts: 0,
      avgAccuracyPct: 0,
      bestAccuracyPct: 0,
      latestAccuracyPct: null,
    };
  }
  const sum = filtered.reduce((acc, item) => acc + item.accuracyPct, 0);
  const best = filtered.reduce((acc, item) => Math.max(acc, item.accuracyPct), 0);
  return {
    totalAttempts: filtered.length,
    avgAccuracyPct: Math.round(sum / filtered.length),
    bestAccuracyPct: best,
    latestAccuracyPct: filtered[0]?.accuracyPct ?? null,
  };
}
