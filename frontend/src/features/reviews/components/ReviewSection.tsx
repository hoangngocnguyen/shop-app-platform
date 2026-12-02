"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ImageIcon,
  MessageSquare,
  ShoppingBag,
  Star,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuthStore } from "@/features/auth/stores/useAuthStore";
import { Modal } from "@/components/ui/Modal";
import { useReviewStore } from "../stores";
import type { ReviewStatus } from "../types";

interface ReviewSectionProps {
  productId: number;
}

export function ReviewSection({ productId }: ReviewSectionProps) {
  const user = useAuthStore((s) => s.user);
  const roleCode = user?.role?.code?.toUpperCase() ?? "";
  const isPrivileged = roleCode === "ADMIN" || roleCode === "STAFF";

  const {
    productReviews,
    isLoading,
    isSubmitting,
    error,
    fetchProductReviews,
    updateReviewStatus,
    deleteReview,
  } = useReviewStore();

  const [selectedRating, setSelectedRating] = useState<number | undefined>(
    undefined
  );
  const [hasImages, setHasImages] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | undefined>(
    undefined
  );
  const [page, setPage] = useState<number>(1);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    fetchProductReviews(productId, {
      rating: selectedRating,
      has_images: hasImages ? true : undefined,
      status: isPrivileged ? statusFilter : undefined,
      page,
      page_size: 10,
    });
  }, [
    productId,
    selectedRating,
    hasImages,
    statusFilter,
    page,
    isPrivileged,
    fetchProductReviews,
  ]);

  const handleSelectRating = (rating?: number) => {
    setSelectedRating(rating);
    setPage(1);
  };

  const handleToggleImages = () => {
    setHasImages((prev) => !prev);
    setPage(1);
  };

  const handleStatusFilterChange = (status?: ReviewStatus) => {
    setStatusFilter(status);
    setPage(1);
  };

  const handleToggleVisibility = async (
    reviewId: number,
    currentStatus?: ReviewStatus | null
  ) => {
    const nextStatus: ReviewStatus =
      currentStatus === "HIDDEN" ? "VISIBLE" : "HIDDEN";
    await updateReviewStatus(reviewId, nextStatus);
    await fetchProductReviews(productId, {
      rating: selectedRating,
      has_images: hasImages ? true : undefined,
      status: isPrivileged ? statusFilter : undefined,
      page,
      page_size: 10,
    });
  };

  const handleDeleteReview = async (reviewId: number) => {
    if (!window.confirm("Bạn có chắc muốn xóa đánh giá này?")) return;
    const ok = await deleteReview(reviewId);
    if (ok) {
      await fetchProductReviews(productId, {
        rating: selectedRating,
        has_images: hasImages ? true : undefined,
        status: isPrivileged ? statusFilter : undefined,
        page,
        page_size: 10,
      });
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const items = productReviews?.items ?? [];
  const totalReviews = productReviews?.total_reviews ?? 0;
  const totalPages = productReviews?.total_pages ?? 0;

  return (
    <section className="rounded-3xl border border-primary/20 bg-surface-card p-6 shadow-xs sm:p-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-surface-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-main sm:text-xl">
            <MessageSquare className="h-5 w-5 text-primary" />
            Đánh giá sản phẩm
          </h2>
          <p className="mt-1 text-sm text-text-sub">
            {totalReviews} đánh giá đang hiển thị
          </p>
        </div>

        {/* Bộ lọc sao & có ảnh */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectRating(undefined)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              selectedRating === undefined
                ? "bg-primary text-primary-contrast"
                : "border border-surface-border bg-surface-bg text-text-sub hover:border-primary/50"
            }`}
          >
            Tất cả
          </button>

          {[5, 4, 3, 2, 1].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => handleSelectRating(star)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedRating === star
                  ? "bg-primary text-primary-contrast"
                  : "border border-surface-border bg-surface-bg text-text-sub hover:border-primary/50"
              }`}
            >
              {star}
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            </button>
          ))}

          <button
            type="button"
            onClick={handleToggleImages}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              hasImages
                ? "bg-primary text-primary-contrast"
                : "border border-surface-border bg-surface-bg text-text-sub hover:border-primary/50"
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Có hình ảnh
          </button>
        </div>
      </div>

      {/* Bộ lọc trạng thái chỉ dành cho Admin / Staff */}
      {isPrivileged && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-primary-light/50 px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-primary">
            Kiểm duyệt:
          </span>
          {(
            [
              { label: "Tất cả trạng thái", value: undefined },
              { label: "Đang hiển thị", value: "VISIBLE" },
              { label: "Đã ẩn", value: "HIDDEN" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => handleStatusFilterChange(opt.value)}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                statusFilter === opt.value
                  ? "bg-primary text-primary-contrast"
                  : "bg-surface-card text-text-sub hover:bg-surface-hover"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Nội dung danh sách */}
      <div className="mt-6 space-y-4">
        {isLoading ? (
          <div className="space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl border border-surface-border bg-surface-hover"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-status-error/30 bg-status-error-bg p-4 text-sm text-status-error">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-surface-border bg-surface-bg/40 py-10 text-center text-sm text-text-sub">
            Chưa có đánh giá nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          items.map((item) => (
            <article
              key={item.review_id}
              className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                item.status === "HIDDEN"
                  ? "border-amber-500/40 bg-amber-500/5"
                  : "border-surface-border bg-surface-bg/40"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-text-main">
                      {item.reviewer_name}
                    </span>
                    {item.variant_name && (
                      <span className="rounded-md bg-surface-hover px-2 py-0.5 text-[11px] text-text-sub">
                        {item.variant_name}
                      </span>
                    )}
                    {isPrivileged && item.status && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.status === "VISIBLE"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-amber-500/20 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {item.status === "VISIBLE" ? "Đang hiện" : "Đã ẩn"}
                      </span>
                    )}
                  </div>

                  {/* Số sao */}
                  <div className="mt-1 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= item.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-text-disabled"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <span className="text-xs text-text-muted">
                  {formatDate(item.created_at)}
                </span>
              </div>

              {item.comment && (
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-text-main">
                  {item.comment}
                </p>
              )}

              {/* Gallery ảnh nhỏ */}
              {item.images && item.images.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.images.map((imgUrl, idx) => (
                    <button
                      key={`${item.review_id}-img-${idx}`}
                      type="button"
                      onClick={() => setLightboxImage(imgUrl)}
                      className="relative h-20 w-20 overflow-hidden rounded-xl border border-surface-border transition-transform hover:scale-105"
                    >
                      <Image
                        src={imgUrl}
                        alt={`Ảnh đánh giá ${idx + 1}`}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Thanh công cụ quản trị trực tiếp cho ADMIN / STAFF */}
              {isPrivileged && (
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-surface-border/70 pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.user_id && (
                      <Link
                        href={`/admin/users/${item.user_id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-2.5 py-1 font-medium text-text-main hover:border-primary hover:text-primary"
                      >
                        <UserIcon className="h-3.5 w-3.5" />
                        Xem khách hàng
                      </Link>
                    )}
                    {item.order_id && (
                      <Link
                        href={`/admin/orders?search=${encodeURIComponent(item.order_id)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-2.5 py-1 font-medium text-text-main hover:border-primary hover:text-primary"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Đơn #{item.order_id}
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() =>
                        handleToggleVisibility(item.review_id, item.status)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-medium text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-400"
                    >
                      {item.status === "HIDDEN" ? (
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
                      onClick={() => handleDeleteReview(item.review_id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-status-error/30 bg-status-error-bg px-2.5 py-1 font-medium text-status-error hover:opacity-90 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))
        )}
      </div>

      {/* Phân trang */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-surface-border px-3 py-1.5 text-xs font-medium text-text-sub hover:bg-surface-hover disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Trước
          </button>
          <span className="px-3 text-xs font-medium text-text-sub">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-surface-border px-3 py-1.5 text-xs font-medium text-text-sub hover:bg-surface-hover disabled:opacity-40"
          >
            Sau
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Modal xem ảnh lớn */}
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
    </section>
  );
}
