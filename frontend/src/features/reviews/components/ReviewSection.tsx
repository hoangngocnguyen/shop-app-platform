"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  ImageIcon,
  RotateCcw,
  ShoppingBag,
  Star,
  Trash2,
  User as UserIcon,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAuthStore } from "@/features/auth/stores/useAuthStore";
import { Modal } from "@/components/ui/Modal";
import { useReviewStore } from "../stores";
import type { ReviewItemResponse, ReviewResponse, ReviewStatus } from "../types";
import { InlineProductReviewForm } from "./InlineProductReviewForm";
import { ReviewFormModal } from "./ReviewFormModal";

interface ReviewSectionProps {
  productId: number;
  productName?: string;
}

export function ReviewSection({ productId, productName }: ReviewSectionProps) {
  const user = useAuthStore((s) => s.user);
  const roleCode = user?.role?.code?.toUpperCase() ?? "";
  const isPrivileged = roleCode === "ADMIN" || roleCode === "STAFF";

  const {
    productReviews,
    reviewEligibility,
    isLoading,
    isSubmitting,
    error,
    fetchProductReviews,
    fetchReviewEligibility,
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
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [editingReview, setEditingReview] = useState<ReviewResponse | null>(null);

  const loadReviews = useCallback(() => {
    return fetchProductReviews(productId, {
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
    user?.user_id,
    fetchProductReviews,
  ]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (user?.user_id) {
      fetchReviewEligibility(productId);
    }
  }, [productId, user?.user_id, fetchReviewEligibility]);

  const openLightbox = (images: string[], index: number) => {
    setLightboxState({ images, index });
    setZoomScale(1);
  };

  const closeLightbox = () => {
    setLightboxState(null);
    setZoomScale(1);
  };

  const goPrevImage = useCallback(() => {
    setLightboxState((prev) => {
      if (!prev || prev.images.length <= 1) return prev;
      const nextIndex = (prev.index - 1 + prev.images.length) % prev.images.length;
      return { ...prev, index: nextIndex };
    });
    setZoomScale(1);
  }, []);

  const goNextImage = useCallback(() => {
    setLightboxState((prev) => {
      if (!prev || prev.images.length <= 1) return prev;
      const nextIndex = (prev.index + 1) % prev.images.length;
      return { ...prev, index: nextIndex };
    });
    setZoomScale(1);
  }, []);

  useEffect(() => {
    if (!lightboxState) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goPrevImage();
      if (e.key === "ArrowRight") goNextImage();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxState, goPrevImage, goNextImage]);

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

  const handleOpenEdit = (item: ReviewItemResponse) => {
    setEditingReview({
      review_id: item.review_id,
      order_item_id: item.order_item_id ?? 0,
      product_id: productId,
      user_id: user?.user_id ?? item.user_id ?? "",
      rating: item.rating,
      comment: item.comment ?? null,
      images: item.images ?? [],
      status: item.status ?? "VISIBLE",
      edit_count: 0,
      created_at: item.created_at,
    });
  };

  const handleToggleVisibility = async (
    reviewId: number,
    currentStatus?: ReviewStatus | null
  ) => {
    const nextStatus: ReviewStatus =
      currentStatus === "HIDDEN" ? "VISIBLE" : "HIDDEN";
    await updateReviewStatus(reviewId, nextStatus);
    await loadReviews();
  };

  const handleDeleteReview = async (reviewId: number) => {
    if (!window.confirm("Bạn có chắc muốn xóa đánh giá này?")) return;
    const ok = await deleteReview(reviewId);
    if (ok) {
      await loadReviews();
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
  const averageRating = productReviews?.average_rating ?? 0;
  const ratingBreakdown =
    productReviews?.rating_breakdown && productReviews.rating_breakdown.length > 0
      ? productReviews.rating_breakdown
      : [5, 4, 3, 2, 1].map((star) => ({ rating: star, count: 0, percentage: 0 }));
  const totalPages = productReviews?.total_pages ?? 0;

  return (
    <section
      id="reviews"
      className="scroll-mt-24 rounded-3xl border border-primary/20 bg-surface-card p-6 shadow-xs sm:p-8"
    >
      {/* Tiêu đề & Tổng quan điểm đánh giá (giống Thế Giới Di Động) */}
      <div className="border-b border-surface-border pb-6">
        <h2 className="text-lg font-bold text-text-main sm:text-xl">
          {productName ? `Đánh giá ${productName}` : "Đánh giá sản phẩm"}
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-6 rounded-2xl border border-surface-border/70 bg-surface-bg/40 p-4 sm:p-5 md:grid-cols-12 md:items-center">
          {/* Cột trái: Điểm trung bình & tổng đánh giá */}
          <div className="flex flex-col items-center justify-center border-b border-surface-border/60 pb-4 md:col-span-4 md:border-b-0 md:border-r md:pb-0 md:pr-6">
            <div className="flex items-baseline gap-2">
              <Star className="h-8 w-8 fill-amber-400 text-amber-400 self-center" />
              <span className="text-4xl font-extrabold tracking-tight text-text-main">
                {averageRating.toFixed(1)}
              </span>
              <span className="text-lg font-medium text-text-muted">/5</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-text-sub">
              {totalReviews} đánh giá
            </p>
          </div>

          {/* Cột phải: Thanh phân bổ 5★ -> 1★ */}
          <div className="space-y-2 md:col-span-8">
            {ratingBreakdown.map((row) => {
              const isSelected = selectedRating === row.rating;
              return (
                <button
                  key={row.rating}
                  type="button"
                  onClick={() =>
                    handleSelectRating(isSelected ? undefined : row.rating)
                  }
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-0.5 text-xs transition-colors hover:bg-surface-hover ${
                    isSelected ? "bg-primary/10 font-semibold" : ""
                  }`}
                  title={`Lọc đánh giá ${row.rating} sao (${row.count})`}
                >
                  <span className="inline-flex w-10 shrink-0 items-center justify-end gap-1 font-medium text-text-main">
                    {row.rating}
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  </span>

                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-hover">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${row.percentage}%` }}
                    />
                  </div>

                  <span className="w-12 shrink-0 text-right font-medium text-text-sub">
                    {row.percentage}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bộ lọc nhanh theo sao & có ảnh */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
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

      {/* Form đánh giá trực tiếp nếu khách đã mua hàng và chưa đánh giá */}
      {user?.user_id &&
        reviewEligibility?.can_review &&
        reviewEligibility.order_item_id && (
          <InlineProductReviewForm
            orderItemId={reviewEligibility.order_item_id}
            onSuccess={async () => {
              await Promise.all([
                fetchReviewEligibility(productId),
                loadReviews(),
              ]);
            }}
          />
        )}

      {/* Bộ lọc trạng thái chỉ dành cho Admin / Staff */}
      {isPrivileged && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-xs">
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

      {/* Nội dung danh sách (gạch ngang phân tầng, không đóng khung vuông bên trong) */}
      <div className="mt-2">
        {isLoading ? (
          <div className="divide-y divide-surface-border animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="py-5">
                <div className="h-4 w-32 rounded bg-surface-hover" />
                <div className="mt-2 h-3 w-24 rounded bg-surface-hover" />
                <div className="mt-3 h-12 w-full rounded bg-surface-hover" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="mt-4 rounded-xl border border-status-error/30 bg-status-error-bg p-4 text-sm text-status-error">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center text-sm text-text-sub">
            Chưa có đánh giá nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="divide-y divide-surface-border">
            {items.map((item) => (
              <article
                key={item.review_id}
                className={`py-5 first:pt-4 last:pb-2 ${
                  item.status === "HIDDEN" ? "bg-amber-500/5 px-2 -mx-2 rounded-lg" : ""
                }`}
              >
                {/* Avatar + Tên người đánh giá + Sao + Thời gian ngay bên dưới (chuẩn Shopee / TGDĐ) */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-surface-border bg-surface-hover flex items-center justify-center">
                      {item.reviewer_avatar ? (
                        <Image
                          src={item.reviewer_avatar}
                          alt={item.reviewer_name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <UserIcon className="h-5 w-5 text-text-muted" />
                      )}
                    </div>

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
                      <div className="mt-1 flex items-center gap-0.5">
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

                      {/* Thời gian đặt ngay dưới tên & sao */}
                      <p className="mt-1 text-xs text-text-muted">
                        {formatDate(item.created_at)}
                      </p>
                    </div>
                  </div>

                  {/* Nút chỉnh sửa 1 lần cho chính chủ đánh giá */}
                  {item.is_owner && item.can_edit && (
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 text-xs font-medium text-text-main transition-colors hover:border-primary hover:text-primary"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Chỉnh sửa
                    </button>
                  )}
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
                        onClick={() => openLightbox(item.images ?? [], idx)}
                        className="relative h-20 w-20 overflow-hidden rounded-lg border border-surface-border transition-transform hover:scale-105"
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
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.user_id && (
                        <Link
                          href={`/admin/users/${item.user_id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 font-medium text-text-main hover:border-primary hover:text-primary"
                        >
                          <UserIcon className="h-3.5 w-3.5" />
                          Xem khách hàng
                        </Link>
                      )}
                      {item.order_id && (
                        <Link
                          href={`/admin/orders?search=${encodeURIComponent(item.order_id)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 font-medium text-text-main hover:border-primary hover:text-primary"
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
            ))}
          </div>
        )}
      </div>

      {/* Phân trang */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2 border-t border-surface-border pt-4">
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

      {/* Modal chỉnh sửa đánh giá (1 lần) */}
      <ReviewFormModal
        isOpen={Boolean(editingReview)}
        onClose={() => setEditingReview(null)}
        orderItemId={editingReview?.order_item_id ?? 0}
        existingReview={editingReview}
        onSuccess={() => {
          loadReviews();
        }}
      />

      {/* Modal xem ảnh lớn có nút qua/về và phóng to/nhỏ */}
      <Modal
        isOpen={Boolean(lightboxState)}
        onClose={closeLightbox}
        title={
          lightboxState
            ? `Ảnh đánh giá (${lightboxState.index + 1}/${lightboxState.images.length})`
            : "Ảnh đánh giá"
        }
        maxWidth="2xl"
      >
        {lightboxState && (
          <div className="space-y-3">
            {/* Thanh công cụ phóng to / thu nhỏ */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() =>
                  setZoomScale((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
                }
                disabled={zoomScale <= 0.5}
                className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 text-xs font-medium text-text-main hover:bg-surface-hover disabled:opacity-40"
                title="Thu nhỏ"
              >
                <ZoomOut className="h-3.5 w-3.5" />
                Thu nhỏ
              </button>
              <span className="min-w-[48px] text-center text-xs font-semibold text-text-sub">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() =>
                  setZoomScale((z) => Math.min(3, Number((z + 0.25).toFixed(2))))
                }
                disabled={zoomScale >= 3}
                className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 text-xs font-medium text-text-main hover:bg-surface-hover disabled:opacity-40"
                title="Phóng to"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                Phóng to
              </button>
              {zoomScale !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoomScale(1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-bg px-2.5 py-1 text-xs font-medium text-text-sub hover:bg-surface-hover"
                  title="Mặc định 100%"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Khung ảnh + nút qua/về */}
            <div className="relative flex h-[60vh] w-full items-center justify-center overflow-auto rounded-xl bg-black/5">
              <div
                className="relative h-full w-full transition-transform duration-200"
                style={{ transform: `scale(${zoomScale})`, transformOrigin: "center" }}
              >
                <Image
                  src={lightboxState.images[lightboxState.index]}
                  alt={`Ảnh đánh giá ${lightboxState.index + 1}`}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>

              {lightboxState.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevImage}
                    aria-label="Ảnh trước"
                    className="absolute left-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow-md transition-transform hover:scale-105 hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextImage}
                    aria-label="Ảnh tiếp theo"
                    className="absolute right-3 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow-md transition-transform hover:scale-105 hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Thanh thumbnail bên dưới khi có nhiều ảnh */}
            {lightboxState.images.length > 1 && (
              <div className="flex items-center justify-center gap-2 pt-1">
                {lightboxState.images.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => openLightbox(lightboxState.images, idx)}
                    className={`relative h-14 w-14 overflow-hidden rounded-lg border-2 transition-all ${
                      idx === lightboxState.index
                        ? "border-primary scale-105"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={url}
                      alt={`Thumbnail ${idx + 1}`}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}
