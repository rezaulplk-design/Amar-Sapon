import { LanguageCode } from '../types/edu';

export interface RetryStatusInfo {
  attempt: number;
  maxAttempts: number;
  message: string;
}

export function getRetryStatusMessage(
  language: LanguageCode,
  attempt: number,
  maxAttempts: number,
  isSlowHint = false
): string {
  if (isSlowHint) {
    switch (language) {
      case 'as':
        return 'পাঠটো সাজু কৰি থকা হৈছে...';
      case 'hi':
        return 'पाठ तैयार किया जा रहा है...';
      case 'bn':
        return 'পাঠ প্রস্তুত করা হচ্ছে...';
      default:
        return 'Preparing your lesson...';
    }
  }

  switch (language) {
    case 'as':
      return `পুনৰ সংযোগ কৰা হৈছে (${attempt}/${maxAttempts})...`;
    case 'hi':
      return `पुनः प्रयास किया जा रहा है (${attempt}/${maxAttempts})...`;
    case 'bn':
      return `পুনরায় সংযোগ করা হচ্ছে (${attempt}/${maxAttempts})...`;
    default:
      return `Connecting (${attempt}/${maxAttempts})...`;
  }
}

export function getFriendlyBusyError(language: LanguageCode): string {
  switch (language) {
    case 'as':
      return 'অনুগ্ৰহ কৰি অলপ পিছত পুনৰ চেষ্টা কৰক।';
    case 'hi':
      return 'कृपया कुछ क्षण बाद पुनः प्रयास करें।';
    case 'bn':
      return 'অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।';
    default:
      return 'Please click Retry in a moment.';
  }
}

function isRetryableResponse(status: number, errorText?: string): boolean {
  if (status === 503 || status === 502 || status === 504 || status === 429) {
    return true;
  }
  const lower = (errorText || '').toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('try again')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export async function fetchAIWithRetry<T = Record<string, unknown>>(
  url: string,
  init: RequestInit,
  options: {
    language: LanguageCode;
    maxRetries?: number;
    silentRetryStatus?: boolean;
    onStatusChange?: (status: RetryStatusInfo | null) => void;
  }
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  const maxRetries = options.maxRetries ?? 3;
  const delaysMs = [900, 1600, 2400];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let slowTimer: number | null = null;
    if (!options.silentRetryStatus && options.onStatusChange && attempt === 0) {
      slowTimer = window.setTimeout(() => {
        options.onStatusChange?.({
          attempt: 1,
          maxAttempts: maxRetries,
          message: getRetryStatusMessage(options.language, 1, maxRetries, true),
        });
      }, 4500);
    }

    try {
      const res = await fetch(url, init);
      if (slowTimer !== null) {
        window.clearTimeout(slowTimer);
      }

      const data = (await res.json().catch(() => ({}))) as T & { error?: string };

      if (res.ok) {
        options.onStatusChange?.(null);
        return { ok: true, status: res.status, data };
      }

      if (attempt < maxRetries && isRetryableResponse(res.status, data?.error)) {
        const nextAttempt = attempt + 1;
        if (!options.silentRetryStatus) {
          options.onStatusChange?.({
            attempt: nextAttempt,
            maxAttempts: maxRetries,
            message: getRetryStatusMessage(options.language, nextAttempt, maxRetries),
          });
        }
        await sleep(delaysMs[attempt] ?? 1800);
        continue;
      }

      options.onStatusChange?.(null);
      return {
        ok: false,
        status: res.status,
        data: {
          ...data,
          error: isRetryableResponse(res.status, data?.error)
            ? getFriendlyBusyError(options.language)
            : data?.error || 'Request failed.',
        },
      };
    } catch {
      if (slowTimer !== null) {
        window.clearTimeout(slowTimer);
      }
      if (attempt < maxRetries) {
        const nextAttempt = attempt + 1;
        if (!options.silentRetryStatus) {
          options.onStatusChange?.({
            attempt: nextAttempt,
            maxAttempts: maxRetries,
            message: getRetryStatusMessage(options.language, nextAttempt, maxRetries),
          });
        }
        await sleep(delaysMs[attempt] ?? 1800);
        continue;
      }
      options.onStatusChange?.(null);
      return {
        ok: false,
        status: 503,
        data: { error: getFriendlyBusyError(options.language) } as T & { error?: string },
      };
    }
  }

  options.onStatusChange?.(null);
  return {
    ok: false,
    status: 503,
    data: { error: getFriendlyBusyError(options.language) } as T & { error?: string },
  };
}

export async function solveStudioImageDoubt(params: {
  track: string;
  language: LanguageCode;
  promptText: string;
  slideContext: string;
  imageDataUrl: string;
  audioDataUrl?: string;
  authToken?: string | null;
}): Promise<{ reply: string; transcribedVoice?: string } | null> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.authToken) {
    headers.Authorization = `Bearer ${params.authToken}`;
  }
  const combinedPrompt = [params.promptText, params.slideContext ? `Context: ${params.slideContext}` : '']
    .filter(Boolean)
    .join('\n');

  const { ok, data } = await fetchAIWithRetry<{
    transcribedVoice?: string;
    doubtRecord?: {
      solution?: {
        detectedQuestion?: string;
        coreConcept?: string;
        stepByStepSolution?: string[];
        finalAnswer?: string;
        examFormattingTip?: string;
      };
    };
  }>(
    '/api/ai/solve-doubt',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        track: params.track,
        language: params.language,
        format: 'Step-by-Step',
        promptText: combinedPrompt,
        imageDataUrl: params.imageDataUrl,
        audioDataUrl: params.audioDataUrl,
      }),
    },
    { language: params.language, maxRetries: 1, silentRetryStatus: true }
  );

  const sol = data.doubtRecord?.solution;
  if (!ok || !sol) return null;

  const formattedReply = [
    sol.coreConcept ? `${sol.coreConcept}` : '',
    ...(Array.isArray(sol.stepByStepSolution) ? sol.stepByStepSolution : []),
    sol.finalAnswer ? `Answer: ${sol.finalAnswer}` : '',
    sol.examFormattingTip ? `Exam Tip: ${sol.examFormattingTip}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (!formattedReply) return null;
  return {
    reply: formattedReply,
    transcribedVoice: data.transcribedVoice || sol.detectedQuestion || params.promptText,
  };
}
