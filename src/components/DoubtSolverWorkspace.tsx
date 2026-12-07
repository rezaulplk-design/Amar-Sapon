import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  FileText,
  ImagePlus,
  Loader2,
  Mic,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { LANGUAGES, TRACK_META, UI_TRANSLATIONS } from '../data/translations';
import { DoubtRecord, ExamTrack, LanguageCode, SubscriptionTier, UserProfile } from '../types/edu';
import { fetchAIWithRetry, RetryStatusInfo } from '../utils/aiFetch';
import {
  AudioStatusSnapshot,
  BrowserVoiceInfo,
  inspectVoiceAvailability,
  pauseActiveAudio,
  playTextAudio,
  resumeActiveAudio,
  stopAllAppAudio,
} from '../utils/audioPlayer';
import { buildDoubtSolutionPdfSpec } from '../utils/pdfExport';
import { saveStudentQAEntry } from '../utils/cacheStorage';
import { auth } from '../lib/firebase';
import { WatermarkedPdfModal } from './WatermarkedPdfModal';

interface DoubtSolverWorkspaceProps {
  selectedTrack: ExamTrack;
  language: LanguageCode;
  authToken: string | null;
  user: UserProfile | null;
  subscriptionTier: SubscriptionTier;
  localDoubts: DoubtRecord[];
  onDoubtResolved: (record: DoubtRecord, updatedUser: UserProfile | null) => void;
  onUpgradeClick: () => void;
}

const FORMAT_OPTIONS = [
  'Step-by-Step Solution',
  '2 Marks Exam Answer',
  '3 Marks Exam Answer',
  '4 Marks Exam Answer',
  'MCQ Shortcut Method',
];

export const DoubtSolverWorkspace: React.FC<DoubtSolverWorkspaceProps> = ({
  selectedTrack,
  language,
  authToken,
  user,
  subscriptionTier,
  localDoubts,
  onDoubtResolved,
  onUpgradeClick,
}) => {
  const ui = UI_TRANSLATIONS[language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [imageDataUrl, setImageDataUrl] = useState<string>('');
  const [pdfOpen, setPdfOpen] = useState<boolean>(false);
  const [audioDataUrl, setAudioDataUrl] = useState<string>('');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordTimerId, setRecordTimerId] = useState<number | null>(null);
  const [promptText, setPromptText] = useState('');
  const [answerFormat, setAnswerFormat] = useState(FORMAT_OPTIONS[0]);
  const [loading, setLoading] = useState(false);
  const [retryStatus, setRetryStatus] = useState<RetryStatusInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<DoubtRecord | null>(localDoubts[0] || null);
  const [transcribedVoice, setTranscribedVoice] = useState<string>('');
  const [audioStatus, setAudioStatus] = useState<AudioStatusSnapshot>({
    id: null,
    state: 'idle',
    engine: null,
    message: '',
  });
  const [voiceInfo, setVoiceInfo] = useState<BrowserVoiceInfo | null>(null);

  useEffect(() => {
    return () => {
      stopAllAppAudio();
    };
  }, []);

  useEffect(() => {
    stopAllAppAudio();
    setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
  }, [language, selectedTrack, activeResult?.id]);

  useEffect(() => {
    let cancelled = false;
    const refreshVoice = () => {
      void inspectVoiceAvailability(language).then((info) => {
        if (!cancelled) setVoiceInfo(info);
      });
    };
    refreshVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoice);
      return () => {
        cancelled = true;
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoice);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [language]);

  const handleImageFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setErrorMsg('Image must be under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const loadSampleNotebookPhoto = async () => {
    try {
      const resp = await fetch('/src/assets/images/doubt_solver_preview_1796062546820.jpg');
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImageDataUrl(reader.result);
          setPromptText('Solve Example 1 quadratic equation and verify Newton 2nd Law components shown on the page.');
          setErrorMsg(null);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setErrorMsg('Could not load sample notebook image.');
    }
  };

  const startRecording = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setAudioDataUrl(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      const timer = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
      setRecordTimerId(timer);
    } catch {
      setErrorMsg('Microphone permission denied or unavailable in this browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      if (recordTimerId !== null) {
        window.clearInterval(recordTimerId);
        setRecordTimerId(null);
      }
    }
  };

  const handleSolveDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageDataUrl && !audioDataUrl && !promptText.trim()) {
      setErrorMsg('Upload a photo, record a voice question, or type your problem first.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setRetryStatus(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const { ok, data } = await fetchAIWithRetry<{
        transcribedVoice?: string;
        doubtRecord?: DoubtRecord;
        user?: UserProfile | null;
      }>(
        '/api/ai/solve-doubt',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            track: selectedTrack,
            language,
            format: answerFormat,
            promptText,
            imageDataUrl,
            audioDataUrl,
          }),
        },
        {
          language,
          maxRetries: 1,
          silentRetryStatus: true,
        }
      );

      if (!ok) {
        setErrorMsg(data.error || 'Failed to solve doubt.');
        return;
      }
      setTranscribedVoice(data.transcribedVoice || '');
      if (data.doubtRecord) {
        setActiveResult(data.doubtRecord);
        onDoubtResolved(data.doubtRecord, data.user || null);
        const sol = data.doubtRecord.solution;
        void saveStudentQAEntry({
          userId: auth.currentUser?.uid || user?.id,
          board: selectedTrack,
          subject: selectedTrack,
          chapter: sol.detectedQuestion || 'Snap & Speak Doubt',
          chapterId: `doubt-${selectedTrack}`,
          language,
          question:
            data.transcribedVoice ||
            promptText.trim() ||
            sol.detectedQuestion ||
            'Visual / Voice Doubt',
          answer: `${sol.coreConcept}\n\n${sol.stepByStepSolution.join('\n')}\n\nFinal Answer: ${sol.finalAnswer}`,
          mode: audioDataUrl ? 'voice' : 'text',
        });
      }
    } catch {
      setErrorMsg('Network error reaching AI Doubt Solver.');
    } finally {
      setRetryStatus(null);
      setLoading(false);
    }
  };

  const handleSpeakSolution = (forceRestart = false) => {
    if (!activeResult) return;
    const id = `doubt-${activeResult.id}`;
    if (
      !forceRestart &&
      audioStatus.id === id &&
      (audioStatus.state === 'playing' || audioStatus.state === 'loading')
    ) {
      stopAllAppAudio();
      setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
      return;
    }
    const sol = activeResult.solution;
    const speechText = `${sol.detectedQuestion}. ${sol.coreConcept}. ${sol.stepByStepSolution.join('. ')}. Final answer: ${sol.finalAnswer}`;
    void playTextAudio({
      id,
      text: speechText,
      language,
      subject: selectedTrack,
      forceRestart,
      onStatus: setAudioStatus,
    });
  };

  const dailyUsed = user?.dailyDoubtsUsed ?? 0;
  const langLabel = LANGUAGES.find((l) => l.code === language)?.nativeName || 'English';

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <p className="text-xs font-semibold text-[#1E3A8A] dark:text-blue-400">
            Multimodal Vision &amp; Voice · {TRACK_META[selectedTrack].shortLabel} · {langLabel}
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {ui.snapSpeakTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{ui.snapSpeakDesc}</p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          {subscriptionTier === 'free' ? (
            <div className="text-right">
              <p className="text-slate-500 dark:text-slate-400">Daily Free Quota</p>
              <p className="tabular-nums font-semibold text-slate-900 dark:text-white">
                {user ? `${dailyUsed}/5 used today` : '5/day free · Sign in to track'}
              </p>
            </div>
          ) : (
            <p className="font-semibold text-[#059669] dark:text-emerald-400">
              Unlimited Pro Doubt Solving Active
            </p>
          )}
          {subscriptionTier === 'free' && (
            <button
              type="button"
              onClick={onUpgradeClick}
              className="whitespace-nowrap shrink-0 rounded-lg border border-[#1E3A8A]/25 bg-[#1E3A8A]/8 px-3 py-1.5 font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A]/12 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
            >
              Unlock Unlimited
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Input Column */}
        <form
          onSubmit={handleSolveDoubt}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          {/* Image Capture / Upload */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                1. Photo of Textbook / Handwritten Problem
              </label>
              <button
                type="button"
                onClick={() => void loadSampleNotebookPhoto()}
                className="text-xs font-medium text-indigo-800 hover:underline dark:text-indigo-400"
              >
                Try Sample Photo
              </button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleImageFile(e.target.files?.[0])}
            />

            {imageDataUrl ? (
              <div className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                <img
                  src={imageDataUrl}
                  alt="Uploaded question preview"
                  referrerPolicy="no-referrer"
                  className="max-h-52 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageDataUrl('')}
                  aria-label="Remove uploaded image"
                  className="absolute right-2 top-2 rounded-md bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center dark:border-slate-700 dark:bg-slate-950/60">
                <Camera className="h-6 w-6 text-slate-400" />
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  Capture a question or upload a PNG/JPG page
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>Upload / Capture Image</span>
                </button>
              </div>
            )}
          </div>

          {/* Voice Recording */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              2. Record Voice Doubt (Assamese, Hindi, Bangla, English)
            </label>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center gap-2.5">
                {!recording ? (
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>{audioDataUrl ? 'Re-record Voice' : 'Start Mic'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>Stop ({recordSeconds}s)</span>
                  </button>
                )}
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {recording
                    ? 'Listening to your question...'
                    : audioDataUrl
                      ? 'Voice clip attached'
                      : 'Optional voice query'}
                </span>
              </div>
              {audioDataUrl && !recording && (
                <button
                  type="button"
                  onClick={() => setAudioDataUrl('')}
                  className="text-xs text-rose-600 hover:underline dark:text-rose-400"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Text & Exam Format */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              3. Question Text or Additional Context
            </label>
            <textarea
              rows={3}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Type your math, physics, biology, or ADRE/SSC doubt here..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Output Format
            </label>
            <select
              value={answerFormat}
              onChange={(e) => setAnswerFormat(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {FORMAT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {retryStatus && (
            <div
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200"
            >
              {retryStatus.message}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{loading ? 'Analyzing Question...' : `Solve in ${langLabel}`}</span>
          </button>
        </form>

        {/* Solution Display Column */}
        <div className="space-y-6 lg:col-span-7">
          {activeResult ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeResult.solution.subjectAndTrack} · {activeResult.format} ·{' '}
                    {activeResult.solution.languageName}
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    Verified Step-by-Step Explanation
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSpeakSolution(false)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {audioStatus.state === 'loading' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : audioStatus.state === 'playing' ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {audioStatus.state === 'loading'
                        ? 'Preparing Audio...'
                        : audioStatus.state === 'playing'
                          ? 'Stop Audio'
                          : 'Listen to Explanation'}
                    </span>
                  </button>

                  {(audioStatus.state === 'playing' || audioStatus.state === 'paused') && (
                    <button
                      type="button"
                      onClick={() => {
                        if (audioStatus.state === 'paused') {
                          void resumeActiveAudio();
                        } else {
                          pauseActiveAudio();
                        }
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-900 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200"
                    >
                      {audioStatus.state === 'paused' ? (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Resume</span>
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pause</span>
                        </>
                      )}
                    </button>
                  )}

                  {audioStatus.state !== 'idle' && audioStatus.state !== 'loading' && (
                    <button
                      type="button"
                      onClick={() => handleSpeakSolution(true)}
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Replay</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPdfOpen(true)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#1E3A8A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{ui.exportPdf}</span>
                  </button>
                </div>
              </div>

              {audioStatus.state !== 'idle' ? (
                <div
                  role="status"
                  className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
                    audioStatus.state === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200'
                      : audioStatus.nativeVoiceMissing || audioStatus.usedFallbackVoice
                        ? 'border-amber-200 bg-amber-50/85 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-indigo-200 bg-indigo-50/70 text-indigo-950 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-100'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2 font-medium">
                    {audioStatus.state === 'error' ? (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 shrink-0 text-indigo-700 dark:text-indigo-300" />
                    )}
                    <span>{audioStatus.message}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {audioStatus.state === 'error' && (
                      <button
                        type="button"
                        onClick={() => handleSpeakSolution(true)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#1E3A8A] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Retry Audio</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        stopAllAppAudio();
                        setAudioStatus({ id: null, state: 'idle', engine: null, message: '' });
                      }}
                      className="font-semibold underline"
                    >
                      {audioStatus.state === 'error' ? 'Dismiss' : 'Stop'}
                    </button>
                  </div>
                </div>
              ) : (
                voiceInfo && (
                  <div
                    role="status"
                    className={`mt-3 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs ${
                      voiceInfo.matchType === 'missing'
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A] dark:text-blue-400" />
                    <span>
                      <strong className="font-semibold">
                        {ui.mediumLabel}: {langLabel}
                      </strong>
                      <span> · {voiceInfo.statusNote}</span>
                    </span>
                  </div>
                )
              )}

              {transcribedVoice && (
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  <strong>Voice Transcription:</strong> “{transcribedVoice}”
                </p>
              )}

              <div className="mt-4 space-y-5">
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Verified Question
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {activeResult.solution.detectedQuestion}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Core Formula / Concept
                  </p>
                  <p className="mt-1 font-mono text-xs text-indigo-900 dark:text-indigo-300">
                    {activeResult.solution.coreConcept}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Step-by-Step Solution
                  </p>
                  <ol className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeResult.solution.stepByStepSolution.map((step, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span className="tabular-nums font-mono text-xs font-semibold text-indigo-800 dark:text-indigo-400">
                          {String(i + 1).padStart(2, '0')}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
                  <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                    Final Exam-Ready Answer
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {activeResult.solution.finalAnswer}
                  </p>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    <strong>Exam Tip:</strong> {activeResult.solution.examFormattingTip}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <img
                src="/src/assets/images/doubt_solver_preview_1796062546820.jpg"
                alt="Handwritten physics and quadratic equations notebook example"
                referrerPolicy="no-referrer"
                className="mb-5 h-44 w-64 rounded-xl object-cover shadow-xs"
              />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Instant Vision &amp; Voice Verification
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Upload a photo of a handwritten derivation, printed textbook problem, or record a spoken question. Click “Try Sample Photo” on the left to test immediately.
              </p>
            </div>
          )}

          {/* Doubt History */}
          {localDoubts.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h4 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                Recent Doubt History ({localDoubts.length})
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {localDoubts.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveResult(item)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left first:pt-0 last:pb-0 hover:text-indigo-800 dark:hover:text-indigo-300"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                        {item.solution.detectedQuestion}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {item.track} · {item.format}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 text-xs text-slate-400">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <WatermarkedPdfModal
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        spec={
          activeResult
            ? buildDoubtSolutionPdfSpec(activeResult, TRACK_META[selectedTrack].shortLabel)
            : null
        }
      />
    </section>
  );
};
