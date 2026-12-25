'use client';

interface OrderErrorBannerProps {
  error: string | null;
  loading: boolean;
  onRetry: () => void;
}

export function OrderErrorBanner({ error, loading, onRetry }: OrderErrorBannerProps) {
  if (!error) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-error/20 bg-status-error-bg px-3 py-2.5 text-xs text-red-700"
    >
      {error}
      <button
        type="button"
        onClick={onRetry}
        disabled={loading}
        className="font-semibold underline underline-offset-2 disabled:opacity-50"
      >
        Thử lại
      </button>
    </div>
  );
}

export function OrderListSkeleton({ label }: { label: string }) {
  return (
    <div aria-label={label} className="grid gap-3">
      {[0, 1].map((item) => (
        <div key={item} className="animate-pulse rounded-xl border border-surface-border p-4">
          <div className="h-4 w-36 rounded bg-surface-active" />
          <div className="mt-3 h-3 w-2/3 rounded bg-surface-hover" />
          <div className="mt-2 h-3 w-1/2 rounded bg-surface-hover" />
        </div>
      ))}
    </div>
  );
}
