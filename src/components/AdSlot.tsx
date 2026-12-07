import React from 'react';
import { SubscriptionTier } from '../types/edu';

interface AdSlotProps {
  variant: 'leaderboard' | 'rectangle';
  subscriptionTier: SubscriptionTier;
  onUpgradeClick: () => void;
}

export const AdSlot: React.FC<AdSlotProps> = ({ variant, subscriptionTier, onUpgradeClick }) => {
  if (subscriptionTier !== 'free') {
    return null;
  }

  if (variant === 'leaderboard') {
    return (
      <aside
        aria-label="Advertisement"
        className="no-print mx-auto my-6 max-w-5xl rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="flex items-center gap-4">
            <span className="text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
              Advertisement
            </span>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              AdSense Responsive Header Slot (728×90 / 320×50) — Non-intrusive educational partner placement
            </p>
          </div>
          <button
            type="button"
            onClick={onUpgradeClick}
            className="whitespace-nowrap shrink-0 text-xs font-medium text-indigo-800 underline underline-offset-4 hover:text-indigo-600 dark:text-indigo-300 dark:hover:text-indigo-200"
          >
            Go Ad-Free with Pro
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Advertisement"
      className="no-print rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-slate-400 dark:text-slate-500">
          Advertisement
        </span>
        <button
          type="button"
          onClick={onUpgradeClick}
          className="whitespace-nowrap shrink-0 text-xs font-medium text-indigo-800 hover:underline dark:text-indigo-300"
        >
          Remove Ads
        </button>
      </div>
      <div className="flex min-h-[120px] flex-col items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center dark:border-slate-800 dark:bg-slate-950/60">
        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
          Google AdSense Content-End Display Unit (336×280 Responsive)
        </p>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          Placed cleanly below study content with generous separation so reading and exam practice remain unobstructed.
        </p>
      </div>
    </aside>
  );
};
