import { CampaignListLoading } from "@/features/admin/flash-sale/components/shared/CampaignListLoading";

export default function FlashSaleLoading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto max-w-7xl space-y-5 pb-10"
    >
      <span className="sr-only" role="status">
        Đang tải Flash Sale
      </span>

      <header className="flex items-center justify-between rounded-xl border border-surface-border bg-surface-card px-5 py-4 sm:px-6 sm:py-5">
        <div className="w-full space-y-2.5">
          <div className="h-5 w-52 animate-pulse rounded bg-surface-hover" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-surface-hover/70" />
        </div>
        <div className="hidden h-10 w-36 animate-pulse rounded-lg bg-surface-hover sm:block" />
      </header>

      <section
        aria-hidden="true"
        className="flex flex-col gap-3 rounded-xl border border-surface-border bg-surface-card p-4 sm:flex-row"
      >
        <div className="h-10 flex-1 animate-pulse rounded-lg bg-surface-hover" />
        <div className="h-10 w-full animate-pulse rounded-lg bg-surface-hover sm:w-48" />
        <div className="h-10 w-full animate-pulse rounded-lg bg-surface-hover sm:w-48" />
      </section>

      <section className="overflow-hidden rounded-xl border border-surface-border bg-surface-card">
        <div className="border-b border-surface-border px-4 py-3.5 sm:px-5">
          <div className="h-4 w-36 animate-pulse rounded bg-surface-hover" />
        </div>
        <CampaignListLoading rows={5} />
      </section>
    </main>
  );
}
