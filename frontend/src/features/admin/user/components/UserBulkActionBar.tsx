"use client";

import React from "react";
import { CheckCircle2, Trash2 } from "lucide-react";

export interface UserBulkActionBarProps {
  selectedCount: number;
  isSubmitting?: boolean;
  onClearSelection: () => void;
  onDeleteSelected: () => void;
}

export function UserBulkActionBar({
  selectedCount,
  isSubmitting = false,
  onClearSelection,
  onDeleteSelected,
}: UserBulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div
      role="region"
      aria-live="polite"
      aria-label="Thao tác hàng loạt người dùng"
      className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary-light px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <span className="flex items-center gap-2 font-semibold text-primary">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
        <span>
          Đã chọn <b className="underline decoration-2">{selectedCount}</b> tài khoản
        </span>
      </span>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
        <button
          type="button"
          onClick={onClearSelection}
          disabled={isSubmitting}
          className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-primary/20 bg-surface-card px-3.5 text-xs font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:text-sm"
        >
          Bỏ chọn
        </button>

        <button
          type="button"
          onClick={onDeleteSelected}
          disabled={isSubmitting}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-status-error px-3.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-4 sm:text-sm"
        >
          <Trash2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{isSubmitting ? "Đang xử lý..." : "Xóa đã chọn"}</span>
        </button>
      </div>
    </div>
  );
}

export default UserBulkActionBar;