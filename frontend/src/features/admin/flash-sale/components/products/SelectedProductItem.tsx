"use client";

import React from "react";
import { X } from "lucide-react";
import { formatPrice } from "@/lib/formatPrice";
import type { ProductResponse } from "@/features/admin/product/types";

interface Props {
  product: ProductResponse;
  discount: number;
  quantity: number;
  limitPerUser: number;
  allowCod: boolean;
  errors?: string[];
  disabled?: boolean;
  onRemove: () => void;
  onDiscountChange: (value: number) => void;
  onQuantityChange: (value: number) => void;
  onLimitPerUserChange: (value: number) => void;
  onAllowCodChange: (value: boolean) => void;
}

export const SelectedProductItem: React.FC<Props> = ({
  product,
  discount,
  quantity,
  limitPerUser,
  allowCod,
  errors = [],
  disabled = false,
  onRemove,
  onDiscountChange,
  onQuantityChange,
  onLimitPerUserChange,
  onAllowCodChange,
}) => {
  const discountedPrice = Math.round(Number(product.price) * (100 - discount)) / 100;
  const rowErrorId = `flash-item-errors-${product.product_id}`;

  return (
    <li className="relative rounded-xl border border-surface-border bg-surface-bg p-3 shadow-xs">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
        <div className="min-w-0 pr-10 sm:pr-0">
          <p className="truncate text-sm font-medium text-text-main" title={product.product_name}>{product.product_name}</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-2 text-xs tabular-nums">
            <span className="font-semibold text-rose-600">{formatPrice(discountedPrice)}</span>
            <span className="text-text-muted line-through">{formatPrice(product.price)}</span>
            {product.sale_price != null && <span className="text-text-muted">Sale thường: {formatPrice(product.sale_price)}</span>}
            <span className="text-text-muted">Kho: {product.quantity}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
          <label className="text-xs font-medium text-text-sub">
            Giảm (%)
            <input
              type="number" min={1} max={99} step={1} required disabled={disabled}
              value={discount}
              aria-invalid={errors.some((error) => error.includes("Giảm giá"))}
              aria-describedby={errors.length ? rowErrorId : undefined}
              onChange={(event) => onDiscountChange(event.currentTarget.value === "" ? 0 : Number(event.currentTarget.value))}
              className="mt-1 block min-h-10 w-full rounded-lg border border-surface-border bg-surface-card px-2 text-sm tabular-nums text-text-main outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60 sm:w-20"
            />
          </label>
          <label className="text-xs font-medium text-text-sub">
            Số suất
            <input
              type="number" min={1} max={product.quantity} step={1} required disabled={disabled}
              value={quantity}
              aria-invalid={errors.some((error) => error.includes("Quota"))}
              aria-describedby={errors.length ? rowErrorId : undefined}
              onChange={(event) => onQuantityChange(event.currentTarget.value === "" ? 0 : Number(event.currentTarget.value))}
              className="mt-1 block min-h-10 w-full rounded-lg border border-surface-border bg-surface-card px-2 text-sm tabular-nums text-text-main outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60 sm:w-20"
            />
          </label>
          <label className="text-xs font-medium text-text-sub">
            Giới hạn/user
            <input
              type="number" min={1} step={1} required disabled={disabled}
              value={limitPerUser}
              aria-invalid={errors.some((error) => error.includes("Giới hạn"))}
              aria-describedby={errors.length ? rowErrorId : undefined}
              onChange={(event) => onLimitPerUserChange(event.currentTarget.value === "" ? 0 : Number(event.currentTarget.value))}
              className="mt-1 block min-h-10 w-full rounded-lg border border-surface-border bg-surface-card px-2 text-sm tabular-nums text-text-main outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60 sm:w-24"
            />
          </label>
          <label className="col-span-2 flex min-h-10 items-center gap-2 self-end rounded-lg border border-surface-border px-3 text-sm text-text-main sm:col-span-1 sm:px-2">
            <input
              type="checkbox" disabled={disabled} checked={allowCod}
              onChange={(event) => onAllowCodChange(event.currentTarget.checked)}
              className="h-4 w-4 rounded border-surface-border text-primary focus:ring-primary"
            />
            Cho phép COD
          </label>
        </div>
        <button type="button" disabled={disabled} onClick={onRemove} aria-label={`Gỡ ${product.product_name} khỏi danh sách chọn`} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-lg text-text-muted transition hover:bg-rose-500/10 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 sm:static">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {errors.length > 0 && (
        <ul id={rowErrorId} className="mt-2 space-y-1 text-xs text-status-error" aria-live="polite">
          {errors.map((error) => <li key={error}>{error}</li>)}
        </ul>
      )}
    </li>
  );
};
