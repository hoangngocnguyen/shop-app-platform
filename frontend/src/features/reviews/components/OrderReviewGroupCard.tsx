"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Copy, Eye, Loader2, Package, Star } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { OrderItemReviewAction } from "@/features/reviews/components/OrderItemReviewAction";
import type { MyOrderItemReview, ReviewResponse } from "@/features/reviews/types";
import { formatDateTime, formatMoney } from "@/features/orders/utils/orderStatus";
import { toast } from "@/common/stores/useToastStore";

interface OrderReviewGroupCardProps {
  orderId: string;
  items: MyOrderItemReview[];
  isLoadingOrder: boolean;
  onViewOrder: (orderId: string) => void;
  onOpenImageViewer: (images: string[], index: number) => void;
  onItemReviewUpdated: (orderItemId: number, updatedReview: ReviewResponse | null) => void;
}

export function OrderReviewGroupCard({
  orderId,
  items,
  isLoadingOrder,
  onViewOrder,
  onOpenImageViewer,
  onItemReviewUpdated,
}: OrderReviewGroupCardProps) {
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);

  const handleCopyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopied(true);
      toast.success("Đã sao chép mã đơn hàng");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Không thể sao chép mã đơn hàng");
    }
  };

  return (
    <article className="overflow-hidden rounded-xl border border-surface-border bg-surface-card transition-colors hover:border-primary/30">
      {/* Header đơn hàng gọn nhẹ */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border bg-surface-bg/50 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-text-muted">Đơn hàng</span>
          <span className="font-mono font-semibold text-text-main">#{orderId}</span>
          <button
            type="button"
            onClick={() => void handleCopyOrderId()}
            aria-label={`Sao chép mã đơn ${orderId}`}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text-main"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-status-success" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={() => onViewOrder(orderId)}
          disabled={isLoadingOrder}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-sub transition-colors hover:text-primary disabled:opacity-60"
        >
          {isLoadingOrder ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Xem đơn hàng
        </button>
      </div>

      {/* Danh sách sản phẩm trong cùng đơn hàng */}
      <div className="divide-y divide-surface-border">
        {items.map((item) => {
          const totalPrice = Number(item.unit_price) * item.quantity;
          const hasImage =
            Boolean(item.product_image) && !failedImages[item.order_item_id];

          return (
            <div
              key={item.order_item_id}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5"
            >
              {/* Ảnh sản phẩm object-contain không bị cắt góc */}
              <Link
                href={ROUTES.PRODUCTS.DETAIL(item.product_id)}
                className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-surface-border bg-white p-1"
              >
                {hasImage ? (
                  <Image
                    src={item.product_image!}
                    alt={item.product_name}
                    fill
                    unoptimized
                    sizes="80px"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [item.order_item_id]: true,
                      }))
                    }
                    className="object-contain transition-transform duration-200 group-hover:scale-105"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-text-muted">
                    <Package className="h-7 w-7" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                )}
              </Link>

              {/* Thông tin sản phẩm & nội dung đã đánh giá */}
              <div className="min-w-0 flex-1">
                <Link
                  href={ROUTES.PRODUCTS.DETAIL(item.product_id)}
                  className="line-clamp-2 text-sm font-semibold text-text-main transition-colors hover:text-primary sm:text-base"
                >
                  {item.product_name}
                </Link>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-sub sm:text-sm">
                  <span>SL: {item.quantity}</span>
                  <span className="text-text-muted">·</span>
                  <span className="font-semibold text-price">
                    {formatMoney(totalPrice)}
                  </span>
                </div>

                {item.review && (
                  <div className="mt-3 rounded-lg border border-surface-border/70 bg-surface-bg/60 px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className={`h-3.5 w-3.5 ${
                              idx < item.review!.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-surface-border"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs text-text-muted">
                        {formatDateTime(item.review.created_at)}
                      </span>
                    </div>

                    {item.review.comment && (
                      <p className="mt-1.5 text-sm leading-relaxed text-text-main">
                        {item.review.comment}
                      </p>
                    )}

                    {item.review.images && item.review.images.length > 0 && (
                      <div
                        className="mt-2.5 flex flex-wrap gap-2"
                        aria-label="Ảnh đính kèm trong đánh giá"
                      >
                        {item.review.images.map((imageUrl, imageIndex) => (
                          <button
                            key={`${item.review!.review_id}-image-${imageIndex}`}
                            type="button"
                            onClick={() =>
                              onOpenImageViewer(item.review!.images ?? [], imageIndex)
                            }
                            aria-label={`Xem ảnh đánh giá ${imageIndex + 1}`}
                            className="relative h-14 w-14 overflow-hidden rounded-lg border border-surface-border bg-surface-card transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <Image
                              src={imageUrl}
                              alt={`Ảnh đánh giá ${imageIndex + 1}`}
                              fill
                              unoptimized
                              sizes="56px"
                              className="object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Nút hành động */}
              <div className="flex shrink-0 items-center justify-end sm:self-center">
                <OrderItemReviewAction
                  orderItemId={item.order_item_id}
                  orderStatus={item.order_status}
                  productName={item.product_name}
                  initialReview={item.review}
                  variant="card"
                  onReviewChange={(updatedReview) =>
                    onItemReviewUpdated(item.order_item_id, updatedReview ?? null)
                  }
                />
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}