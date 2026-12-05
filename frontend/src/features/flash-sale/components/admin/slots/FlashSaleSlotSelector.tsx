import type { FlashSaleSlotResponse } from "@/features/flash-sale/types";
import { formatFlashSaleDateTime } from "@/features/flash-sale/utils/flashSaleFormat";
import {
  FlashSaleActivityStatus,
  FlashSalePeriodLabel,
  FlashSaleSlotStatus,
} from "@/features/flash-sale/enums";

interface FlashSaleSlotSelectorProps {
  slots: FlashSaleSlotResponse[];
  selectedSlotId: number | null;
  onSelect: (slotId: number) => void;
}

export function FlashSaleSlotSelector({
  slots,
  selectedSlotId,
  onSelect,
}: FlashSaleSlotSelectorProps) {
  return (
    <nav
      aria-label="Chọn khung giờ Flash Sale"
      className="sticky top-16 z-10 -mx-1 flex gap-2.5 overflow-x-auto border-y border-surface-border bg-surface-bg/95 px-1 py-2.5 backdrop-blur-sm"
    >
      {slots.map((slot) => {
        const selected = slot.slot_id === selectedSlotId;
        const timeMeta =
          slot.status === FlashSaleSlotStatus.ACTIVE
            ? { label: FlashSalePeriodLabel.ONGOING, color: "text-emerald-600" }
            : slot.status === FlashSaleSlotStatus.UPCOMING
              ? { label: FlashSalePeriodLabel.UPCOMING, color: "text-amber-600" }
              : { label: FlashSalePeriodLabel.ENDED, color: "text-text-muted" };

        return (
          <button
            key={slot.slot_id}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(slot.slot_id)}
            className={`min-w-[230px] shrink-0 rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              selected
                ? "border-primary bg-primary/[0.06] shadow-sm ring-1 ring-primary/20"
                : "border-surface-border bg-surface-card hover:border-text-muted/40 hover:bg-surface-hover/50"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`truncate text-sm font-medium ${
                  selected ? "text-primary" : "text-text-main"
                }`}
              >
                {slot.title || `Khung giờ #${slot.slot_id}`}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                  slot.is_active
                    ? "bg-emerald-500/10 text-emerald-700"
                    : "bg-surface-hover text-text-muted"
                }`}
              >
                {slot.is_active
                  ? FlashSaleActivityStatus.ACTIVE
                  : FlashSaleActivityStatus.PAUSED}
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-1.5 text-xs">
              <span className={`font-medium ${timeMeta.color}`}>
                {timeMeta.label}
              </span>
            </div>

            <span className="mt-1 block text-xs text-text-sub">
              {formatFlashSaleDateTime(slot.start_at)} –{" "}
              {formatFlashSaleDateTime(slot.end_at)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
