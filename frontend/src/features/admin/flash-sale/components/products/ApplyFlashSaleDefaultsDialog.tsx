"use client";

import { useEffect } from "react";
import type { ProductResponse } from "@/features/admin/product/types";
import type { FlashSaleItemDefaults } from "@/features/flash-sale/schemas/flash-sale-schema";

interface ApplyFlashSaleDefaultsDialogProps {
  defaults: FlashSaleItemDefaults;
  affectedCount: number;
  stockConflicts: ProductResponse[];
  validationErrors: string[];
  disabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ApplyFlashSaleDefaultsDialog({
  defaults,
  affectedCount,
  stockConflicts,
  validationErrors,
  disabled = false,
  onCancel,
  onConfirm,
}: ApplyFlashSaleDefaultsDialogProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="apply-flash-sale-defaults-title"
        aria-describedby="apply-flash-sale-defaults-description"
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-surface-border bg-surface-card p-5 shadow-2xl"
      >
        <h2 id="apply-flash-sale-defaults-title" className="text-base font-bold text-text-main">Áp dụng thiết lập chung?</h2>
        <p id="apply-flash-sale-defaults-description" className="mt-2 text-sm leading-6 text-text-sub">
          Thiết lập sẽ ghi đè giá trị riêng của <strong>{affectedCount} sản phẩm</strong> đã chọn.
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface-bg p-3 text-sm">
          <dt className="text-text-muted">Giảm giá</dt><dd className="text-right font-semibold text-text-main">{defaults.discount_percent}%</dd>
          <dt className="text-text-muted">Quota mỗi sản phẩm</dt><dd className="text-right font-semibold text-text-main">{defaults.flash_quantity}</dd>
          <dt className="text-text-muted">Giới hạn mỗi khách</dt><dd className="text-right font-semibold text-text-main">{defaults.limit_per_user}</dd>
          <dt className="text-text-muted">Thanh toán COD</dt><dd className="text-right font-semibold text-text-main">{defaults.allow_cod ? "Cho phép" : "Không cho phép"}</dd>
        </dl>

        {stockConflicts.length > 0 && (
          <div className="mt-3 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-700">
            <p className="font-semibold">Quota chung vượt tồn kho của:</p>
            <ul className="mt-1 max-h-28 list-inside list-disc overflow-y-auto">
              {stockConflicts.map((product) => <li key={product.product_id}>{product.product_name}: còn {product.quantity}</li>)}
            </ul>
          </div>
        )}
        {validationErrors.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-status-error" role="alert">
            {validationErrors.map((error) => <li key={error}>{error}</li>)}
          </ul>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" autoFocus onClick={onCancel} className="min-h-11 rounded-lg border border-surface-border px-4 py-2 text-sm font-medium text-text-main hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            Quay lại
          </button>
          <button
            type="button"
            disabled={disabled || stockConflicts.length > 0 || validationErrors.length > 0}
            onClick={onConfirm}
            className="min-h-11 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Xác nhận áp dụng
          </button>
        </div>
      </section>
    </div>
  );
}
