"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Star, ShoppingCart, Zap, Plus, Minus, Check, ShieldAlert } from "lucide-react";
import { ProductDetailResponse } from "../types";
import { formatPrice } from "@/lib/formatPrice";
import { useAuthStore } from "@/features/auth/stores/useAuthStore";
import {
    buildLoginUrl,
    clearPendingCartAction,
    savePendingCartAction,
} from "@/features/auth/utils/redirect";
import { useCartStore } from "@/features/cart/stores";
import { toast } from "@/common/stores/useToastStore";
import { ROUTES } from "@/constants/routes";
import { CountdownTimer, FlashSaleProgressBar } from "@/features/flash-sale/components";
import formatSold from "@/common/utils/formatSold";

interface ProductInfoProps {
    product: ProductDetailResponse;
}

export default function ProductInfo({ product }: ProductInfoProps) {
    const router = useRouter();
    const { isAuthenticated } = useAuthStore();
    const { addToCart } = useCartStore();

    const [quantity, setQuantity] = useState(1);
    const [isAdding, setIsAdding] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const isOutOfStock = !product.in_stock;

    const handleQuantityChange = (delta: number) => {
        setQuantity((prev) => {
            const next = prev + delta;
            if (next < 1) return 1;
            if (next > 99) return 99;
            return next;
        });
    };

    const redirectToLogin = (nextPath: string, message: string) => {
        toast.warning(message);
        router.push(buildLoginUrl(nextPath));
    };

    const ensureStockAvailable = () => {
        if (isOutOfStock) {
            toast.error("Sản phẩm hiện tại đã hết hàng!");
            return false;
        }

        return true;
    };

    const handleAddToCart = async () => {
        if (!isAuthenticated()) {
            savePendingCartAction({
                productId: product.product_id,
                quantity,
                productName: product.product_name,
            });
            redirectToLogin(ROUTES.CART, "Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng!");
            return;
        }
        if (!ensureStockAvailable()) return;

        try {
            setIsAdding(true);
            const updatedCart = await addToCart({
                product_id: product.product_id,
                quantity: quantity,
            });

            if (!updatedCart) {
                const errorMessage = useCartStore.getState().error;
                toast.error(errorMessage || "Không thể thêm vào giỏ hàng, vui lòng thử lại!");
                return;
            }

            setIsSuccess(true);
            setTimeout(() => setIsSuccess(false), 2000);
            toast.success(`Đã thêm ${quantity} sản phẩm vào giỏ hàng thành công!`);
        } catch {
            toast.error("Không thể thêm vào giỏ hàng, vui lòng thử lại!");
        } finally {
            setIsAdding(false);
        }
    };

    const handleBuyNow = () => {
        const params = new URLSearchParams({
            checkout_type: "BUY_NOW",
            product_id: String(product.product_id),
            quantity: String(quantity),
        });
        const checkoutUrl = `${ROUTES.CHECKOUT}?${params.toString()}`;

        if (!isAuthenticated()) {
            clearPendingCartAction();
            redirectToLogin(checkoutUrl, "Vui lòng đăng nhập để tiếp tục mua hàng!");
            return;
        }
        if (!ensureStockAvailable()) return;

        toast.success("Đang chuyển đến thanh toán...");
        router.push(checkoutUrl);
    };

    return (
        <div className="flex flex-col justify-between h-full space-y-6">
            <div className="space-y-4">
                {/* DANH MỤC & TRẠNG THÁI KHO */}
                <div className="flex items-center gap-2 flex-wrap">
                    {product.category && (
                        <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-bold text-xs uppercase tracking-wider">
                            {product.category.category_name}
                        </span>
                    )}
                    <span
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${isOutOfStock
                            ? "bg-status-error-bg text-status-error border border-status-error/30"
                            : "bg-status-success-bg text-status-success border border-status-success/30"
                            }`}
                    >
                        {isOutOfStock ? "Hết hàng" : "Còn hàng"}
                    </span>
                    {product.brand && (
                        <span className="text-xs text-text-sub font-medium">
                            Thương hiệu: <strong className="text-text-main">{product.brand}</strong>
                        </span>
                    )}
                </div>

                {/* TIÊU ĐỀ SẢN PHẨM */}
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-text-main leading-snug">
                    {product.product_name}
                </h1>

                {/* ĐÁNH GIÁ VÀ LƯỢT BÁN */}
                <div className="flex items-center gap-3 text-xs sm:text-sm text-text-sub flex-wrap">
                    <div className="flex items-center gap-1 text-amber-500">
                        <div className="flex items-center">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                    key={star}
                                    className="w-4 h-4 fill-amber-400 text-amber-400"
                                />
                            ))}
                        </div>
                        <span className="text-text-main ml-1">
                            {product.rating ? Number(product.rating).toFixed(1) : "5.0"}
                        </span>
                    </div>
                    <span>•</span>
                    <span>
                        Đã bán: <strong className="text-text-main font-semibold">{formatSold( product.sold)}</strong>
                    </span>
                    {product.origin && (
                        <>
                            <span>•</span>
                            <span>
                                Xuất xứ: <strong className="text-text-main font-semibold">{product.origin}</strong>
                            </span>
                        </>
                    )}
                </div>

                {/* KHỐI GIÁ SẢN PHẨM */}
                {product.flash_sale &&
                    product.flash_sale.status === "ACTIVE" &&
                    product.flash_sale.remaining_quantity > 0 &&
                    product.flash_sale.eligible !== false ? (
                    <div className="overflow-hidden rounded-2xl border border-primary/25 bg-surface-card shadow-xs">
                        {/* Thanh header Flash Sale màu xanh chủ đạo */}
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-primary to-primary-hover px-4 py-2.5 text-primary-contrast">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide sm:text-sm">
                                <Zap className="h-4 w-4 fill-accent text-accent" />
                                <span>Flash Sale</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                                <span className="text-primary-contrast/85">Kết thúc sau:</span>
                                <CountdownTimer targetTime={product.flash_sale.end_at} size="sm" />
                            </div>
                        </div>

                        {/* Nội dung giá & tiến độ */}
                        <div className="space-y-3.5 bg-primary-light/25 p-4 sm:p-5">
                            <div className="flex flex-wrap items-baseline gap-2.5">
                                <span className="text-2xl font-black tracking-tight text-price sm:text-3xl">
                                    {formatPrice(product.flash_sale.flash_price)}
                                </span>
                                <span className="text-sm sm:text-sm text-text-muted line-through">
                                    {formatPrice(product.price)}
                                </span>
                                {product.flash_sale.discount_percent ? (
                                    <span className="rounded-md px-1 py-0.5 text-xs sm:text-sm font-bold text-price">
                                        -{product.flash_sale.discount_percent}%
                                    </span>
                                ) : null}
                            </div>

                            <FlashSaleProgressBar
                                sold={product.flash_sale.flash_sold}
                                total={product.flash_sale.flash_quantity}
                            />

                            <div className="flex flex-wrap items-center gap-2 text-xs text-text-sub">
                                <span>
                                    Giới hạn mua:{" "}
                                    <strong className="font-semibold text-text-main">
                                        {product.flash_sale.limit_per_user} sản phẩm/khách
                                    </strong>
                                </span>
                                {!product.flash_sale.allow_cod && (
                                    <span className="rounded-md bg-status-warning-bg px-2 py-0.5 text-[11px] font-medium text-status-warning">
                                        Chỉ thanh toán Online (Hạn{" "}
                                        {product.flash_sale.payment_timeout_minutes} phút)
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-2.5">
                        {/* Khối giá thường */}
                        <div className="flex flex-wrap items-baseline gap-2.5 rounded-2xl border border-surface-border bg-surface-bg p-4 sm:p-5">
                            <span className="text-2xl font-black tracking-tight text-price sm:text-3xl">
                                {formatPrice(product.effective_price ?? product.sale_price ?? product.price)}
                            </span>
                            {product.sale_price && (
                                <span className="text-sm text-text-muted line-through">
                                    {formatPrice(product.price)}
                                </span>
                            )}
                            {product.discount_percent && product.discount_percent > 0 ? (
                                <span className="rounded-md bg-price-light px-2 py-0.5 text-xs font-bold text-price">
                                    -{product.discount_percent}%
                                </span>
                            ) : null}
                        </div>

                        {/* Banner sắp mở Flash Sale */}
                        {product.flash_sale?.status === "UPCOMING" && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary-light px-3.5 py-2.5 text-xs text-text-main">
                                <span className="inline-flex items-center gap-1.5 font-medium">
                                    <Zap className="h-3.5 w-3.5 fill-accent text-accent" />
                                    <span>
                                        Sắp mở Flash Sale giá{" "}
                                        <strong className="font-bold text-price">
                                            {formatPrice(product.flash_sale.flash_price)}
                                        </strong>
                                    </span>
                                </span>
                                <div className="flex items-center gap-1.5 text-text-sub">
                                    <span>Bắt đầu sau:</span>
                                    <CountdownTimer targetTime={product.flash_sale.start_at} size="sm" variant="primary" />
                                </div>
                            </div>
                        )}

                        {/* Thông báo fallback */}
                        {product.flash_sale?.fallback_reason && (
                            <p className="rounded-xl bg-status-warning-bg px-3.5 py-2 text-xs text-status-warning">
                                {product.flash_sale.fallback_reason} Giá hiện tại áp dụng theo khuyến mãi thường.
                            </p>
                        )}
                    </div>
                )}

                {/* BỘ CHỌN SỐ LƯỢNG */}
                <div className="pt-2 space-y-2">
                    <label className="text-xs sm:text-sm font-semibold text-text-main block">
                        Số lượng:
                    </label>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center rounded-xl border border-primary/20 bg-surface-card overflow-hidden shadow-xs">
                            <button
                                type="button"
                                onClick={() => handleQuantityChange(-1)}
                                disabled={quantity <= 1 || isOutOfStock}
                                aria-label="Giảm số lượng"
                                className="p-2 sm:p-2.5 hover:bg-surface-hover text-text-main disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                                <Minus className="w-4 h-4" />
                            </button>
                            <span className="w-12 text-center text-sm font-bold text-text-main select-none">
                                {quantity}
                            </span>
                            <button
                                type="button"
                                onClick={() => handleQuantityChange(1)}
                                disabled={quantity >= 99 || isOutOfStock}
                                aria-label="Tăng số lượng"
                                className="p-2 sm:p-2.5 hover:bg-surface-hover text-text-main disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                            >
                                <Plus className="w-4 h-4" />
                            </button>
                        </div>
                        <span className="text-xs text-text-sub">
                            {product.in_stock ? "Còn hàng" : "Hết hàng"}
                        </span>
                    </div>
                </div>
            </div>

            {/* NÚT THAO TÁC (THÊM VÀO GIỎ & MUA NGAY) */}
            <div className="pt-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={handleAddToCart}
                        disabled={isAdding || isOutOfStock}
                        className={`h-12 px-6 rounded-2xl font-bold text-sm border-2 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs ${isSuccess
                            ? "bg-status-success text-white border-status-success"
                            : "border-primary text-primary hover:bg-primary/5 active:scale-[0.98]"
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                        {isSuccess ? (
                            <>
                                <Check className="w-4 h-4 stroke-[2.5]" />
                                <span>Đã thêm vào giỏ</span>
                            </>
                        ) : (
                            <>
                                <ShoppingCart className="w-4 h-4" />
                                <span>Thêm vào giỏ</span>
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={handleBuyNow}
                        disabled={isAdding || isOutOfStock}
                        className="h-12 px-6 rounded-2xl font-bold text-sm bg-primary text-white hover:opacity-95 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-brand-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Zap className="w-4 h-4 fill-current" />
                        <span>Mua ngay</span>
                    </button>
                </div>

                {isOutOfStock && (
                    <div className="flex items-center gap-2 text-xs text-status-error font-medium p-3 rounded-xl bg-status-error-bg">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>Sản phẩm hiện đang tạm hết hàng. Quý khách vui lòng chọn sản phẩm khác hoặc quay lại sau.</span>
                    </div>
                )}
            </div>
        </div>
    );
}
