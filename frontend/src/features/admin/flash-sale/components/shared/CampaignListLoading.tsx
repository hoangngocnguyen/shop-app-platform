export function CampaignListLoading({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách chiến dịch Flash Sale"
      aria-busy="true"
      className="divide-y divide-surface-border"
    >
      <span className="sr-only">Đang tải danh sách chiến dịch Flash Sale</span>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex animate-pulse items-center gap-4 px-4 py-4 sm:px-5"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-2/5 rounded bg-surface-hover" />
            <div className="h-3 w-1/3 rounded bg-surface-hover/80" />
            <div className="h-3 w-1/4 rounded bg-surface-hover/60" />
          </div>
          <div className="hidden w-24 space-y-2 sm:block">
            <div className="h-5 w-16 rounded-full bg-surface-hover" />
            <div className="h-3 w-20 rounded bg-surface-hover/70" />
          </div>
          <div className="hidden h-9 w-24 rounded-lg bg-surface-hover md:block" />
        </div>
      ))}
    </div>
  );
}
