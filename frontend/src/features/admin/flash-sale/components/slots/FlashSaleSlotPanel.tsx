import { Clock3, Plus } from "lucide-react";
import { Switch } from "@/components/ui";
import type {
  FlashSaleItemResponse,
  FlashSaleSlotResponse,
} from "@/features/flash-sale/types";
import { formatFlashSaleDateTime } from "@/features/flash-sale/utils/flashSaleFormat";
import {
  FlashSaleActivityStatus,
  FlashSalePeriodLabel,
  FlashSaleSlotStatus,
} from "@/features/flash-sale/enums";
import { FlashSaleItemsTable } from "../products/FlashSaleItemsTable";
import { FlashSaleSlotActionsMenu } from "./FlashSaleSlotActionsMenu";
import { getFlashSaleToggleLabel } from "@/features/admin/flash-sale/constants/adminCopy";

interface FlashSaleSlotPanelProps {
  slot: FlashSaleSlotResponse;
  warming: boolean;
  slotPending?: boolean;
  bulkPending?: boolean;
  pendingItemIds?: ReadonlySet<number>;
  onToggleSlot: () => void;
  onAddItem: () => void;
  onEditSlot: () => void;
  onWarmup: () => void;
  onActivateAll: () => void;
  onPauseAll: () => void;
  onDeleteSlot: () => void;
  onToggleItem: (itemId: number, isActive: boolean) => void;
  onEditItem: (item: FlashSaleItemResponse) => void;
  onDeleteItem: (itemId: number) => void;
}

export function FlashSaleSlotPanel({
  slot,
  warming,
  slotPending = false,
  bulkPending = false,
  pendingItemIds = new Set<number>(),
  onToggleSlot,
  onAddItem,
  onEditSlot,
  onWarmup,
  onActivateAll,
  onPauseAll,
  onDeleteSlot,
  onToggleItem,
  onEditItem,
  onDeleteItem,
}: FlashSaleSlotPanelProps) {
  const timeLabel =
    slot.status === FlashSaleSlotStatus.ACTIVE
      ? FlashSalePeriodLabel.ONGOING
      : slot.status === FlashSaleSlotStatus.UPCOMING
        ? FlashSalePeriodLabel.UPCOMING
        : FlashSalePeriodLabel.ENDED;

  return (
    <article className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
      <header className="flex flex-col gap-3.5 border-b border-surface-border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <div className="min-w-0">
          <span className="block text-xs text-text-muted">Tên khung giờ</span>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-medium text-text-main">
              {slot.title }
            </h3>

            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${slot.is_active
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                  : "bg-slate-100 text-slate-600 ring-slate-500/20"
                }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${slot.is_active ? "bg-emerald-600" : "bg-slate-400"
                  }`}
              />
              {slot.is_active
                ? FlashSaleActivityStatus.ACTIVE
                : FlashSaleActivityStatus.PAUSED}
            </span>

            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${slot.status === FlashSaleSlotStatus.ACTIVE
                  ? "bg-sky-50 text-sky-700 ring-sky-600/20"
                  : slot.status === FlashSaleSlotStatus.UPCOMING
                    ? "bg-amber-50 text-amber-700 ring-amber-600/20"
                    : "bg-slate-100 text-slate-600 ring-slate-500/20"
                }`}
            >
              {timeLabel}
            </span>
          </div>

          <p className="mt-1.5 text-xs tabular-nums text-text-sub">
            {formatFlashSaleDateTime(slot.start_at)} –{" "}
            {formatFlashSaleDateTime(slot.end_at)}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 self-end sm:self-center">
          <div className="inline-flex items-center gap-2 px-2.5 py-1.5">
            {slotPending && (
              <span role="status" className="text-xs text-text-muted">
                Đang lưu
              </span>
            )}
            <Switch
              checked={slot.is_active}
              disabled={slotPending}
              onCheckedChange={onToggleSlot}
              label={getFlashSaleToggleLabel(
                slot.is_active,
                "slot",
                slot.title || String(slot.slot_id),
              )}
            />
            <span
              className={`text-xs font-medium ${slot.is_active ? "text-emerald-700" : "text-text-sub"
                }`}
            >
              {slot.is_active
                ? FlashSaleActivityStatus.ACTIVE
                : FlashSaleActivityStatus.PAUSED}
            </span>
          </div>

          <button
            type="button"
            onClick={onAddItem}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-contrast transition-colors hover:bg-primary-hover"
          >
            <Plus className="h-4 w-4" />
            Thêm sản phẩm
          </button>

          <FlashSaleSlotActionsMenu
            slot={slot}
            warming={warming}
            slotPending={slotPending}
            bulkPending={bulkPending}
            onEdit={onEditSlot}
            onWarmup={onWarmup}
            onActivateAll={onActivateAll}
            onPauseAll={onPauseAll}
            onDelete={onDeleteSlot}
          />
        </div>
      </header>

      {slot.items.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-sm text-text-muted">Khung giờ chưa có sản phẩm.</p>
          <button
            type="button"
            onClick={onAddItem}
            className="mt-2 text-sm font-medium text-primary hover:underline"
          >
            Thêm sản phẩm đầu tiên
          </button>
        </div>
      ) : (
        <FlashSaleItemsTable
          items={slot.items}
          pendingItemIds={pendingItemIds}
          onToggle={onToggleItem}
          onEdit={onEditItem}
          onDelete={onDeleteItem}
        />
      )}
    </article>
  );
}
