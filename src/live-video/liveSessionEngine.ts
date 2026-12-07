import { auth } from '../lib/firebase';
import type { ExamTrack, LanguageCode } from '../types/edu';
import { fetchAIWithRetry, solveStudioImageDoubt } from '../utils/aiFetch';
import { saveStudentQAEntry } from '../utils/cacheStorage';

export interface LiveDoubtResolution {
  reply: string;
  transcribedVoice?: string;
}

export interface ResolveLiveDoubtParams {
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  slideContext: string;
  sessionTitle?: string;
  language: LanguageCode;
  questionText: string;
  audioDataUrl?: string;
  imageDataUrl?: string;
  authToken?: string | null;
  teacherName?: string;
  persistToHistory?: boolean;
}

export async function compressDoubtPhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Empty photo.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size <= 1_400_000) {
          resolve(rawUrl);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function resolveLiveClassroomDoubt(
  params: ResolveLiveDoubtParams
): Promise<LiveDoubtResolution | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.authToken) {
    headers.Authorization = `Bearer ${params.authToken}`;
  }

  const persist = (question: string, answer: string, mode: 'voice' | 'text') => {
    if (params.persistToHistory === false) return;
    void saveStudentQAEntry({
      userId: auth.currentUser?.uid,
      board: params.track,
      classLevel: params.classLabel,
      subject: params.subjectName,
      chapter: params.chapterTitle || 'Chapter',
      chapterId: params.chapterId || 'chapter',
      language: params.language,
      question,
      answer,
      mode,
      teacherName: params.teacherName,
    });
  };

  if (params.imageDataUrl) {
    const imgRes = await solveStudioImageDoubt({
      track: params.track,
      language: params.language,
      promptText: params.questionText,
      slideContext: `${params.chapterTitle || 'Chapter'} (${params.slideContext})`,
      imageDataUrl: params.imageDataUrl,
      audioDataUrl: params.audioDataUrl,
      authToken: params.authToken || null,
    });
    if (!imgRes) return null;
    persist(
      imgRes.transcribedVoice || params.questionText || 'Photo question',
      imgRes.reply,
      params.audioDataUrl ? 'voice' : 'text'
    );
    return imgRes;
  }

  if (params.audioDataUrl) {
    const { ok, data } = await fetchAIWithRetry<{
      transcribedVoice?: string;
      reply?: string;
    }>(
      '/api/ai/teach-followup',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          chapterTitle: `${params.chapterTitle || 'Chapter'} (${params.slideContext})`,
          subjectName: params.subjectName,
          track: params.track,
          classLabel: params.classLabel,
          language: params.language,
          question: params.questionText,
          audioDataUrl: params.audioDataUrl,
        }),
      },
      { language: params.language, maxRetries: 1, silentRetryStatus: true }
    );
    if (!ok || !data.reply) return null;
    persist(
      data.transcribedVoice || params.questionText || 'Voice question',
      data.reply,
      'voice'
    );
    return {
      reply: data.reply,
      transcribedVoice: data.transcribedVoice,
    };
  }

  const { ok, data } = await fetchAIWithRetry<{ reply?: string }>(
    '/api/ai/live-qa',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        track: params.track,
        classLabel: params.classLabel,
        subjectName: params.subjectName,
        chapterTitle: params.chapterTitle,
        slideContext: params.slideContext,
        sessionTitle: params.sessionTitle,
        language: params.language,
        question: params.questionText,
      }),
    },
    { language: params.language, maxRetries: 1, silentRetryStatus: true }
  );
  if (!ok || !data.reply) return null;
  persist(params.questionText, data.reply, 'text');
  return {
    reply: data.reply,
  };
}

export async function requestLiveSessionChatReply(params: {
  sessionTitle: string;
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  chapterTitle: string;
  language: LanguageCode;
  question: string;
  authToken?: string | null;
}): Promise<string | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.authToken) {
    headers.Authorization = `Bearer ${params.authToken}`;
  }
  const { ok, data } = await fetchAIWithRetry<{ reply?: string }>(
    '/api/ai/live-qa',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sessionTitle: params.sessionTitle,
        track: params.track,
        classLabel: params.classLabel,
        subjectName: params.subjectName,
        chapterTitle: params.chapterTitle,
        language: params.language,
        question: params.question,
      }),
    },
    { language: params.language, maxRetries: 3 }
  );
  return ok && data.reply ? data.reply : null;
}
