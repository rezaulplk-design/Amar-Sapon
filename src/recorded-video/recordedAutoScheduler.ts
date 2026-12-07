import { useEffect, useState } from 'react';
import type { SpeechLanguageCode, VoiceEnginePublicStatus } from '../types/edu';
import {
  ClassroomSlide,
} from '../shared-classroom/WhiteboardPresentation';
import { pregenerateClassroomLessonVoice } from '../shared-classroom/voiceNarration';

export const RECORDED_AUTO_SYNC_INTERVAL_MS = 60 * 60 * 1000;

export function formatSyncCountdown(nextRunAt?: string | null, nowMs = Date.now()): string {
  if (!nextRunAt) return '60:00';
  const diff = Math.max(0, Math.floor((new Date(nextRunAt).getTime() - nowMs) / 1000));
  const mins = Math.floor(diff / 60);
  const rem = diff % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export async function fetchRecordedVoiceStatus(): Promise<VoiceEnginePublicStatus | null> {
  try {
    const res = await fetch('/api/voice/status');
    if (!res.ok) return null;
    return (await res.json()) as VoiceEnginePublicStatus;
  } catch {
    return null;
  }
}

export function useRecordedAutoSyncStatus(): {
  voiceEngineStatus: VoiceEnginePublicStatus | null;
  clockNowMs: number;
  refreshVoiceStatus: () => Promise<void>;
} {
  const [voiceEngineStatus, setVoiceEngineStatus] = useState<VoiceEnginePublicStatus | null>(null);
  const [clockNowMs, setClockNowMs] = useState<number>(() => Date.now());

  const refreshVoiceStatus = async () => {
    const data = await fetchRecordedVoiceStatus();
    if (data) {
      setVoiceEngineStatus(data);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const syncOnce = async () => {
      const data = await fetchRecordedVoiceStatus();
      if (data && !cancelled) {
        setVoiceEngineStatus(data);
      }
    };
    void syncOnce();

    const pollTimer = window.setInterval(() => {
      void syncOnce();
    }, 60_000);

    const countdownTimer = window.setInterval(() => {
      setClockNowMs(Date.now());
    }, 1000);

    return () => {
      cancelled = true;
      window.clearInterval(pollTimer);
      window.clearInterval(countdownTimer);
    };
  }, []);

  return { voiceEngineStatus, clockNowMs, refreshVoiceStatus };
}

export async function runRecordedDeckPregeneration(
  slides: ClassroomSlide[],
  options: {
    language: SpeechLanguageCode;
    subject: string;
    teacherName: string;
    teacherAvatar: string;
    voiceGender: 'male' | 'female';
    signal?: AbortSignal;
    onProgress?: (done: number, total: number, currentLabel?: string) => void;
  }
): Promise<{ generated: number; cachedHits: number; failed: number }> {
  const segments = slides.map((s) => ({
    text: s.spokenNarration,
    label: s.slideTitle,
  }));

  return pregenerateClassroomLessonVoice(segments, {
    ...options,
    trackMode: 'recorded',
  });
}
