import React from 'react';
import { AlertCircle, ExternalLink, RefreshCw } from 'lucide-react';
import { getFirestoreQuotaConsoleUrl, isFirestoreQuotaError } from '../lib/firebase';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  compact?: boolean;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const message = error?.message || 'An unexpected application error occurred.';
    return {
      hasError: true,
      errorMessage: message,
      isQuotaError: isFirestoreQuotaError(error),
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, info);
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const wrapperClass = this.props.compact
      ? 'flex items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/50 p-6 text-slate-900 dark:border-rose-900/60 dark:bg-slate-950/60 dark:text-slate-100'
      : 'flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100';

    return (
      <div className={wrapperClass}>
        <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-6 shadow-lg dark:border-rose-900/70 dark:bg-slate-900">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {this.state.isQuotaError
                  ? 'Daily Firestore Quota Limit Reached'
                  : this.props.title || 'Something went wrong'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {this.state.isQuotaError
                  ? 'Your Firestore free-tier daily quota has been reached. Quota resets tomorrow, or you can inspect your Firebase Spark / Blaze plan usage.'
                  : this.props.subtitle ||
                    'The workspace encountered a recoverable error. Your locally cached lessons remain safe.'}
              </p>
              {this.state.isQuotaError && (
                <a
                  href={getFirestoreQuotaConsoleUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A8A] underline dark:text-blue-400"
                >
                  <span>Open Firestore Database Console</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                this.props.onReset?.();
                this.setState({ hasError: false, errorMessage: '', isQuotaError: false });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] dark:bg-blue-600"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Try Again</span>
            </button>
            {!this.props.compact && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Reload Page
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
