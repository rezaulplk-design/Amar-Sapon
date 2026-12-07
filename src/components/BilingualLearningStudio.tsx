import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FileEdit,
  Globe,
  Languages,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { EXPLANATION_LANGUAGES } from '../data/translations';
import {
  BilingualLessonPayload,
  ExamTrack,
  ExplanationLanguageCode,
  LanguageCode,
  SpeechLanguageCode,
  SyllabusIndexItem,
} from '../types/edu';
import { fetchAIWithRetry, RetryStatusInfo } from '../utils/aiFetch';
import {
  AudioStatusSnapshot,
  BrowserVoiceInfo,
  continueActiveAudioAfterError,
  downloadActiveAudioWav,
  inspectVoiceAvailability,
  nextActiveSentence,
  pauseActiveAudio,
  playTextAudio,
  previousActiveSentence,
  primeBrowserAudioPlayback,
  resumeActiveAudio,
  retryActiveAudioFromFailedChunk,
  seekActiveAudioProgress,
  setActiveAudioPlaybackRate,
  stopAllAppAudio,
} from '../utils/audioPlayer';
import { buildFallbackBilingualLesson } from '../utils/fallbackBilingualLesson';
import { getCachedLessonFirst, saveLessonToCacheAndFirestore } from '../utils/cacheStorage';
import { sanitizeBilingualLesson } from '../utils/lessonSanitizer';

interface BilingualLearningStudioProps {
  chapterItem: SyllabusIndexItem;
  track: ExamTrack;
  classLabel: string;
  subjectName: string;
  appLanguage: LanguageCode;
  authToken: string | null;
}

const DEFAULT_EXP_LANG = (appLang: LanguageCode): ExplanationLanguageCode => {
  if (appLang === 'hi' || appLang === 'bn' || appLang === 'as') return appLang;
  return 'as';
};

const BILINGUAL_PLAYBACK_SPEEDS = [1, 1.25, 1.5, 2] as const;

function formatClock(sec?: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const BilingualLearningStudio: React.FC<BilingualLearningStudioProps> = ({
  chapterItem,
  track,
  classLabel,
  subjectName,
  appLanguage,
  authToken,
}) => {
  const [explanationLang, setExplanationLang] = useState<ExplanationLanguageCode>(() =>
    DEFAULT_EXP_LANG(appLanguage)
  );
  const [lesson, setLesson] = useState<BilingualLessonPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [retryStatus, setRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState<boolean>(false);

  // Sync highlighting across Original English Paragraph & Sentence-by-Sentence Cards
  const [activeSentenceKey, setActiveSentenceKey] = useState<string | null>(null);
  const [activeParagraphId, setActiveParagraphId] = useState<string | null>(null);

  // Custom English textbook passage mode (unchanged verbatim)
  const [customDrawerOpen, setCustomDrawerOpen] = useState<boolean>(false);
  const [customDraftText, setCustomDraftText] = useState<string>('');
  const [activeCustomText, setActiveCustomText] = useState<string>('');

  // Dual Voice Diagnostics (English TTS + Explanation Language TTS)
  const [enVoiceInfo, setEnVoiceInfo] = useState<BrowserVoiceInfo | null>(null);
  const [targetVoiceInfo, setTargetVoiceInfo] = useState<BrowserVoiceInfo | null>(null);

  // Independent Audio State
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>({
    id: null,
    state: 'idle',
    engine: null,
    message: '',
  });
  const [activeAudioLang, setActiveAudioLang] = useState<SpeechLanguageCode | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const cacheRef = useRef<Record<string, BilingualLessonPayload>>({});
  const canonicalOriginalsRef = useRef<
    Record<string, Array<{ heading?: string; originalEnglishParagraph: string }>>
  >({});
  const reqSeqRef = useRef<number>(0);
  const lastAudioClipRef = useRef<{
    id: string;
    text: string;
    lang: SpeechLanguageCode;
    syncIds?: { paragraphId?: string; sentenceKey?: string };
  } | null>(null);

  const chapterKey = chapterItem?.linkedChapterId || chapterItem?.id || 'default-chapter';
  const activeExpMeta = useMemo(
    () => EXPLANATION_LANGUAGES.find((l) => l.code === explanationLang) || EXPLANATION_LANGUAGES[0],
    [explanationLang]
  );

  // Follow appLanguage changes when global Medium switches between as / hi / bn
  useEffect(() => {
    if (appLanguage === 'as' || appLanguage === 'hi' || appLanguage === 'bn') {
      setExplanationLang(appLanguage);
    }
  }, [appLanguage]);

  // Reset active audio whenever chapter or explanation language changes
  useEffect(() => {
    stopAllAppAudio();
    setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
    setActiveAudioLang(null);
  }, [explanationLang]);

  // Reset chapter-specific custom state when switching chapters
  useEffect(() => {
    setActiveCustomText('');
    setCustomDraftText('');
    setCustomDrawerOpen(false);
    setActiveSentenceKey(null);
    setActiveParagraphId(null);
    stopAllAppAudio();
    setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
    setActiveAudioLang(null);
  }, [chapterKey]);

  useEffect(() => {
    return () => {
      stopAllAppAudio();
    };
  }, []);

  // Inspect browser voices for both English and selected Explanation Language
  useEffect(() => {
    let cancelled = false;
    const refreshVoices = () => {
      void inspectVoiceAvailability('en').then((info) => {
        if (!cancelled) setEnVoiceInfo(info);
      });
      void inspectVoiceAvailability(explanationLang).then((info) => {
        if (!cancelled) setTargetVoiceInfo(info);
      });
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
      return () => {
        cancelled = true;
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [explanationLang]);

  const stopAudio = () => {
    stopAllAppAudio();
    setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
    setActiveAudioLang(null);
  };

  const handlePlayAudio = async (
    clipId: string,
    text: string,
    lang: SpeechLanguageCode,
    syncIds?: { paragraphId?: string; sentenceKey?: string },
    forceRestart = false
  ) => {
    if (syncIds?.paragraphId) setActiveParagraphId(syncIds.paragraphId);
    if (syncIds?.sentenceKey) setActiveSentenceKey(syncIds.sentenceKey);

    if (
      !forceRestart &&
      audioStatus.id === clipId &&
      (audioStatus.state === 'playing' || audioStatus.state === 'loading')
    ) {
      stopAudio();
      return;
    }

    primeBrowserAudioPlayback();
    lastAudioClipRef.current = { id: clipId, text, lang, syncIds };
    setActiveAudioLang(lang);
    await playTextAudio({
      id: clipId,
      text,
      language: lang,
      trackMode: 'lesson',
      subject: subjectName,
      playbackRate,
      forceRestart,
      onStatus: (snap: AudioStatusSnapshot) => {
        setAudioStatus(snap);
        if (snap.state === 'idle') {
          setActiveAudioLang(null);
        }
      },
    });
  };

  const loadBilingualLesson = async (
    targetLang: ExplanationLanguageCode,
    customTextOverride?: string,
    forceRefresh = false
  ) => {
    const customStr = (customTextOverride ?? activeCustomText).trim();
    const cacheKey = customStr
      ? `custom::${customStr.slice(0, 60)}::${targetLang}`
      : `${chapterKey}::${targetLang}`;

    const reqSeq = ++reqSeqRef.current;

    if (!forceRefresh && !customStr) {
      if (cacheRef.current[cacheKey]) {
        const cached = cacheRef.current[cacheKey];
        setLesson(cached);
        setErrorMsg(null);
        setRetryStatus(null);
        setLoading(false);
        setUsingFallback(false);
        if (cached.paragraphs.length > 0 && !activeParagraphId) {
          setActiveParagraphId(cached.paragraphs[0].id);
        }
        return;
      }

      const stored = await getCachedLessonFirst<BilingualLessonPayload>({
        board: track,
        classLevel: classLabel,
        subject: subjectName,
        chapter: chapterKey,
        language: targetLang,
        lessonKind: 'bilingual',
      });
      if (reqSeqRef.current !== reqSeq) return;
      if (
        stored?.lesson &&
        Array.isArray(stored.lesson.paragraphs) &&
        stored.lesson.paragraphs.length > 0
      ) {
        const cleanStored = sanitizeBilingualLesson(stored.lesson);
        cacheRef.current[cacheKey] = cleanStored;
        if (!canonicalOriginalsRef.current[chapterKey]) {
          canonicalOriginalsRef.current[chapterKey] = cleanStored.paragraphs.map((p) => ({
            heading: p.heading,
            originalEnglishParagraph: p.originalEnglishParagraph,
          }));
        }
        setLesson(cleanStored);
        setErrorMsg(null);
        setRetryStatus(null);
        setLoading(false);
        setUsingFallback(false);
        setActiveParagraphId(cleanStored.paragraphs[0]?.id || null);
        return;
      }
    }

    setLoading(true);
    setErrorMsg(null);
    setRetryStatus(null);
    setUsingFallback(false);

    const existingOriginals = !customStr ? canonicalOriginalsRef.current[chapterKey] : undefined;

    const buildInstantFallback = () =>
      buildFallbackBilingualLesson({
        chapterId: chapterKey,
        chapterTitle: chapterItem.title,
        author: chapterItem.author,
        textbookTitle: chapterItem.textbookTitle,
        track,
        classLabel,
        subjectName,
        explanationLanguage: targetLang,
        customEnglishText: customStr || undefined,
        existingOriginalParagraphs: existingOriginals,
      });

    let slowTimerId: number | null = null;
    if (!forceRefresh) {
      slowTimerId = window.setTimeout(() => {
        if (reqSeqRef.current !== reqSeq) return;
        const instant = buildInstantFallback();
        if (!customStr && !canonicalOriginalsRef.current[chapterKey]) {
          canonicalOriginalsRef.current[chapterKey] = instant.paragraphs.map((p) => ({
            heading: p.heading,
            originalEnglishParagraph: p.originalEnglishParagraph,
          }));
        }
        setLesson(instant);
        setLoading(false);
        setRetryStatus(null);
        setUsingFallback(false);
        setActiveParagraphId(instant.paragraphs[0]?.id || null);
      }, 6500);
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const { ok, data } = await fetchAIWithRetry<{ lesson?: BilingualLessonPayload }>(
        '/api/ai/bilingual-lesson',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            chapterId: chapterKey,
            chapterTitle: chapterItem.title,
            author: chapterItem.author || '',
            textbookTitle: chapterItem.textbookTitle || '',
            track,
            classLabel,
            subjectName,
            subtopics: chapterItem.subtopics,
            isFreeSample: chapterItem.isFreeSample,
            explanationLanguage: targetLang,
            customEnglishText: customStr || undefined,
            existingOriginalParagraphs: existingOriginals,
            forceRefresh,
          }),
        },
        {
          language: targetLang,
          maxRetries: 1,
          silentRetryStatus: true,
        }
      );

      if (slowTimerId !== null) window.clearTimeout(slowTimerId);

      if (ok && data.lesson && Array.isArray(data.lesson.paragraphs) && data.lesson.paragraphs.length > 0) {
        const cleanAiLesson = sanitizeBilingualLesson(data.lesson);
        if (!customStr) {
          cacheRef.current[cacheKey] = cleanAiLesson;
          if (!canonicalOriginalsRef.current[chapterKey]) {
            canonicalOriginalsRef.current[chapterKey] = cleanAiLesson.paragraphs.map((p) => ({
              heading: p.heading,
              originalEnglishParagraph: p.originalEnglishParagraph,
            }));
          }
          void saveLessonToCacheAndFirestore({
            board: track,
            classLevel: classLabel,
            subject: subjectName,
            chapter: chapterKey,
            language: targetLang,
            lessonKind: 'bilingual',
            lessonData: cleanAiLesson,
          });
        }
        if (reqSeqRef.current !== reqSeq) return;
        setLesson(cleanAiLesson);
        setUsingFallback(false);
        setActiveParagraphId(cleanAiLesson.paragraphs[0]?.id || null);
      } else {
        if (reqSeqRef.current !== reqSeq) return;
        const fallback = buildInstantFallback();
        if (!customStr && !canonicalOriginalsRef.current[chapterKey]) {
          canonicalOriginalsRef.current[chapterKey] = fallback.paragraphs.map((p) => ({
            heading: p.heading,
            originalEnglishParagraph: p.originalEnglishParagraph,
          }));
        }
        setLesson(fallback);
        setUsingFallback(false);
        setErrorMsg(null);
        setActiveParagraphId(fallback.paragraphs[0]?.id || null);
      }
    } catch {
      if (slowTimerId !== null) window.clearTimeout(slowTimerId);
      if (reqSeqRef.current !== reqSeq) return;
      const fallback = buildInstantFallback();
      setLesson(fallback);
      setUsingFallback(false);
      setActiveParagraphId(fallback.paragraphs[0]?.id || null);
    } finally {
      if (slowTimerId !== null) window.clearTimeout(slowTimerId);
      if (reqSeqRef.current === reqSeq) {
        setLoading(false);
        setRetryStatus(null);
      }
    }
  };

  useEffect(() => {
    void loadBilingualLesson(explanationLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterKey, explanationLang, activeCustomText]);

  const fullEnglishScript = useMemo(() => {
    if (!lesson) return '';
    return lesson.paragraphs.map((p) => p.originalEnglishParagraph).join(' ');
  }, [lesson]);

  const fullTargetScript = useMemo(() => {
    if (!lesson) return '';
    return [
      lesson.introNoteInTarget,
      ...lesson.paragraphs.map((p) => p.targetTranslation),
    ]
      .filter(Boolean)
      .join(' ');
  }, [lesson]);

  const handleApplyCustomPassage = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customDraftText.trim();
    if (cleaned.length < 10) return;
    stopAudio();
    setActiveCustomText(cleaned);
    setCustomDrawerOpen(false);
  };

  const handleResetToChapter = () => {
    stopAudio();
    setCustomDraftText('');
    setActiveCustomText('');
    setCustomDrawerOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Studio Control Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/70">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] dark:text-blue-400">
                <Languages className="h-3.5 w-3.5" />
                <span>Bilingual Learning System</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Original English + {activeExpMeta.nativeName}</span>
            </div>
            <h4 className="mt-1 text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              {activeCustomText ? 'Custom English Passage' : chapterItem.title}
            </h4>
          </div>

          {/* Explanation Language Switcher (Assamese, Hindi, Bengali) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Explain in:
            </span>
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-900">
              {EXPLANATION_LANGUAGES.map((lang) => {
                const selected = explanationLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      stopAudio();
                      setExplanationLang(lang.code);
                    }}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[#0D9488] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                    }`}
                  >
                    {lang.nativeName}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Global Dual Play Controls + Custom Text Toggle */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!lesson || loading}
              onClick={() =>
                void handlePlayAudio('global-en', fullEnglishScript, 'en', {
                  paragraphId: lesson?.paragraphs[0]?.id,
                })
              }
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {audioStatus.id === 'global-en' && audioStatus.state === 'loading' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : audioStatus.id === 'global-en' && audioStatus.state === 'playing' ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>
                {audioStatus.id === 'global-en' && audioStatus.state === 'playing'
                  ? 'Stop English'
                  : 'Play English Lesson'}
              </span>
            </button>

            <button
              type="button"
              disabled={!lesson || loading}
              onClick={() =>
                void handlePlayAudio('global-target', fullTargetScript, explanationLang, {
                  paragraphId: lesson?.paragraphs[0]?.id,
                })
              }
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 disabled:opacity-50"
            >
              {audioStatus.id === 'global-target' && audioStatus.state === 'loading' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : audioStatus.id === 'global-target' && audioStatus.state === 'playing' ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>
                {audioStatus.id === 'global-target' && audioStatus.state === 'playing'
                  ? `Stop ${activeExpMeta.shortNative}`
                  : `Play ${activeExpMeta.nativeName}`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeCustomText && (
              <button
                type="button"
                onClick={handleResetToChapter}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Back to Chapter</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCustomDrawerOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FileEdit className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-blue-400" />
              <span>{customDrawerOpen ? 'Hide Custom Input' : 'Paste English Text'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadBilingualLesson(explanationLang, undefined, true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Voice Isolation & Dual TTS Status Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/90 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                <strong className="text-[#1E3A8A] dark:text-blue-300">English Voice:</strong>{' '}
                {enVoiceInfo?.statusNote || 'English TTS ready'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[#0D9488] dark:text-teal-300">
                  {activeExpMeta.name} Voice:
                </strong>{' '}
                {targetVoiceInfo?.statusNote || `${activeExpMeta.name} TTS ready`}
              </span>
            </div>
        </div>

        {/* Active Audio Playback Bar */}
        {audioStatus.state !== 'idle' && (
          <div
            role="status"
            className={`mt-3 space-y-2.5 rounded-xl border px-3.5 py-3 text-xs ${
              audioStatus.state === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200'
                : 'border-indigo-200 bg-indigo-50/70 dark:border-indigo-900/60 dark:bg-indigo-950/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p
                  className={`font-semibold ${
                    audioStatus.state === 'error'
                      ? 'text-rose-950 dark:text-rose-200'
                      : 'text-indigo-950 dark:text-indigo-200'
                  }`}
                >
                  {(audioStatus.language || activeAudioLang) === 'en'
                    ? 'English Pronunciation Audio'
                    : `${
                        EXPLANATION_LANGUAGES.find(
                          (l) => l.code === (audioStatus.language || activeAudioLang)
                        )?.nativeName || activeExpMeta.nativeName
                      } Explanation Audio`}
                </p>
                <p
                  className={`mt-0.5 ${
                    audioStatus.state === 'error'
                      ? 'text-rose-800 dark:text-rose-300'
                      : 'text-indigo-800 dark:text-indigo-300'
                  }`}
                >
                  {audioStatus.message}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {BILINGUAL_PLAYBACK_SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => {
                        setPlaybackRate(spd);
                        setActiveAudioPlaybackRate(spd);
                      }}
                      className={`tabular-nums whitespace-nowrap shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-colors ${
                        playbackRate === spd
                          ? 'bg-[#1E3A8A] text-white dark:bg-blue-600'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => previousActiveSentence()}
                  disabled={(audioStatus.activeChunkIndex ?? 0) <= 0}
                  title="Previous Sentence"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <SkipBack className="h-3 w-3" />
                  <span>Prev</span>
                </button>

                <button
                  type="button"
                  onClick={() => nextActiveSentence()}
                  disabled={
                    (audioStatus.activeChunkIndex ?? 0) >=
                    Math.max(0, (audioStatus.totalChunks || 1) - 1)
                  }
                  title="Next Sentence"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>Next</span>
                  <SkipForward className="h-3 w-3" />
                </button>

                {audioStatus.state === 'playing' && (
                  <button
                    type="button"
                    onClick={pauseActiveAudio}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-900 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-200"
                  >
                    <Pause className="h-3 w-3" />
                    <span>Pause</span>
                  </button>
                )}
                {audioStatus.state === 'paused' && (
                  <button
                    type="button"
                    onClick={() => void resumeActiveAudio()}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    <Play className="h-3 w-3" />
                    <span>Resume</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void downloadActiveAudioWav()}
                  title="Download WAV audio"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-teal-200 bg-white px-2 py-1 text-xs font-semibold text-[#0D9488] hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300"
                >
                  <Download className="h-3 w-3" />
                  <span>WAV</span>
                </button>
                {lastAudioClipRef.current && audioStatus.state !== 'loading' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (audioStatus.state === 'error' && audioStatus.canRetry) {
                        primeBrowserAudioPlayback();
                        void retryActiveAudioFromFailedChunk();
                        return;
                      }
                      const clip = lastAudioClipRef.current;
                      if (clip) {
                        void handlePlayAudio(clip.id, clip.text, clip.lang, clip.syncIds, true);
                      }
                    }}
                    className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      audioStatus.state === 'error'
                        ? 'bg-[#1E3A8A] text-white hover:bg-[#1D4ED8] dark:bg-blue-600'
                        : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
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
                {audioStatus.state === 'error' && audioStatus.canContinue && (
                  <button
                    type="button"
                    onClick={() => {
                      primeBrowserAudioPlayback();
                      void continueActiveAudioAfterError();
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <SkipForward className="h-3 w-3" />
                    <span>Continue</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopAudio}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white dark:bg-slate-700"
                >
                  <Square className="h-3 w-3" />
                  <span>{audioStatus.state === 'error' ? 'Dismiss' : 'Stop'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Audio playback progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round((audioStatus.progressRatio || 0) * 100)}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
                  seekActiveAudioProgress(ratio);
                }}
                className="relative h-2 flex-1 cursor-pointer overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-[#1E3A8A] transition-all duration-150 dark:bg-blue-500"
                  style={{
                    width: `${Math.max(4, Math.min(100, Math.round((audioStatus.progressRatio || 0) * 100)))}%`,
                  }}
                />
              </div>
              <span className="tabular-nums shrink-0 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {formatClock(audioStatus.elapsedSec)} / {formatClock(audioStatus.totalDurationSec)}
              </span>
            </div>

            {audioStatus.activeChunkText && (
              <p className="rounded-lg bg-white/80 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:bg-slate-900/80 dark:text-slate-100">
                {audioStatus.activeChunkText}
              </p>
            )}
          </div>
        )}

        {/* Custom English Text Drawer */}
        {customDrawerOpen && (
          <form
            onSubmit={handleApplyCustomPassage}
            className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/80"
          >
            <label
              htmlFor="custom-bilingual-english"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              Paste any English textbook paragraph (displayed 100% unchanged, translated &amp; explained in {activeExpMeta.nativeName}):
            </label>
            <textarea
              id="custom-bilingual-english"
              value={customDraftText}
              onChange={(e) => setCustomDraftText(e.target.value)}
              rows={4}
              maxLength={4000}
              placeholder="Paste an English paragraph or two from your textbook here..."
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#1E3A8A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCustomDrawerOpen(false)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={customDraftText.trim().length < 10}
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
              >
                Translate &amp; Explain in {activeExpMeta.shortNative}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center dark:border-slate-800 dark:bg-slate-950/60">
          <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1E3A8A] dark:text-blue-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            Loading synchronized English + {activeExpMeta.nativeName} lesson...
          </p>
        </div>
      )}

      {/* Lesson Body */}
      {!loading && lesson && (
        <div className="space-y-6">
          {/* Teacher Intro Note in Target Language */}
          {lesson.introNoteInTarget && (
            <div className="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4 dark:border-teal-900/60 dark:bg-teal-950/25">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] dark:text-teal-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>আমাৰ সপোন · Lesson Note ({lesson.explanationLanguageName})</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void handlePlayAudio(
                      `bilingual-intro-${explanationLang}`,
                      lesson.introNoteInTarget,
                      explanationLang
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0D9488] hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-900 dark:text-teal-300"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Play {activeExpMeta.shortNative}</span>
                </button>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {lesson.introNoteInTarget}
              </p>
            </div>
          )}

          {/* Paragraph-by-Paragraph Synchronized Cards */}
          <div className="space-y-6">
            {lesson.paragraphs.map((para) => {
              const isParaFocused = activeParagraphId === para.id;
              const enParaClipId = `${para.id}-en`;
              const targetParaClipId = `${para.id}-${explanationLang}`;

              return (
                <article
                  key={para.id}
                  onClick={() => setActiveParagraphId(para.id)}
                  className={`rounded-2xl border bg-white p-4 sm:p-5 transition-colors dark:bg-slate-950/75 ${
                    isParaFocused
                      ? 'border-[#1E3A8A]/45 ring-1 ring-[#1E3A8A]/15 dark:border-blue-500/50'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {/* Paragraph Header + Separate English & Target Play Buttons */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#1E3A8A] dark:text-blue-400" />
                      <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                        {para.heading || `Paragraph ${para.paragraphIndex}`}
                      </h5>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handlePlayAudio(
                            enParaClipId,
                            para.originalEnglishParagraph,
                            'en',
                            { paragraphId: para.id }
                          );
                        }}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>
                          {audioStatus.id === enParaClipId && audioStatus.state === 'playing'
                            ? 'Stop English'
                            : 'Play English'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handlePlayAudio(
                            targetParaClipId,
                            para.targetTranslation,
                            explanationLang,
                            { paragraphId: para.id }
                          );
                        }}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#0D9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>
                          {audioStatus.id === targetParaClipId && audioStatus.state === 'playing'
                            ? `Stop ${activeExpMeta.shortNative}`
                            : `Play ${activeExpMeta.nativeName}`}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* 1. Original Unchanged English Paragraph (Interactive Sentence Sync) */}
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/70">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-400">
                      Original English Lesson (Unchanged)
                    </p>
                    {para.sentences.length > 0 ? (
                      <p className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">
                        {para.sentences.map((sent, sIdx) => {
                          const syncKey = `${para.id}::${sent.id}`;
                          const isSentActive = activeSentenceKey === syncKey;
                          return (
                            <React.Fragment key={sent.id}>
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveParagraphId(para.id);
                                  setActiveSentenceKey(syncKey);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setActiveParagraphId(para.id);
                                    setActiveSentenceKey(syncKey);
                                  }
                                }}
                                title="Click to highlight synchronized explanation below"
                                className={`cursor-pointer rounded px-0.5 transition-colors ${
                                  isSentActive
                                    ? 'bg-amber-200/80 text-slate-950 underline decoration-[#1E3A8A] decoration-2 underline-offset-4 dark:bg-amber-500/30 dark:text-white'
                                    : 'hover:bg-blue-100/70 dark:hover:bg-blue-900/40'
                                }`}
                              >
                                {sent.englishSentence}
                              </span>
                              {sIdx < para.sentences.length - 1 ? ' ' : ''}
                            </React.Fragment>
                          );
                        })}
                      </p>
                    ) : (
                      <p className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100">
                        {para.originalEnglishParagraph}
                      </p>
                    )}
                  </div>

                  {/* 2. Accurate Translation Directly Below Each English Paragraph */}
                  <div className="mt-3 rounded-xl border border-teal-200/80 bg-teal-50/45 p-4 dark:border-teal-900/60 dark:bg-teal-950/20">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0D9488] dark:text-teal-300">
                      {activeExpMeta.nativeName} Translation
                    </p>
                    <p className="text-sm leading-relaxed text-slate-800 sm:text-[15px] dark:text-slate-100">
                      {para.targetTranslation}
                    </p>
                  </div>

                  {/* 3. Difficult English Words Explained in Target Language */}
                  {para.difficultWords.length > 0 && (
                    <div className="mt-5">
                      <h6 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Difficult Words Explained in {activeExpMeta.nativeName}
                      </h6>
                      <div className="grid gap-3 md:grid-cols-2">
                        {para.difficultWords.map((w) => {
                          const wEnId = `${w.id}-en`;
                          const wTargetId = `${w.id}-${explanationLang}`;
                          return (
                            <div
                              key={w.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <span className="text-sm font-bold text-[#1E3A8A] dark:text-blue-300">
                                    {w.word}
                                  </span>
                                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                                    {w.partOfSpeech}
                                    {w.pronunciationGuide ? ` · /${w.pronunciationGuide}/` : ''}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handlePlayAudio(
                                        wEnId,
                                        `${w.word}. ${w.simpleUsageExampleEn}`,
                                        'en'
                                      )
                                    }
                                    className="rounded-md border border-blue-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#1E3A8A] hover:bg-blue-50 dark:border-blue-800 dark:bg-slate-950 dark:text-blue-300"
                                  >
                                    {audioStatus.id === wEnId && audioStatus.state === 'playing'
                                      ? 'Stop EN'
                                      : 'EN Audio'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handlePlayAudio(
                                        wTargetId,
                                        `${w.meaningInTarget}. ${w.simpleUsageExampleTarget}`,
                                        explanationLang
                                      )
                                    }
                                    className="rounded-md border border-teal-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#0D9488] hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-950 dark:text-teal-300"
                                  >
                                    {audioStatus.id === wTargetId && audioStatus.state === 'playing'
                                      ? 'Stop'
                                      : `${activeExpMeta.shortNative} Audio`}
                                  </button>
                                </div>
                              </div>

                              <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-white">
                                {w.meaningInTarget}
                              </p>

                              <div className="mt-2 space-y-1 border-t border-slate-200/70 pt-2 text-xs dark:border-slate-800">
                                <p className="text-slate-700 dark:text-slate-300">
                                  <strong className="text-slate-900 dark:text-white">Ex:</strong>{' '}
                                  {w.simpleUsageExampleEn}
                                </p>
                                <p className="text-[#0D9488] dark:text-teal-300">
                                  {w.simpleUsageExampleTarget}
                                </p>
                                {(w.synonym || w.antonym) && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {w.synonym ? `Synonym: ${w.synonym}` : ''}
                                    {w.synonym && w.antonym ? ' · ' : ''}
                                    {w.antonym ? `Antonym: ${w.antonym}` : ''}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 4. Synchronized Sentence-by-Sentence Explanations */}
                  {para.sentences.length > 0 && (
                    <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <h6 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Sentence-by-Sentence Synchronized Explanations (Click any sentence to sync)
                      </h6>
                      <div className="space-y-2.5">
                        {para.sentences.map((sent) => {
                          const syncKey = `${para.id}::${sent.id}`;
                          const isSentActive = activeSentenceKey === syncKey;
                          const sEnId = `${sent.id}-en`;
                          const sTargetId = `${sent.id}-${explanationLang}`;

                          return (
                            <div
                              key={sent.id}
                              onClick={() => {
                                setActiveParagraphId(para.id);
                                setActiveSentenceKey(syncKey);
                              }}
                              className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                                isSentActive
                                  ? 'border-amber-400 bg-amber-50/70 dark:border-amber-500/70 dark:bg-amber-950/25'
                                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50'
                              }`}
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-[#1E3A8A] sm:text-sm dark:text-blue-300">
                                  <span className="tabular-nums mr-1.5 text-slate-400">
                                    S{sent.sentenceIndex}.
                                  </span>
                                  {sent.englishSentence}
                                </p>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handlePlayAudio(sEnId, sent.englishSentence, 'en', {
                                        paragraphId: para.id,
                                        sentenceKey: syncKey,
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-[#1E3A8A] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#1D4ED8]"
                                  >
                                    <Play className="h-2.5 w-2.5 fill-current" />
                                    <span>
                                      {audioStatus.id === sEnId && audioStatus.state === 'playing'
                                        ? 'Stop'
                                        : 'EN'}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void handlePlayAudio(
                                        sTargetId,
                                        `${sent.targetTranslation}. ${sent.explanationInTarget}`,
                                        explanationLang,
                                        {
                                          paragraphId: para.id,
                                          sentenceKey: syncKey,
                                        }
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md bg-[#0D9488] px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                                  >
                                    <Volume2 className="h-2.5 w-2.5" />
                                    <span>
                                      {audioStatus.id === sTargetId && audioStatus.state === 'playing'
                                        ? 'Stop'
                                        : activeExpMeta.shortNative}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              <p className="mt-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                                {sent.targetTranslation}
                              </p>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                {sent.explanationInTarget}
                              </p>
                              {sent.grammarPoint && (
                                <p className="mt-1.5 text-[11px] font-medium text-[#0D9488] dark:text-teal-300">
                                  Grammar Note: {sent.grammarPoint}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Simple Grammar Explanations & Bilingual Examples */}
          {lesson.grammarNotes.length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/75">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#0D9488] dark:text-teal-400" />
                  <h5 className="text-sm font-bold text-slate-900 sm:text-base dark:text-white">
                    Simple Grammar Explanations &amp; Examples ({activeExpMeta.nativeName})
                  </h5>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {lesson.grammarNotes.map((note) => {
                  const gTargetId = `${note.id}-${explanationLang}`;
                  return (
                    <div
                      key={note.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h6 className="text-sm font-bold text-[#1E3A8A] dark:text-blue-300">
                          {note.topicTitle}
                        </h6>
                        <button
                          type="button"
                          onClick={() =>
                            void handlePlayAudio(
                              gTargetId,
                              `${note.topicTitle}. ${note.ruleExplanationInTarget}`,
                              explanationLang
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-950 dark:text-teal-300"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>
                            {audioStatus.id === gTargetId && audioStatus.state === 'playing'
                              ? 'Stop'
                              : activeExpMeta.shortNative}
                          </span>
                        </button>
                      </div>

                      {note.formulaOrPattern && (
                        <p className="mt-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200">
                          {note.formulaOrPattern}
                        </p>
                      )}

                      <p className="mt-2.5 text-xs leading-relaxed text-slate-700 sm:text-sm dark:text-slate-300">
                        {note.ruleExplanationInTarget}
                      </p>

                      {note.examples.length > 0 && (
                        <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-3 dark:border-slate-800">
                          {note.examples.map((ex, exIdx) => {
                            const exEnId = `${note.id}-ex-${exIdx}-en`;
                            const exTargetId = `${note.id}-ex-${exIdx}-${explanationLang}`;
                            return (
                              <div
                                key={exIdx}
                                className="rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="font-semibold text-slate-900 dark:text-white">
                                    {ex.english}
                                  </p>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handlePlayAudio(exEnId, ex.english, 'en')
                                      }
                                      className="rounded border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3A8A] dark:border-blue-800 dark:text-blue-300"
                                    >
                                      EN
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handlePlayAudio(
                                          exTargetId,
                                          ex.targetExplanation,
                                          explanationLang
                                        )
                                      }
                                      className="rounded border border-teal-200 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D9488] dark:border-teal-800 dark:text-teal-300"
                                    >
                                      {activeExpMeta.shortNative}
                                    </button>
                                  </div>
                                </div>
                                <p className="mt-1 text-slate-600 dark:text-slate-300">
                                  {ex.targetExplanation}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
