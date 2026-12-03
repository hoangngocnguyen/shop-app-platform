"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Star,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useReviewStore } from "../stores";
import type { ReviewStatus } from "../types";

interface AdminOrderReviewsPanelProps {
  orderId: string;
  orderStatus: string;
}

const REVIEWABLE_STATUSES = new Set(["COMPLETED", "DELIVERED"]);

export function AdminOrderReviewsPanel({
  orderId,
  orderStatus,
}: AdminOrderReviewsPanelProps) {
  const {
    adminOrderReviews,
    isLoading,
    isSubmitting,
    fetchAdminOrderReviews,
    updateReviewStatus,
    deleteReview,
  } = useReviewStore();

  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const isReviewable = REVIEWABLE_STATUSES.has(orderStatus);

  useEffect(() => {
    if (!orderId || !isReviewable) return;
    fetchAdminOrderReviews(orderId);
  }, [orderId, isReviewable, fetchAdminOrderReviews]);

  if (!isReviewable) return null;

  const handleToggleStatus = async (
    reviewId: number,
    currentStatus: ReviewStatus
  ) => {
    const nextStatus: ReviewStatus =
      currentStatus === "HIDDEN" ? "VISIBLE" : "HIDDEN";
    await updateReviewStatus(reviewId, nextStatus);
  };

  const handleDelete = async (reviewId: number) => {
    if (!window.confirm("Bạn có chắc muốn xóa đánh giá này?")) return;
    await deleteReview(reviewId);
  };

  return (
    <div className="rounded-2xl border border-surface-border bg-surface-bg/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-sub">
          <MessageSquare className="h-4 w-4 text-primary" />
          Đánh giá từ khách hàng
        </h4>

        {adminOrderReviews?.user_id && (
          <Link
            href={`/admin/users/${adminOrderReviews.user_id}`}
            className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-2.5 py-1 text-xs font-medium text-text-main hover:border-primary hover:text-primary"
          >
            <UserIcon className="h-3.5 w-3.5" />
            Xem hồ sơ khách hàng
          </Link>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-text-sub">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Đang tải đánh giá của đơn hàng...
        </div>
      ) : !adminOrderReviews || adminOrderReviews.items.length === 0 ? (
        <p className="text-xs text-text-muted">
          Không có sản phẩm nào trong đơn hàng.
        </p>
      ) : (
        <div className="space-y-3">
          {adminOrderReviews.items.map((item) => (
            <div
              key={item.order_item_id}
              className="rounded-xl border border-surface-border bg-surface-card p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/products/${item.product_id}#reviews`}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-text-main transition-colors hover:text-primary hover:underline"
                >
                  <span>{item.product_name || `Sản phẩm #${item.product_id}`}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-primary" />
                </Link>
                {!item.review ? (
                  <span className="rounded-full bg-surface-hover px-2.5 py-0.5 text-[11px] font-medium text-text-muted">
                    Chưa đánh giá
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      item.review.status === "VISIBLE"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                        : "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {item.review.status === "VISIBLE" ? "Đang hiện" : "Đã ẩn"}
                  </span>
                )}
              </div>

              {item.review && (
                <div className="mt-2 space-y-2 border-t border-surface-border/60 pt-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= item.review!.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-text-disabled"
                        }`}
                      />
                    ))}
                  </div>

                  {item.review.comment && (
                    <p className="text-xs sm:text-sm text-text-main">
                      {item.review.comment}
                    </p>
                  )}

                  {item.review.images && item.review.images.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {item.review.images.map((url, idx) => (
                        <button
                          key={`${item.review!.review_id}-img-${idx}`}
                          type="button"
                          onClick={() => setLightboxImage(url)}
                          className="relative h-14 w-14 overflow-hidden rounded-lg border border-surface-border"
                        >
                          <Image
                            src={url}
                            alt={`Ảnh đánh giá ${idx + 1}`}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        handleToggleStatus(
                          item.review!.review_id,
                          item.review!.status
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-400"
                    >
                      {item.review.status === "HIDDEN" ? (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Hiện lại
                        </>
                      ) : (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Ẩn đánh giá
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleDelete(item.review!.review_id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-status-error/30 bg-status-error-bg px-2.5 py-1 text-xs font-medium text-status-error hover:opacity-90 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(lightboxImage)}
        onClose={() => setLightboxImage(null)}
        title="Ảnh đánh giá"
        maxWidth="2xl"
      >
        {lightboxImage && (
          <div className="relative h-[65vh] w-full overflow-hidden rounded-xl bg-black/5">
            <Image
              src={lightboxImage}
              alt="Ảnh đánh giá phóng to"
              fill
              unoptimized
              className="object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
