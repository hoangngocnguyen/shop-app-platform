"use client";

import React, { useEffect, useState } from "react";
import { Edit3, Loader2, Star, Trash2 } from "lucide-react";
import { useReviewStore } from "../stores";
import type { ReviewResponse } from "../types";
import { ReviewFormModal } from "./ReviewFormModal";

interface OrderItemReviewActionProps {
  orderItemId: number;
  orderStatus: string;
  productName?: string;
  initialReview?: ReviewResponse | null;
  hasInitialReview?: boolean;
}

const REVIEWABLE_STATUSES = new Set(["COMPLETED", "DELIVERED"]);

export function OrderItemReviewAction({
  orderItemId,
  orderStatus,
  productName,
  initialReview = null,
  hasInitialReview = false,
}: OrderItemReviewActionProps) {
  const {
    orderItemReviews,
    isSubmitting,
    fetchOrderItemReview,
    deleteReview,
  } = useReviewStore();

  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  const isReviewable = REVIEWABLE_STATUSES.has(orderStatus);
  const hasCached = Object.prototype.hasOwnProperty.call(
    orderItemReviews,
    orderItemId
  );
  const existingReview = hasCached
    ? (orderItemReviews[orderItemId] ?? null)
    : initialReview;

  useEffect(() => {
    if (!isReviewable || hasInitialReview || hasCached) {
      setIsChecking(false);
      return;
    }
    let active = true;
    setIsChecking(true);
    fetchOrderItemReview(orderItemId).finally(() => {
      if (active) setIsChecking(false);
    });
    return () => {
      active = false;
    };
  }, [
    isReviewable,
    hasInitialReview,
    hasCached,
    orderItemId,
    fetchOrderItemReview,
  ]);

  if (!isReviewable) return null;

  const handleDelete = async () => {
    if (!existingReview) return;
    if (!window.confirm("Bạn có chắc muốn xóa đánh giá này?")) return;
    await deleteReview(existingReview.review_id, orderItemId);
  };

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-surface-border/50 pt-2">
      {isChecking && !hasCached && !hasInitialReview ? (
        <span className="inline-flex items-center gap-1.5 text-xs text-text-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Đang kiểm tra đánh giá...
        </span>
      ) : existingReview ? (
        <>
          <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <span>Đã đánh giá</span>
            <span className="inline-flex items-center gap-0.5 font-semibold">
              {existingReview.rating}
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            </span>
          </div>

          {existingReview.edit_count < 1 ? (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 text-xs font-medium text-text-main hover:border-primary hover:text-primary"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Sửa
            </button>
          ) : (
            <span className="rounded-full bg-surface-hover px-2 py-0.5 text-[11px] text-text-muted">
              Đã chỉnh sửa
            </span>
          )}

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleDelete}
            className="inline-flex items-center gap-1 rounded-lg border border-status-error/30 bg-status-error-bg px-2.5 py-1 text-xs font-medium text-status-error hover:opacity-90 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-contrast hover:bg-primary-hover"
        >
          <Star className="h-3.5 w-3.5" />
          Đánh giá
        </button>
      )}

      <ReviewFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        orderItemId={orderItemId}
        productName={productName}
        existingReview={existingReview}
      />
    </div>
  );
}
