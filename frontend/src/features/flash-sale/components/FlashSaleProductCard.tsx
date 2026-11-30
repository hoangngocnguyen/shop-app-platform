"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Zap } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { formatPrice } from "@/lib/formatPrice";
import type { FlashSaleItemResponse } from "../types";
import { FlashSaleProgressBar } from "./FlashSaleProgressBar";

interface FlashSaleProductCardProps {
  item: FlashSaleItemResponse;
  isUpcoming?: boolean;
}

export const FlashSaleProductCard: React.FC<FlashSaleProductCardProps> = ({
  item,
  isUpcoming = false,
}) => {
  const isSoldOut = item.remaining_quantity <= 0;

  return (
    <Link
      href={ROUTES.PRODUCTS.DETAIL(item.product_id)}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs transition-all hover:border-rose-300 hover:shadow-md"
    >
      {/* Ảnh sản phẩm */}
      <div className="relative aspect-square w-full overflow-hidden bg-white p-1.5">
        {item.product_image ? (
          <div className="relative h-full w-full overflow-hidden rounded-xl">
            <Image
              src={item.product_image}
              alt={item.product_name}
              fill
              sizes="(max-width: 768px) 50vw, 20vw"
              className="object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-xl bg-surface-bg text-xs text-text-muted">
            No image
          </div>
        )}

        {/* Badge giảm giá */}
        {item.discount_percent && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-0.5 rounded-lg bg-linear-to-r from-orange-500 to-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
            <Zap className="w-3 h-3 fill-current" />-{item.discount_percent}%
          </span>
        )}

        {/* Trạng thái hết suất */}
        {isSoldOut && !isUpcoming && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-rose-600">
              Hết suất
            </span>
          </div>
        )}
      </div>

      {/* Thông tin sản phẩm */}
      <div className="flex flex-1 flex-col justify-between p-3 pt-2">
        <div>
          {/* Tên sản phẩm */}
          <h3 className="line-clamp-2 text-xs sm:text-sm text-text-main group-hover:text-rose-600 transition-colors min-h-[2.25rem]">
            {item.product_name}
          </h3>

          {/* Nhãn hình thức bán */}
          {!item.allow_cod && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700 border border-amber-200">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              Chỉ bán online
            </div>
          )}
        </div>

        {/* Giá & Tiến độ bán */}
        <div className="mt-2.5 space-y-2">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-sm sm:text-base font-bold text-price">
              {formatPrice(item.flash_price)}
            </span>
            <span className="text-xs sm:text-sm text-text-muted line-through">
              {formatPrice(item.original_price)}
            </span>
          </div>

          {isUpcoming ? (
            <div className="rounded-full bg-amber-50 border border-amber-200 py-1 text-center text-[11px] font-semibold text-amber-700">
              Sắp mở bán • {item.flash_quantity} suất
            </div>
          ) : (
            <FlashSaleProgressBar sold={item.flash_sold} total={item.flash_quantity} />
          )}
        </div>
      </div>
    </Link>
  );
};
