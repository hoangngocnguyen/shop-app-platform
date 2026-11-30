import React from "react";
import { Minus, Plus, Edit3, Trash2, ShoppingBag } from "lucide-react";
import { CartItemResponse } from "../types";
import { formatPrice } from "@/lib/formatPrice";

interface CartItemRowProps {
    item: CartItemResponse;
    isSelected: boolean;
    onToggleSelect: (id: number) => void;
    onUpdateQuantity: (id: number, quantity: number) => Promise<void> | void;
    onOpenEditModal: (item: CartItemResponse) => void;
    onDelete: (id: number) => void;
}

export default function CartItemRow({
    item,
    isSelected,
    onToggleSelect,
    onUpdateQuantity,
    onOpenEditModal,
    onDelete,
}: CartItemRowProps) {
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

    return (
        <div className="flex items-center justify-between gap-4 py-5 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-1 items-center gap-4">
                <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(item.cart_item_id)}
                    className="h-4 w-4 shrink-0 cursor-pointer rounded accent-primary"
                />

                {/* Ảnh sản phẩm */}
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-surface-border bg-surface-bg">
                    {item.product_image ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                            src={item.product_image}
                            alt={item.product_name}
                            className="h-full w-full object-cover"
                        />
                    ) : (
                        <ShoppingBag className="h-8 w-8 text-text-muted opacity-40" />
                    )}
                </div>

                {/* Thông tin sản phẩm */}
                <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Tên sản phẩm:*/}
                    <h3
                        className="line-clamp-2 text-xs leading-5 text-text-main sm:text-base"
                        title={item.product_name}
                    >
                        {item.product_name}
                    </h3>

                    {/* Giá bán:*/}
                    <div className="flex flex-wrap items-baseline gap-1.5">
                        <span className="text-sm font-black leading-tight text-price sm:text-base">
                            {formatPrice(item.unit_price)}
                        </span>
                        {hasDiscount && (
                            <span className="text-xs text-text-muted line-through sm:text-sm">
                                {formatPrice(item.price)}
                            </span>
                        )}
                        {discountPercent > 0 && (
                            <span className="text-xs font-medium text-price sm:text-sm">
                                -{discountPercent}%
                            </span>
                        )}
                    </div>

                    {/* Cụm chỉnh số lượng */}
                    <div className="flex items-center gap-2 pt-0.5">
                        <div className="inline-flex items-center overflow-hidden rounded-xl border border-surface-border bg-surface-bg p-0.5">
                            <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.cart_item_id, item.quantity - 1)}
                                disabled={item.quantity <= 1}
                                className="cursor-pointer rounded-lg p-1.5 text-text-sub transition-colors hover:bg-surface-hover disabled:opacity-30"
                            >
                                <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="px-3 text-xs font-semibold text-text-main">
                                {item.quantity}
                            </span>
                            <button
                                type="button"
                                onClick={() => onUpdateQuantity(item.cart_item_id, item.quantity + 1)}
                                disabled={item.quantity >= item.stock_quantity}
                                className="cursor-pointer rounded-lg p-1.5 text-text-sub transition-colors hover:bg-surface-hover disabled:opacity-30"
                            >
                                <Plus className="h-3.5 w-3.5" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => onOpenEditModal(item)}
                            className="cursor-pointer rounded-lg p-1.5 text-text-muted transition-colors hover:bg-primary-light hover:text-primary"
                            title="Chỉnh sửa số lượng"
                        >
                            <Edit3 className="h-4 w-4" />
                        </button>
                    </div>

                    {/* Thành tiền */}
                    <p className="text-xs text-text-sub sm:text-sm">
                        Thành tiền:{" "}
                        <span className="font-bold text-price">
                            {formatPrice(item.subtotal)}
                        </span>
                    </p>

                    {item.fallback_reason && (
                        <p className="rounded-md bg-status-warning-bg px-2 py-1 text-xs text-status-warning">
                            {item.fallback_reason} Giá khuyến mãi thường đang được áp dụng.
                        </p>
                    )}
                </div>
            </div>

            <button
                type="button"
                onClick={() => onDelete(item.cart_item_id)}
                className="shrink-0 cursor-pointer rounded-xl p-2 text-text-muted transition-colors hover:bg-status-error-bg hover:text-status-error"
                title="Xóa sản phẩm"
            >
                <Trash2 className="h-5 w-5" />
            </button>
        </div>
    );
}