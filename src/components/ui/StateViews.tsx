import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function WorkspaceSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading workspace">
      <div className="space-y-2">
        <div className="h-7 w-64 bg-[#151016] rounded-md" />
        <div className="h-4 w-96 max-w-full bg-[#151016] rounded-md" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="glass-panel rounded-xl p-5 space-y-3"
          >
            <div className="h-3.5 w-24 bg-white/[0.06] rounded" />
            <div className="h-8 w-16 bg-white/[0.06] rounded" />
            <div className="h-3 w-32 bg-[#151016] rounded" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-panel rounded-xl h-72 p-6" />
        <div className="glass-panel rounded-xl h-72 p-6" />
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="glass-panel rounded-xl px-6 py-12 text-center flex flex-col items-center justify-center">
      {icon && (
        <div className="h-11 w-11 rounded-lg bg-[#EC4899]/10 border border-[#EC4899]/25 text-[#F472B6] flex items-center justify-center mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#FAF7FA]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#A8A0AA] max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#EC4899] hover:bg-[#DB2777] pink-glow-btn rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({
  title = 'Unable to load workspace data',
  message,
  onRetry,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-rose-200">{title}</h3>
          <p className="mt-1 text-sm text-rose-300/90">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#FAF7FA] bg-[#151016] border border-white/10 hover:border-rose-400/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}
