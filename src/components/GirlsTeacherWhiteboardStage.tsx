import React, { useEffect, useState } from 'react';
import { Radio, Video } from 'lucide-react';
import { AITeachingLesson, LanguageCode } from '../types/edu';
import { RecordedVideoSection } from '../recorded-video/RecordedVideoSection';
import { LiveVideoSection } from '../live-video/LiveVideoSection';
import {
  stopClassroomVoice,
  stopClassroomVoiceForMedium,
  stopClassroomVoiceForMode,
} from '../shared-classroom/voiceNarration';
import {
  ClassroomCacheMeta,
  ClassroomChapterMeta,
  ClassroomSlide,
  ClassroomTopicItem,
  SlideSectionFilter,
  STAGE_COPY,
  VideoClassMode,
  VideoPresentationJumpRequest,
} from '../shared-classroom/WhiteboardPresentation';
import { ErrorBoundary } from './ErrorBoundary';

export type { VideoClassMode, SlideSectionFilter, ClassroomSlide, VideoPresentationJumpRequest };

export interface GirlsTeacherWhiteboardStageProps {
  lesson: AITeachingLesson;
  chapterMeta?: ClassroomChapterMeta;
  topicChecklist?: ClassroomTopicItem[];
  completedTopicIds?: string[];
  onToggleTopic?: (topicId: string) => void;
  cacheMeta?: ClassroomCacheMeta;
  jumpRequest?: VideoPresentationJumpRequest | null;
  language: LanguageCode;
  onLanguageChange?: (lang: LanguageCode) => void;
  initialMode?: VideoClassMode;
  onModeChange?: (mode: VideoClassMode) => void;
  onAskLiveDoubt?: (
    question: string,
    slideContext: string,
    audioDataUrl?: string,
    imageDataUrl?: string
  ) => Promise<{ reply: string; transcribedVoice?: string } | null>;
}

/**
 * Orchestrator preserving backwards compatibility for GovtJobsHub while delegating cleanly
 * to completely isolated RecordedVideoSection and LiveVideoSection inside separate ErrorBoundaries.
 */
export const GirlsTeacherWhiteboardStage: React.FC<GirlsTeacherWhiteboardStageProps> = ({
  lesson,
  chapterMeta,
  topicChecklist,
  completedTopicIds = [],
  onToggleTopic,
  cacheMeta,
  jumpRequest,
  language,
  onLanguageChange,
  initialMode = 'recorded',
  onModeChange,
  onAskLiveDoubt,
}) => {
  const [mode, setMode] = useState<VideoClassMode>(initialMode);
  const labels = STAGE_COPY[language] || STAGE_COPY.en;

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    return () => {
      stopClassroomVoiceForMode('recorded');
      stopClassroomVoiceForMode('live');
      stopClassroomVoice();
    };
  }, []);

  const handleSelectMode = (nextMode: VideoClassMode) => {
    if (nextMode === mode) return;
    stopClassroomVoiceForMode(mode);
    stopClassroomVoice();
    setMode(nextMode);
    onModeChange?.(nextMode);
  };

  const handleMediumChange = (nextLang: LanguageCode) => {
    stopClassroomVoiceForMedium(language);
    stopClassroomVoiceForMode(mode);
    stopClassroomVoice();
    onLanguageChange?.(nextLang);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => handleSelectMode('recorded')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'recorded'
                ? 'bg-[#1E3A8A] text-white shadow-xs dark:bg-blue-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>{labels.recordedMode}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectMode('live')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === 'live'
                ? 'bg-[#0D9488] text-white shadow-xs dark:bg-teal-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>{labels.liveMode}</span>
          </button>
        </div>
      </div>

      {mode === 'recorded' ? (
        <ErrorBoundary
          key={`stage-err-recorded-${lesson.chapterId}-${language}`}
          compact
          title="Recorded Video Class encountered an issue"
          onReset={() => stopClassroomVoiceForMode('recorded')}
        >
          <RecordedVideoSection
            key={`recorded-${lesson.chapterId}-${language}`}
            lesson={lesson}
            chapterMeta={chapterMeta}
            topicChecklist={topicChecklist}
            completedTopicIds={completedTopicIds}
            onToggleTopic={onToggleTopic}
            cacheMeta={cacheMeta}
            jumpRequest={jumpRequest}
            language={language}
            onLanguageChange={handleMediumChange}
            onSwitchToLive={() => handleSelectMode('live')}
            showModeHeaderBadge={false}
          />
        </ErrorBoundary>
      ) : (
        <ErrorBoundary
          key={`stage-err-live-${lesson.chapterId}-${language}`}
          compact
          title="Live Class encountered an issue"
          onReset={() => stopClassroomVoiceForMode('live')}
        >
          <LiveVideoSection
            key={`live-${lesson.chapterId}-${language}`}
            lesson={lesson}
            chapterMeta={chapterMeta}
            topicChecklist={topicChecklist}
            completedTopicIds={completedTopicIds}
            onToggleTopic={onToggleTopic}
            cacheMeta={cacheMeta}
            jumpRequest={jumpRequest}
            language={language}
            onLanguageChange={handleMediumChange}
            onSwitchToRecorded={() => handleSelectMode('recorded')}
            showModeHeaderBadge={false}
            onAskLiveDoubt={onAskLiveDoubt}
          />
        </ErrorBoundary>
      )}
    </div>
  );
};
