"use client";

import React, { useState } from "react";
import Image from "next/image";
import { ShoppingCart, Loader2, Star, Flame, Zap } from "lucide-react";
import { ProductResponse } from "../types";
import { formatPrice } from "@/lib/formatPrice";
import { ROUTES } from "@/constants/routes";
import { useCartStore } from "@/features/cart/stores";
import { useAuthStore } from "@/features/auth/stores/useAuthStore";
import { toast } from "@/common/stores/useToastStore";
import { useRouter } from "next/navigation";

interface ProductCardProps {
    product: ProductResponse;
}

export default function ProductCard({ product }: ProductCardProps) {
    const router = useRouter();
    const { addToCart } = useCartStore();
    const { isAuthenticated } = useAuthStore();
    const [isAdding, setIsAdding] = useState(false);

    // Tính giá hiển thị
    const currentPrice = product.effective_price ?? product.sale_price ?? product.price;
    const hasDiscount = Number(currentPrice) < Number(product.price);
    const discount = Number(product.price) > 0 ? Math.round((1 - Number(currentPrice) / Number(product.price)) * 100) : 0;

    // Bấm vào card chuyển ngay đến trang chi tiết sản phẩm
    const handleCardClick = () => {
        router.push(ROUTES.PRODUCTS.DETAIL(product.product_id));
    };

    // Bấm thêm vào giỏ hàng (chặn sự kiện click để không bị nhảy trang)
    const handleAddToCart = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!isAuthenticated()) {
            toast.warning("Vui lòng đăng nhập để thêm sản phẩm vào giỏ hàng!");
            router.push(ROUTES.AUTH.LOGIN);
            return;
        }

        setIsAdding(true);
        try {
            const updatedCart = await addToCart({
                product_id: product.product_id,
                quantity: 1,
            });

            if (!updatedCart) {
                const errorMessage = useCartStore.getState().error;
                toast.error(errorMessage || "Không thể thêm vào giỏ hàng, vui lòng thử lại!");
                return;
            }

            toast.success(`Đã thêm "${product.product_name}" vào giỏ hàng!`);
        } catch (err) {
            console.error("Lỗi khi thêm vào giỏ:", err);
            toast.error("Không thể thêm vào giỏ hàng, vui lòng thử lại!");
        } finally {
            setIsAdding(false);
        }
    };

    return (
        <div
            onClick={handleCardClick}
            role="link"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    if (e.target === e.currentTarget) {
                        e.preventDefault();
                        handleCardClick();
                    }
                }
            }}
            className="group relative bg-surface-card rounded-2xl border border-primary/20 shadow-xs hover:shadow-brand-md hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer"
        >
            {/* HÌNH ẢNH SẢN PHẨM */}
            <div className="relative aspect-square w-full overflow-hidden bg-white p-1.5">
                <div className="relative h-full w-full overflow-hidden rounded-xl bg-surface-bg">
                    <Image
                        src={product.image_src || "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=400&auto=format&fit=crop&q=80"}
                        alt={product.product_name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                </div>
            </div>

            {/* NỘI DUNG SẢN PHẨM */}
            <div className="flex flex-1 flex-col justify-between p-3 pt-2">
                <div>
                    {/* TÊN SẢN PHẨM */}
                    <h3
                        className="text-xs sm:text-sm text-text-main line-clamp-2 h-10 leading-5 group-hover:text-primary transition-colors mb-2 overflow-hidden"
                        title={product.product_name}
                    >
                        {product.product_name}
                    </h3>

                    {/* GIÁ BÁN */}
                    <div className="flex items-baseline gap-2 mb-2 flex-wrap">
                        <span className="text-sm sm:text-base font-black text-price">
                            {formatPrice(currentPrice)}
                        </span>
                        {hasDiscount && (
                            <span className="text-xs sm:text-sm text-text-muted line-through font-medium">
                                {formatPrice(product.price)}
                            </span>
                        )}
                    </div>

                    {/* ĐÁNH GIÁ & ĐÃ BÁN */}
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] text-text-muted">
                        <span className="flex items-center gap-0.5 font-bold text-amber-500">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {Number(product.rating || 5).toFixed(1)}
                        </span>
                        <span>·</span>
                        <span>Đã bán {product.sold}</span>
                    </div>

                    {/* TIẾN ĐỘ FLASH SALE*/}
                    {product.flash_sale?.status === "ACTIVE" && (
                        <div
                            className="relative mb-3.5 flex h-5 w-full items-center justify-center overflow-hidden rounded-full bg-primary-light"
                            aria-label={`Đã bán ${product.flash_sale.flash_sold} trên ${product.flash_sale.flash_quantity} suất Flash Sale`}
                        >
                            <div
                                className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary-light via-primary/40 to-primary transition-all duration-300"
                                style={{
                                    width: `${Math.min(100, Math.round((product.flash_sale.flash_sold / Math.max(1, product.flash_sale.flash_quantity)) * 100))}%`,
                                }}
                            />

                            <Flame className="absolute left-1.5 z-10 h-3.5 w-3.5 fill-primary text-primary" />

                            <span className="relative z-10 text-[11px] font-semibold text-text-main">
                                {product.flash_sale.flash_sold}/{product.flash_sale.flash_quantity} Suất
                            </span>
                        </div>
                    )}
                </div>

                {/* NÚT THÊM VÀO GIỎ HÀNG */}
                <div className="pt-1">
                    <button
                        onClick={handleAddToCart}
                        disabled={isAdding || !product.in_stock}
                        className="w-full py-2.5 px-3 rounded-xl bg-primary hover:bg-primary-hover text-primary-contrast text-xs font-semibold flex items-center justify-center gap-1.5 transition-all duration-200 shadow-sm hover:shadow-brand-sm active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {isAdding ? (
                            <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Đang thêm...</span>
                            </>
                        ) : !product.in_stock ? (
                            <span>Hết hàng</span>
                        ) : (
                            <>
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>Thêm vào giỏ</span>
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}
