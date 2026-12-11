"use client";

import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, RefreshCw } from "lucide-react";
import type { FlashSaleSlotResponse } from "@/features/flash-sale/types";
import { FLASH_SALE_ADMIN_COPY } from "@/features/admin/flash-sale/constants/adminCopy";

interface FlashSaleSlotActionsMenuProps {
  slot: FlashSaleSlotResponse;
  warming: boolean;
  slotPending?: boolean;
  bulkPending?: boolean;
  onEdit: () => void;
  onWarmup: () => void;
  onActivateAll: () => void;
  onPauseAll: () => void;
  onDelete: () => void;
}

const actionClass =
  "w-full rounded-lg px-3 py-2 text-left text-sm font-normal text-text-main transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40";

export function FlashSaleSlotActionsMenu({
  slot,
  warming,
  slotPending = false,
  bulkPending = false,
  onEdit,
  onWarmup,
  onActivateAll,
  onPauseAll,
  onDelete,
}: FlashSaleSlotActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuId = `flash-sale-slot-actions-${slot.slot_id}`;

  useEffect(() => {
    if (!open) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const closeAndRun = (action: () => void) => {
    setOpen(false);
    action();
  };

  return (
    <div
      ref={menuRef}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <button
        type="button"
        disabled={slotPending}
        aria-label="Thao tác khác với khung giờ"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        title={slotPending ? FLASH_SALE_ADMIN_COPY.activity.updatingSlot : undefined}
        className="flex h-10 w-10 items-center justify-center rounded-lg border border-surface-border text-text-sub transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-50"
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full mt-1.5 z-50 w-fit max-w-[calc(100vw-2rem)] rounded-xl border border-surface-border bg-surface-card p-1.5 shadow-xl ring-1 ring-black/5"
        >
          <button
            type="button"
            role="menuitem"
            disabled={slot.is_active || slotPending}
            title={slotPending ? FLASH_SALE_ADMIN_COPY.activity.updatingSlot : undefined}
            onClick={() => closeAndRun(onEdit)}
            className={`${actionClass} w-full text-left whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            Chỉnh sửa khung giờ
          </button>

          <button
            type="button"
            role="menuitem"
            disabled={warming}
            onClick={() => closeAndRun(onWarmup)}
            className={`${actionClass} w-full flex items-center gap-2 text-left whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <RefreshCw className={`h-4 w-4 shrink-0 ${warming ? "animate-spin" : ""}`} />
            <span>Đồng bộ cache</span>
          </button>

          {slot.items.length > 0 && (
            <>
              <div className="my-1 border-t border-surface-border" />
              <button
                type="button"
                role="menuitem"
                disabled={bulkPending}
                onClick={() => closeAndRun(onActivateAll)}
                className={`${actionClass} w-full text-left whitespace-nowrap`}
              >
                {FLASH_SALE_ADMIN_COPY.bulkItems.enableMenu}
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={bulkPending}
                onClick={() => closeAndRun(onPauseAll)}
                className={`${actionClass} w-full text-left whitespace-nowrap`}
              >
                {FLASH_SALE_ADMIN_COPY.bulkItems.pauseMenu}
              </button>
            </>
          )}

          <div className="my-1 border-t border-surface-border" />

          <button
            type="button"
            role="menuitem"
            onClick={() => closeAndRun(onDelete)}
            className={`${actionClass} w-full text-left whitespace-nowrap text-status-error! hover:bg-status-error/10!`}
          >
            Xóa khung giờ
          </button>
        </div>
      )}
    </div>
  );
}
