"use client";

import React, { useMemo, useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { CartItemResponse } from "../types";
import { formatPrice } from "@/lib/formatPrice";
import { toast } from "@/common/stores/useToastStore";
import { createCartQuantitySchema } from "../schemas/cart-schema";

interface CartItemRowProps {
  item: CartItemResponse;
  isSelected: boolean;
  onToggleSelect: (id: number) => void;
  onUpdateQuantity: (id: number, quantity: number) => Promise<void> | void;
  onDelete: (id: number) => void;
}

export default function CartItemRow({
  item,
  isSelected,
  onToggleSelect,
  onUpdateQuantity,
  onDelete,
}: CartItemRowProps) {
  const [draftValue, setDraftValue] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const displayValue = draftValue ?? String(item.quantity);

  const quantitySchema = useMemo(
    () => createCartQuantitySchema(item.stock_quantity),
    [item.stock_quantity]
  );

  const price = Number(item.price);
  const unitPrice = Number(item.unit_price);
  const hasDiscount =
    Number.isFinite(price) &&
    Number.isFinite(unitPrice) &&
    price > unitPrice &&
    price > 0;
  const discountPercent =
    item.discount_percent && item.discount_percent > 0
      ? Math.round(item.discount_percent)
      : hasDiscount
        ? Math.round(((price - unitPrice) / price) * 100)
        : 0;

  const applyQuantity = async (targetQuantity: number) => {
    setDraftValue(null);
    if (isUpdating || targetQuantity === item.quantity) return;
    setIsUpdating(true);
    try {
      await onUpdateQuantity(item.cart_item_id, targetQuantity);
    } finally {
      setIsUpdating(false);
    }
  };

  const commitInputQuantity = async () => {
    if (draftValue === null) return;

    const trimmed = draftValue.trim();
    if (!trimmed) {
      setDraftValue(null);
      return;
    }

    const parsed = quantitySchema.safeParse(trimmed);
    if (!parsed.success) {
      const errorMessage = parsed.error.issues[0]?.message;
      const numericInput = Number(trimmed);

      // Nếu vượt tồn kho -> báo lỗi Zod và tự ép về mức tồn kho tối đa
      if (Number.isInteger(numericInput) && numericInput > item.stock_quantity) {
        if (errorMessage) toast.warning(errorMessage);
        await applyQuantity(Math.max(1, item.stock_quantity));
        return;
      }

      if (errorMessage) toast.warning(errorMessage);
      setDraftValue(null);
      return;
    }

    await applyQuantity(parsed.data);
  };

  return (
    <div className="flex items-start gap-3.5 py-5 first:pt-2 last:pb-2 sm:gap-4">
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onToggleSelect(item.cart_item_id)}
        aria-label={`Chọn ${item.product_name}`}
        className="mt-8 h-4 w-4 shrink-0 cursor-pointer rounded accent-primary"
      />

      {/* Ảnh sản phẩm */}
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-surface-border bg-surface-bg sm:h-22 sm:w-22">
        {item.product_image ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={item.product_image}
            alt={item.product_name}
            className="h-full w-full object-cover"
          />
        ) : (
          <ShoppingBag
            className="h-7 w-7 text-text-muted opacity-40"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Nội dung sản phẩm */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        {/* Hàng trên: Tên sản phẩm + Nút xóa */}
        <div className="flex items-start justify-between gap-3">
          <h3
            className="line-clamp-2 text-sm font-medium leading-snug text-text-main sm:text-base"
            title={item.product_name}
          >
            {item.product_name}
          </h3>

          <button
            type="button"
            onClick={() => onDelete(item.cart_item_id)}
            aria-label="Xóa sản phẩm"
            title="Xóa sản phẩm"
            className="-mr-1.5 -mt-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-status-error-bg hover:text-status-error"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        {/* Hàng dưới: Giá sale + Ô nhập số lượng trực tiếp */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-base font-bold text-price sm:text-lg">
              {formatPrice(item.unit_price)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-text-muted line-through sm:text-sm">
                {formatPrice(item.price)}
              </span>
            )}
            {discountPercent > 0 && (
              <span className="rounded bg-status-error-bg px-1.5 py-0.5 text-xs font-semibold text-price">
                -{discountPercent}%
              </span>
            )}
          </div>

          {/* Bộ tăng giảm + Input nhập trực tiếp */}
          <div className="inline-flex h-8 items-center rounded-lg border border-surface-border bg-surface-bg focus-within:border-primary">
            <button
              type="button"
              onClick={() => void applyQuantity(item.quantity - 1)}
              disabled={isUpdating || item.quantity <= 1}
              aria-label="Giảm số lượng"
              className="flex h-full w-8 cursor-pointer items-center justify-center text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              aria-label={`Số lượng ${item.product_name}`}
              value={displayValue}
              disabled={isUpdating}
              onFocus={(e) => {
                setDraftValue(String(item.quantity));
                e.currentTarget.select();
              }}
              onChange={(e) => {
                const digitsOnly = e.target.value.replace(/\D/g, "");
                setDraftValue(digitsOnly);
              }}
              onBlur={() => void commitInputQuantity()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  setDraftValue(null);
                  e.currentTarget.blur();
                }
              }}
              className="h-full w-11 border-x border-surface-border bg-transparent px-1 text-center text-xs font-semibold text-text-main outline-none disabled:opacity-50"
            />

            <button
              type="button"
              onClick={() => void applyQuantity(item.quantity + 1)}
              disabled={isUpdating || item.quantity >= item.stock_quantity}
              aria-label="Tăng số lượng"
              className="flex h-full w-8 cursor-pointer items-center justify-center text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {item.fallback_reason && (
          <p className="rounded-md bg-status-warning-bg px-2.5 py-1 text-xs text-status-warning">
            {item.fallback_reason} Giá khuyến mãi thường đang được áp dụng.
          </p>
        )}
      </div>
    </div>
  );
}