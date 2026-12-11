"use client";

import React, { useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import type {
  FlashSaleItemResponse,
  FlashSaleItemUpdatePayload,
} from "@/features/flash-sale/types";
import { FLASH_SALE_ADMIN_COPY } from "@/features/admin/flash-sale/constants/adminCopy";

interface Props {
  item: FlashSaleItemResponse | null;
  onClose: () => void;
  onSave: (payload: FlashSaleItemUpdatePayload) => Promise<void>;
}

export function EditFlashSaleItemModal({ item, onClose, onSave }: Props) {
  if (!item) return null;

  return (
    <EditFlashSaleItemForm
      key={item.flash_sale_item_id}
      item={item}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function EditFlashSaleItemForm({
  item,
  onClose,
  onSave,
}: {
  item: FlashSaleItemResponse;
  onClose: () => void;
  onSave: (payload: FlashSaleItemUpdatePayload) => Promise<void>;
}) {
  const [discount, setDiscount] = useState(item.discount_percent ?? 1);
  const [quantity, setQuantity] = useState(item.flash_quantity ?? 1);
  const [limit, setLimit] = useState(item.limit_per_user ?? 1);
  const [allowCod, setAllowCod] = useState(item.allow_cod ?? false);
  const [active, setActive] = useState(item.is_active ?? true);
  const [saving, setSaving] = useState(false);

  const originalPrice = Number(item.original_price) || 0;
  const flashPrice = Math.round((originalPrice * (100 - discount)) / 100);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave({
        discount_percent: discount,
        flash_quantity: quantity,
        limit_per_user: limit,
        allow_cod: allowCod,
        is_active: active,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-surface-border bg-surface-card p-5 shadow-xl"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-surface-border pb-3.5">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-text-main">
              Chỉnh sửa ưu đãi
            </h2>
            <p className="mt-0.5 line-clamp-2 text-xs text-text-sub">
              {item.product_name}
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng"
            disabled={saving}
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded-xl p-1.5 text-text-muted transition hover:bg-surface-hover hover:text-text-main disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        {/* Tóm tắt giá */}
        <div className="space-y-1 rounded-xl border border-surface-border/70 bg-surface-bg px-3.5 py-2.5 text-xs">
          <div className="flex items-center justify-between text-text-sub">
            <span>Giá niêm yết:</span>
            <span className="font-medium text-text-main">
              {originalPrice.toLocaleString("vi-VN")} ₫
            </span>
          </div>

          <div className="flex items-center justify-between text-text-sub">
            <span>Giá sale thường:</span>
            <span className="font-medium text-text-main">
              {item.sale_price == null
                ? "Không có"
                : `${Number(item.sale_price).toLocaleString("vi-VN")} ₫`}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-surface-border/60 pt-1.5">
            <span className="font-medium text-text-sub">
              Giá Flash Sale dự kiến:
            </span>
            <span className="text-sm font-bold text-price">
              {flashPrice.toLocaleString("vi-VN")} ₫
            </span>
          </div>
        </div>

        {/* Giảm giá (%) */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-text-main">
            Giảm giá (%) <span className="text-status-error">*</span>
          </label>
          <input
            type="number"
            min={1}
            max={99}
            required
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-surface-border bg-surface-bg px-3 text-sm text-text-main outline-none transition-colors focus:border-primary"
          />
        </div>

        {/* Quota & Giới hạn/user */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-main">
              Số lượng bán (Quota) <span className="text-status-error">*</span>
            </label>
            <input
              type="number"
              min={item.flash_sold}
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-surface-border bg-surface-bg px-3 text-sm text-text-main outline-none transition-colors focus:border-primary"
            />
            {item.flash_sold > 0 && (
              <p className="mt-1 text-[11px] text-text-muted">
                Tối thiểu {item.flash_sold} (đã bán)
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-main">
              Giới hạn / khách <span className="text-status-error">*</span>
            </label>
            <input
              type="number"
              min={1}
              required
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-surface-border bg-surface-bg px-3 text-sm text-text-main outline-none transition-colors focus:border-primary"
            />
          </div>
        </div>

        {/* Tùy chọn */}
        <div className="space-y-2.5 pt-1">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-text-main">
            <input
              type="checkbox"
              checked={allowCod}
              onChange={(e) => setAllowCod(e.target.checked)}
              className="size-4 cursor-pointer rounded accent-primary"
            />
            <span>Cho phép thanh toán khi nhận hàng (COD)</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-text-main">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="size-4 cursor-pointer rounded accent-primary"
            />
            <span>{FLASH_SALE_ADMIN_COPY.form.itemEnable}</span>
          </label>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-end gap-2 border-t border-surface-border pt-3.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 cursor-pointer rounded-xl border border-surface-border bg-surface-bg px-4 text-sm font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:opacity-50"
          >
            Hủy
          </button>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            <span>{saving ? "Đang lưu..." : "Lưu thay đổi"}</span>
          </button>
        </footer>
      </form>
    </div>
  );
}