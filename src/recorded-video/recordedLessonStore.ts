import { AITeachingLesson, ExamTrack, LanguageCode } from '../types/edu';
import { fetchAIWithRetry } from '../utils/aiFetch';
import {
  getCachedLessonFirst,
  saveLessonToCacheAndFirestore,
} from '../utils/cacheStorage';
import {
  buildLocalFallbackTeachingLesson,
  hydrateTeachingLessonWithFallback,
} from '../utils/fallbackLesson';

export interface LoadRecordedLessonParams {
  board: ExamTrack;
  classLevel: string;
  subjectName: string;
  chapterStorageId: string;
  chapterTitle: string;
  briefOverview?: string;
  subtopics: string[];
  author?: string;
  pageNumber?: number;
  textbookTitle?: string;
  isFreeSample?: boolean;
  language: LanguageCode;
  authToken?: string | null;
  forceReload?: boolean;
  isCurrentRequest?: () => boolean;
  onInstantFallback?: (lesson: AITeachingLesson) => void;
}

export interface LoadRecordedLessonResult {
  lesson: AITeachingLesson;
  source: 'memory' | 'cache' | 'pregenerated' | 'ai' | 'fallback';
}

const memoryRecordedLessonStore = new Map<string, AITeachingLesson>();

function buildStoreKey(params: {
  board: string;
  classLevel: string;
  subjectName: string;
  chapterStorageId: string;
  language: LanguageCode;
}): string {
  return [
    params.board,
    params.classLevel,
    params.subjectName,
    params.chapterStorageId,
    params.language,
  ].join('::');
}

export function buildRecordedFallbackLesson(
  params: LoadRecordedLessonParams
): AITeachingLesson {
  return buildLocalFallbackTeachingLesson({
    chapterId: params.chapterStorageId,
    chapterTitle: params.chapterTitle,
    briefOverview: params.briefOverview,
    subtopics: params.subtopics,
    track: params.board,
    classLabel: params.classLevel,
    subjectName: params.subjectName,
    language: params.language,
    author: params.author,
    pageNumber: params.pageNumber,
    textbookTitle: params.textbookTitle,
  });
}

/**
 * Cache-first loader for Recorded & Live Video Classrooms across সূচীপত্ৰ and অনুশীলনী.
 * Priority: Memory -> Local IDB / Firestore lessons_cache -> Pre-generated server asset -> AI API -> Instant local syllabus fallback.
 */
export async function loadRecordedLessonForClassroom(
  params: LoadRecordedLessonParams
): Promise<LoadRecordedLessonResult> {
  const storeKey = buildStoreKey(params);
  const fallbackInput = {
    chapterId: params.chapterStorageId,
    chapterTitle: params.chapterTitle,
    briefOverview: params.briefOverview,
    subtopics: params.subtopics,
    track: params.board,
    classLabel: params.classLevel,
    subjectName: params.subjectName,
    language: params.language,
    author: params.author,
    pageNumber: params.pageNumber,
    textbookTitle: params.textbookTitle,
  };

  if (!params.forceReload) {
    const memHit = memoryRecordedLessonStore.get(storeKey);
    if (memHit) {
      return {
        lesson: hydrateTeachingLessonWithFallback(memHit, fallbackInput),
        source: 'memory',
      };
    }

    const stored = await getCachedLessonFirst<AITeachingLesson>({
      board: params.board,
      classLevel: params.classLevel,
      subject: params.subjectName,
      chapter: params.chapterStorageId,
      language: params.language,
      lessonKind: 'teaching',
    });
    if (stored?.lesson) {
      const hydrated = hydrateTeachingLessonWithFallback(stored.lesson, fallbackInput);
      memoryRecordedLessonStore.set(storeKey, hydrated);
      return { lesson: hydrated, source: 'cache' };
    }

    try {
      const pregenRes = await fetch(
        `/api/voice/pregenerated-lesson?chapterId=${encodeURIComponent(
          params.chapterStorageId
        )}&language=${encodeURIComponent(params.language)}`
      );
      if (pregenRes.ok) {
        const pregenJson = (await pregenRes.json()) as {
          ready?: boolean;
          lesson?: AITeachingLesson | null;
        };
        if (pregenJson.ready && pregenJson.lesson) {
          const hydrated = hydrateTeachingLessonWithFallback(pregenJson.lesson, fallbackInput);
          memoryRecordedLessonStore.set(storeKey, hydrated);
          void saveLessonToCacheAndFirestore({
            board: params.board,
            classLevel: params.classLevel,
            subject: params.subjectName,
            chapter: params.chapterStorageId,
            language: params.language,
            lessonKind: 'teaching',
            lessonData: hydrated,
          });
          return { lesson: hydrated, source: 'pregenerated' };
        }
      }
    } catch {
      // Fall through cleanly to AI API + fallback timer
    }
  }

  let slowTimerId: number | null = null;
  if (!params.forceReload && params.onInstantFallback) {
    slowTimerId = window.setTimeout(() => {
      if (params.isCurrentRequest && !params.isCurrentRequest()) return;
      params.onInstantFallback?.(buildRecordedFallbackLesson(params));
    }, 6500);
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.authToken) {
      headers.Authorization = `Bearer ${params.authToken}`;
    }

    const { ok, data } = await fetchAIWithRetry<{ lesson?: AITeachingLesson }>(
      '/api/ai/teach-chapter',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          chapterId: params.chapterStorageId,
          chapterTitle: params.chapterTitle,
          author: params.author || '',
          pageNumber: params.pageNumber,
          textbookTitle: params.textbookTitle || '',
          track: params.board,
          classLabel: params.classLevel,
          subjectName: params.subjectName,
          subtopics: params.subtopics,
          isFreeSample: params.isFreeSample,
          language: params.language,
          forceRefresh: Boolean(params.forceReload),
        }),
      },
      {
        language: params.language,
        maxRetries: 1,
        silentRetryStatus: true,
      }
    );

    if (slowTimerId !== null) window.clearTimeout(slowTimerId);

    if (ok && data.lesson) {
      const hydrated = hydrateTeachingLessonWithFallback(data.lesson, fallbackInput);
      memoryRecordedLessonStore.set(storeKey, hydrated);
      void saveLessonToCacheAndFirestore({
        board: params.board,
        classLevel: params.classLevel,
        subject: params.subjectName,
        chapter: params.chapterStorageId,
        language: params.language,
        lessonKind: 'teaching',
        lessonData: hydrated,
      });
      return { lesson: hydrated, source: 'ai' };
    }
  } catch {
    if (slowTimerId !== null) window.clearTimeout(slowTimerId);
  } finally {
    if (slowTimerId !== null) window.clearTimeout(slowTimerId);
  }

  const fallback = buildRecordedFallbackLesson(params);
  return { lesson: fallback, source: 'fallback' };
}
