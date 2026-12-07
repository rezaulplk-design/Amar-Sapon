import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Square,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatAudioClock, PLAYBACK_SPEEDS } from './voiceNarration';
import { MEDIUM_VIDEO_FRAMES, SupportedVideoMedium } from './MediumVideoFrame';
import { ClassroomSlide } from './WhiteboardPresentation';

export interface PopUpVideoModalProps {
  open: boolean;
  onClose: () => void;
  mode: 'recorded' | 'live';
  classTrackBadge?: string;
  medium: SupportedVideoMedium;
  activeLangName: string;
  chapterTitle: string;
  subjectName: string;
  currentSlide: ClassroomSlide | undefined;
  safeIndex: number;
  visibleSlides: ClassroomSlide[];
  isPlaying: boolean;
  isVoiceLoading: boolean;
  isVoicePaused: boolean;
  isVoiceSpeaking: boolean;
  isAudioMuted: boolean;
  playbackRate: number;
  autoAdvanceEnabled: boolean;
  elapsedSec: number;
  totalDurationSec: number;
  progressRatio: number;
  speechEnergy: number;
  audioState: string;
  onPlayPause: () => void;
  onReplaySlide: () => void;
  onStopPlayback: () => void;
  onToggleMute: () => void;
  onSpeedChange: (spd: number) => void;
  onToggleAutoAdvance: () => void;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onSelectSlide: (idx: number) => void;
  onSeekProgress?: (ratio: number) => void;
  labels: {
    playClass: string;
    pauseClass: string;
    resumeClass: string;
    replaySlide: string;
    stopAudio: string;
    prevTopic: string;
    nextTopic: string;
    recordedMode: string;
    liveMode: string;
    preparingVoice: string;
  };
  flowLabels: {
    autoAdvanceOn: string;
    autoAdvanceOff: string;
    sceneLabel: string;
  };
  footerSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const PopUpVideoModal: React.FC<PopUpVideoModalProps> = ({
  open,
  onClose,
  mode,
  classTrackBadge,
  medium,
  activeLangName,
  chapterTitle,
  subjectName,
  currentSlide,
  safeIndex,
  visibleSlides,
  isPlaying,
  isVoiceLoading,
  isVoicePaused,
  isVoiceSpeaking,
  isAudioMuted,
  playbackRate,
  autoAdvanceEnabled,
  elapsedSec,
  totalDurationSec,
  progressRatio,
  speechEnergy,
  audioState,
  onPlayPause,
  onReplaySlide,
  onStopPlayback,
  onToggleMute,
  onSpeedChange,
  onToggleAutoAdvance,
  onPrevSlide,
  onNextSlide,
  onSelectSlide,
  onSeekProgress,
  labels,
  flowLabels,
  footerSlot,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const cfg = MEDIUM_VIDEO_FRAMES[medium] || MEDIUM_VIDEO_FRAMES.as;
  const playBtnText = isVoiceLoading
    ? labels.preparingVoice
    : isPlaying
      ? labels.pauseClass
      : isVoicePaused
        ? labels.resumeClass
        : labels.playClass;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`আমাৰ সপোন Pop-Up Video Frame — ${chapterTitle}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-2 backdrop-blur-sm sm:p-4"
    >
      <div className="cinema-modal-enter flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-950 shadow-2xl">
        {/* Top Accent Strip */}
        <div className={`h-1.5 w-full shrink-0 bg-gradient-to-r ${cfg.accentStripClass}`} />

        {/* Cinema Modal Header */}
        <div
          className={`flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 ${
            mode === 'live' ? cfg.headerLiveClass : cfg.headerRecordedClass
          }`}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="font-extrabold tracking-tight text-amber-200">আমাৰ সপোন</span>
              <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-white">
                {mode === 'live' ? (
                  <Radio className="h-3 w-3 shrink-0" />
                ) : (
                  <Video className="h-3 w-3 shrink-0" />
                )}
                <span>{classTrackBadge || (mode === 'live' ? labels.liveMode : labels.recordedMode)}</span>
              </span>
              <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${cfg.mediumPillClass}`}>
                <Maximize2 className="h-3 w-3 shrink-0" />
                <span>{activeLangName}</span>
              </span>
              <span className="tabular-nums rounded-md bg-slate-950/40 px-2 py-0.5 text-white/95">
                {flowLabels.sceneLabel} {safeIndex + 1}/{Math.max(1, visibleSlides.length)}
              </span>
            </div>
            <p className="truncate text-sm font-bold text-white sm:text-base">
              {subjectName} — {chapterTitle}
            </p>
          </div>

          {/* Voice Bars + Close */}
          <div className="flex items-center gap-3">
            <div className="hidden h-5 items-end gap-0.5 sm:flex" aria-hidden="true">
              {[0.45, 0.9, 0.65, 1.0, 0.5].map((base, i) => {
                const amp =
                  isVoiceSpeaking && !isAudioMuted
                    ? Math.min(1, Math.max(0.25, base * (0.45 + speechEnergy * 0.8)))
                    : 0.25;
                return (
                  <span
                    key={i}
                    className={`w-1 rounded-full transition-all duration-150 ${
                      isVoiceSpeaking && !isAudioMuted ? 'bg-emerald-300' : 'bg-white/40'
                    }`}
                    style={{ height: `${Math.round(amp * 18)}px` }}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Pop-Up Video Frame"
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/25 bg-slate-950/45 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-600 hover:border-rose-400"
            >
              <X className="h-4 w-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Video Stage Content */}
        <div className="flex-1 overflow-y-auto bg-slate-900/95 p-3 sm:p-5">
          <div className="mx-auto max-w-5xl space-y-4">
            {currentSlide && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2 text-xs text-slate-300">
                <span className="truncate font-semibold text-amber-300">
                  {currentSlide.categoryLabel} · {currentSlide.slideTitle}
                </span>
                <div className="horizontal-scroll-strip flex max-w-full items-center gap-1">
                  {visibleSlides.slice(0, 14).map((sl, idx) => (
                    <button
                      key={sl.id}
                      type="button"
                      onClick={() => onSelectSlide(idx)}
                      className={`tabular-nums shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                        idx === safeIndex
                          ? 'bg-teal-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                  {visibleSlides.length > 14 && (
                    <span className="tabular-nums px-1 text-[11px] text-slate-400">
                      +{visibleSlides.length - 14}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-4">{children}</div>
          </div>
        </div>

        {/* Optional Live Doubt Footer Slot (for Live Class Modal) */}
        {footerSlot && (
          <div className="shrink-0 border-t border-slate-800 bg-slate-900 px-4 py-2.5">
            {footerSlot}
          </div>
        )}

        {/* Sticky Cinema Transport & Playback Controls */}
        <div className="shrink-0 border-t border-slate-800 bg-slate-950 px-4 py-3 text-white sm:px-5">
          {audioState !== 'idle' && (
            <div className="mb-2.5 flex items-center gap-3">
              <div
                role="slider"
                tabIndex={0}
                aria-label="Cinema audio progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round((progressRatio || 0) * 100)}
                onClick={(e) => {
                  if (!onSeekProgress) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
                  onSeekProgress(ratio);
                }}
                className="relative h-1.5 flex-1 cursor-pointer overflow-hidden rounded-full bg-slate-800"
              >
                <div
                  className="h-full rounded-full bg-teal-400 transition-all duration-150"
                  style={{
                    width: `${Math.max(3, Math.min(100, Math.round((progressRatio || 0) * 100)))}%`,
                  }}
                />
              </div>
              <span className="tabular-nums shrink-0 text-[11px] font-semibold text-slate-300">
                {formatAudioClock(elapsedSec)} / {formatAudioClock(totalDurationSec)}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onPlayPause}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-colors ${
                  mode === 'live'
                    ? 'bg-[#0D9488] hover:bg-teal-600'
                    : 'bg-[#1E3A8A] hover:bg-blue-700'
                }`}
              >
                {isVoiceLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span>{playBtnText}</span>
              </button>

              <button
                type="button"
                onClick={onReplaySlide}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{labels.replaySlide}</span>
              </button>

              {(isPlaying || isVoicePaused || audioState !== 'idle') && (
                <button
                  type="button"
                  onClick={onStopPlayback}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-rose-800 bg-rose-950/60 px-2.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900/70"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>{labels.stopAudio}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                  isAudioMuted
                    ? 'border-amber-600/70 bg-amber-950/50 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {isAudioMuted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{isAudioMuted ? 'Muted' : 'Mute'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-0.5 rounded-lg border border-slate-800 bg-slate-900 p-0.5">
                {PLAYBACK_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onSpeedChange(spd)}
                    className={`tabular-nums whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                      playbackRate === spd
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleAutoAdvance}
                className={`whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  autoAdvanceEnabled
                    ? 'border-emerald-700 bg-emerald-950/60 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                {autoAdvanceEnabled ? flowLabels.autoAdvanceOn : flowLabels.autoAdvanceOff}
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={onPrevSlide}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>{labels.prevTopic}</span>
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= visibleSlides.length - 1}
                  onClick={onNextSlide}
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                >
                  <span>{labels.nextTopic}</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
