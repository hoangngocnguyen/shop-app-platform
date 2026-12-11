"use client";

export function CampaignWorkspaceSkeleton() {
  return (
    <section aria-busy="true" className="space-y-4">
      <span className="sr-only" role="status">
        Đang tải chiến dịch Flash Sale
      </span>
      <div className="animate-pulse space-y-3 rounded-xl border border-surface-border bg-surface-card p-5">
        <div className="h-5 w-2/5 rounded bg-surface-hover" />
        <div className="h-4 w-3/5 rounded bg-surface-hover/70" />
        <div className="h-3 w-1/3 rounded bg-surface-hover/60" />
      </div>
      <div className="h-16 animate-pulse rounded-xl border border-surface-border bg-surface-card" />
      <div className="overflow-hidden rounded-xl border border-surface-border bg-surface-card">
        <div className="h-10 animate-pulse border-b border-surface-border bg-surface-hover/50" />
        <div className="space-y-px">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="h-16 animate-pulse bg-surface-hover/30"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
