import React from 'react';
import { Globe, Presentation, Radio, Video, Volume2, VolumeX } from 'lucide-react';
import { LanguageCode } from '../types/edu';

export type SupportedVideoMedium = 'as' | 'hi' | 'bn' | 'en';

export const SUPPORTED_VIDEO_MEDIA: readonly SupportedVideoMedium[] = ['as', 'hi', 'bn', 'en'];

export function normalizeVideoMedium(lang?: LanguageCode | string | null): SupportedVideoMedium {
  if (lang === 'hi' || lang === 'bn' || lang === 'en' || lang === 'as') {
    return lang;
  }
  return 'as';
}

export interface MediumVideoFrameConfig {
  code: SupportedVideoMedium;
  nativeName: string;
  englishName: string;
  localeTag: string;
  scriptBadge: string;
  recordedFrameTitle: string;
  liveFrameTitle: string;
  explanationBadge: string;
  voiceTrackLabel: string;
  frameBorderClass: string;
  frameBgClass: string;
  headerRecordedClass: string;
  headerLiveClass: string;
  mediumPillClass: string;
  activeTabClass: string;
  inactiveTabClass: string;
  accentStripClass: string;
}

export const MEDIUM_VIDEO_FRAMES: Record<SupportedVideoMedium, MediumVideoFrameConfig> = {
  as: {
    code: 'as',
    nativeName: 'অসমীয়া',
    englishName: 'Assamese',
    localeTag: 'as-IN',
    scriptBadge: 'অসমীয়া মাধ্যম · Default Video Frame',
    recordedFrameTitle: 'অসমীয়া ভিডিঅ’ শ্ৰেণী ফ্ৰেম (Video Class)',
    liveFrameTitle: 'অসমীয়া লাইভ শ্ৰেণী ফ্ৰেম (Live Class)',
    explanationBadge: 'সম্পূৰ্ণ অধ্যায় ব্যাখ্যা · কেৱল ভিডিঅ’ শ্লাইডত',
    voiceTrackLabel: 'অসমীয়া কণ্ঠ ট্ৰেক (as-IN)',
    frameBorderClass: 'border-[#1E3A8A]/35 dark:border-blue-800/70',
    frameBgClass: 'bg-white/95 dark:bg-slate-900/95',
    headerRecordedClass: 'bg-gradient-to-r from-[#0F2557] via-[#1E3A8A] to-[#0D9488] text-white',
    headerLiveClass: 'bg-gradient-to-r from-[#0B3B3A] via-[#0D9488] to-[#1E3A8A] text-white',
    mediumPillClass: 'bg-amber-300/20 text-amber-100 ring-1 ring-amber-300/40',
    activeTabClass: 'bg-white text-[#1E3A8A] shadow-xs',
    inactiveTabClass: 'text-blue-100/90 hover:bg-white/15 hover:text-white',
    accentStripClass: 'from-[#1E3A8A] via-[#0D9488] to-[#D97706]',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    localeTag: 'hi-IN',
    scriptBadge: 'देवनागरी माध्यम · Hindi Video Frame',
    recordedFrameTitle: 'हिन्दी वीडियो कक्षा फ्रेम (Video Class)',
    liveFrameTitle: 'हिन्दी लाइव कक्षा फ्रेम (Live Class)',
    explanationBadge: 'पूर्ण अध्याय व्याख्या · केवल वीडियो स्लाइड्स में',
    voiceTrackLabel: 'हिन्दी वॉइस ट्रैक (hi-IN)',
    frameBorderClass: 'border-amber-500/40 dark:border-amber-700/70',
    frameBgClass: 'bg-white/95 dark:bg-slate-900/95',
    headerRecordedClass: 'bg-gradient-to-r from-[#7C2D12] via-[#B45309] to-[#1E3A8A] text-white',
    headerLiveClass: 'bg-gradient-to-r from-[#7C2D12] via-[#D97706] to-[#0D9488] text-white',
    mediumPillClass: 'bg-white/20 text-amber-50 ring-1 ring-amber-200/45',
    activeTabClass: 'bg-white text-[#92400E] shadow-xs',
    inactiveTabClass: 'text-amber-50/90 hover:bg-white/15 hover:text-white',
    accentStripClass: 'from-[#D97706] via-[#B45309] to-[#1E3A8A]',
  },
  bn: {
    code: 'bn',
    nativeName: 'বাংলা',
    englishName: 'Bangla',
    localeTag: 'bn-IN',
    scriptBadge: 'বাংলা মাধ্যম · Bangla Video Frame',
    recordedFrameTitle: 'বাংলা ভিডিও ক্লাস ফ্রেম (Video Class)',
    liveFrameTitle: 'বাংলা লাইভ ক্লাস ফ্রেম (Live Class)',
    explanationBadge: 'সম্পূর্ণ অধ্যায় ব্যাখ্যা · শুধুমাত্র ভিডিও স্লাইডে',
    voiceTrackLabel: 'বাংলা ভয়েস ট্র্যাক (bn-IN)',
    frameBorderClass: 'border-emerald-600/40 dark:border-emerald-700/70',
    frameBgClass: 'bg-white/95 dark:bg-slate-900/95',
    headerRecordedClass: 'bg-gradient-to-r from-[#064E3B] via-[#047857] to-[#1E3A8A] text-white',
    headerLiveClass: 'bg-gradient-to-r from-[#064E3B] via-[#0D9488] to-[#047857] text-white',
    mediumPillClass: 'bg-emerald-300/20 text-emerald-50 ring-1 ring-emerald-200/45',
    activeTabClass: 'bg-white text-[#065F46] shadow-xs',
    inactiveTabClass: 'text-emerald-50/90 hover:bg-white/15 hover:text-white',
    accentStripClass: 'from-[#059669] via-[#0D9488] to-[#1E3A8A]',
  },
  en: {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    localeTag: 'en-IN',
    scriptBadge: 'English Medium · Dedicated Video Frame',
    recordedFrameTitle: 'English Video Class Frame',
    liveFrameTitle: 'English Live Class Frame',
    explanationBadge: 'Full Chapter Explanation · Inside Video Slides Only',
    voiceTrackLabel: 'English Voice Track (en-IN)',
    frameBorderClass: 'border-sky-600/40 dark:border-sky-700/70',
    frameBgClass: 'bg-white/95 dark:bg-slate-900/95',
    headerRecordedClass: 'bg-gradient-to-r from-[#0F172A] via-[#1E40AF] to-[#0284C7] text-white',
    headerLiveClass: 'bg-gradient-to-r from-[#0F172A] via-[#0284C7] to-[#0D9488] text-white',
    mediumPillClass: 'bg-sky-300/20 text-sky-50 ring-1 ring-sky-200/45',
    activeTabClass: 'bg-white text-[#0369A1] shadow-xs',
    inactiveTabClass: 'text-sky-50/90 hover:bg-white/15 hover:text-white',
    accentStripClass: 'from-[#0284C7] via-[#1E3A8A] to-[#0D9488]',
  },
};

export interface MediumVideoFrameProps {
  medium: SupportedVideoMedium;
  mode: 'recorded' | 'live';
  chapterId: string;
  chapterTitle: string;
  subjectName: string;
  isSpeaking?: boolean;
  isMuted?: boolean;
  onSelectMedium: (nextMedium: SupportedVideoMedium) => void;
  children: React.ReactNode;
}

export const MediumVideoFrame: React.FC<MediumVideoFrameProps> = ({
  medium,
  mode,
  chapterId,
  chapterTitle,
  subjectName,
  isSpeaking = false,
  isMuted = false,
  onSelectMedium,
  children,
}) => {
  const cfg = MEDIUM_VIDEO_FRAMES[medium] || MEDIUM_VIDEO_FRAMES.as;
  const frameTitle = mode === 'live' ? cfg.liveFrameTitle : cfg.recordedFrameTitle;

  return (
    <section
      key={`${mode}-video-frame-${cfg.code}-${chapterId}`}
      data-video-frame-medium={cfg.code}
      data-video-frame-mode={mode}
      aria-label={`${frameTitle} — ${chapterTitle}`}
      className={`overflow-hidden rounded-2xl border-2 shadow-sm transition-colors ${cfg.frameBorderClass} ${cfg.frameBgClass}`}
    >
      {/* Top Per-Medium Accent Strip */}
      <div className={`h-1.5 w-full bg-gradient-to-r ${cfg.accentStripClass}`} aria-hidden="true" />

      {/* Dedicated Per-Medium Video Frame Header */}
      <div className={`px-4 py-3 sm:px-5 ${mode === 'live' ? cfg.headerLiveClass : cfg.headerRecordedClass}`}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 ${cfg.mediumPillClass}`}>
                {mode === 'live' ? (
                  <Radio className="h-3 w-3 shrink-0" />
                ) : (
                  <Video className="h-3 w-3 shrink-0" />
                )}
                <span>{cfg.nativeName} Frame</span>
                <span className="opacity-80">({cfg.localeTag})</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-white/95">
                <Presentation className="h-3 w-3 shrink-0 text-amber-300" />
                <span>{cfg.explanationBadge}</span>
              </span>

              <span className="inline-flex items-center gap-1 rounded-md bg-slate-950/30 px-2 py-0.5 text-white/90">
                {isMuted ? (
                  <VolumeX className="h-3 w-3 shrink-0 text-amber-300" />
                ) : (
                  <Volume2 className={`h-3 w-3 shrink-0 ${isSpeaking ? 'animate-pulse text-emerald-300' : ''}`} />
                )}
                <span>{cfg.voiceTrackLabel}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="text-sm font-bold tracking-tight text-white sm:text-base">
                {frameTitle}
              </h3>
              <span className="truncate text-xs text-white/80">
                · {subjectName} — {chapterTitle}
              </span>
            </div>
          </div>

          {/* Dedicated 4-Medium Frame Tabs (Assamese, Hindi, Bangla, English — No Bodo) */}
          <div
            role="tablist"
            aria-label="Dedicated language medium video frames"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-white/20 bg-slate-950/30 p-1 backdrop-blur-xs"
          >
            <span className="hidden items-center gap-1 px-2 text-[11px] font-semibold text-white/75 sm:inline-flex">
              <Globe className="h-3 w-3" />
              <span>Frame:</span>
            </span>
            {SUPPORTED_VIDEO_MEDIA.map((code) => {
              const itemCfg = MEDIUM_VIDEO_FRAMES[code];
              const isActive = code === cfg.code;
              return (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    if (!isActive) {
                      onSelectMedium(code);
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    isActive ? cfg.activeTabClass : cfg.inactiveTabClass
                  }`}
                >
                  {itemCfg.nativeName}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Isolated Medium Video Slideshow Content */}
      <div className="p-3 sm:p-4">{children}</div>
    </section>
  );
};
