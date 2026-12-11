import { errorDialog } from "@/common/stores/useErrorDialogStore";
import { toast } from "@/common/stores/useToastStore";
import { parseError } from "@/lib/axios/parseError";
import { formatPrice } from "@/lib/formatPrice";

interface FlashSaleConflict {
  product_id: number;
  product_name: string;
  campaign_id: number;
  campaign_name: string;
  slot_id: number;
  slot_title: string | null;
  start_at: string;
  end_at: string;
  flash_price: string | number;
}

function isConflict(value: unknown): value is FlashSaleConflict {
  if (!value || typeof value !== "object") return false;
  const conflict = value as Partial<FlashSaleConflict>;
  return typeof conflict.product_id === "number"
    && typeof conflict.product_name === "string"
    && typeof conflict.campaign_id === "number"
    && typeof conflict.campaign_name === "string"
    && typeof conflict.slot_id === "number"
    && typeof conflict.start_at === "string"
    && typeof conflict.end_at === "string"
    && (typeof conflict.flash_price === "number" || typeof conflict.flash_price === "string");
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function presentFlashSaleOperationError(error: unknown, fallback: string): void {
  const parsed = parseError(error, fallback);
  const details = parsed.details as { conflicts?: unknown } | null | undefined;
  const conflicts = Array.isArray(details?.conflicts)
    ? details.conflicts.filter(isConflict)
    : [];

  if (parsed.errorCode !== "FLASH_SALE_SCHEDULE_CONFLICT" || conflicts.length === 0) {
    toast.error(parsed.message || fallback);
    return;
  }

  const grouped = new Map<number, FlashSaleConflict[]>();
  for (const conflict of conflicts) {
    const entries = grouped.get(conflict.product_id) ?? [];
    entries.push(conflict);
    grouped.set(conflict.product_id, entries);
  }

  const productGroups = [...grouped.entries()];
  errorDialog.open({
    title: "Lịch Flash Sale bị trùng",
    message: `Có ${conflicts.length} khung giờ Flash Sale xung đột trên ${productGroups.length} sản phẩm. Mỗi sản phẩm chỉ có thể tham gia một Flash Sale tại cùng thời điểm.`,
    sections: productGroups.map(([productId, entries]) => ({
      heading: `${entries[0].product_name} · Mã SP ${productId}`,
      details: [],
    })),
    children: (
      <div className="space-y-4" aria-label="Thông tin chi tiết lịch Flash Sale bị trùng">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-text-main">Sản phẩm và lịch đang xung đột</h3>
          <span className="shrink-0 rounded-full bg-status-error-bg px-2.5 py-1 text-xs font-semibold text-status-error">
            {productGroups.length} sản phẩm
          </span>
        </div>

        {productGroups.map(([productId, entries]) => (
          <section key={productId} className="rounded-xl border border-surface-border bg-surface-bg p-4 sm:p-5">
            <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h4 className="font-semibold text-text-main">{entries[0].product_name}</h4>
              <span className="text-xs text-text-muted">Mã sản phẩm: {productId}</span>
            </header>

            <div className="mt-2.5 space-y-2.5">
  {entries.map((entry, index) => (
    <article
      key={`${entry.campaign_id}-${entry.slot_id}-${index}`}
      className="rounded-lg border border-surface-border bg-surface-card p-3 text-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-medium text-text-main">
            {entry.campaign_name}
            <span className="mx-1.5 text-text-muted">·</span>
            <span className="font-normal text-text-muted">
              {entry.slot_title || `Khung giờ #${entry.slot_id}`}
            </span>
          </p>
          <p className="mt-1 text-xs text-text-muted">
            {formatDateTime(entry.start_at)} – {formatDateTime(entry.end_at)}
          </p>
        </div>

        <span className="shrink-0 font-medium text-price">
          {formatPrice(entry.flash_price)}
        </span>
      </div>

      <div className="mt-2.5 flex justify-end border-t border-surface-border pt-2">
        <a
          href={`/admin/flash-sale/campaigns/${entry.campaign_id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Mở chiến dịch ↗
        </a>
      </div>
    </article>
  ))}
</div>
          </section>
        ))}
      </div>
    ),
    suggestions: [
      "Điều chỉnh thời gian khung giờ để các lịch của cùng sản phẩm không giao nhau.",
      "Tạm dừng slot hoặc ưu đãi sản phẩm đang chiếm lịch, hoặc gỡ sản phẩm khỏi một trong hai Flash Sale.",
      "Mở chiến dịch liên quan để xem và sửa lịch trước khi bật lại chiến dịch này.",
    ],
  });
}
