"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useReviewStore } from "../stores";
import type { ReviewResponse } from "../types";

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

interface ReviewFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderItemId: number;
  productName?: string;
  existingReview?: ReviewResponse | null;
  onSuccess?: (review: ReviewResponse) => void;
}

export function ReviewFormModal({
  isOpen,
  onClose,
  orderItemId,
  productName,
  existingReview = null,
  onSuccess,
}: ReviewFormModalProps) {
  const isEditMode = Boolean(existingReview);
  const { createReview, updateReview, isSubmitting } = useReviewStore();

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>("");
  const [keptUrls, setKeptUrls] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    // Reset form state when the modal opens with a different review.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (existingReview) {
      setRating(existingReview.rating);
      setComment(existingReview.comment ?? "");
      setKeptUrls(existingReview.images ?? []);
      setNewFiles([]);
    } else {
      setRating(5);
      setComment("");
      setKeptUrls([]);
      setNewFiles([]);
    }
    setHoverRating(0);
    setErrorMsg(null);
    setUploadProgress(null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isOpen, existingReview]);

  const previewUrls = useMemo(() => {
    return newFiles.map((file) => URL.createObjectURL(file));
  }, [newFiles]);

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const totalImagesCount = keptUrls.length + newFiles.length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    if (keptUrls.length + newFiles.length + selected.length > MAX_IMAGES) {
      setErrorMsg(`Tối đa ${MAX_IMAGES} ảnh cho mỗi đánh giá.`);
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
        setErrorMsg(
          `File "${file.name}" không hợp lệ. Chỉ chấp nhận jpg, jpeg, png, webp.`
        );
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setErrorMsg(`File "${file.name}" vượt quá dung lượng tối đa 5MB.`);
        return;
      }
    }

    setErrorMsg(null);
    setNewFiles((prev) => [...prev, ...selected]);
  };

  const handleRemoveKeptUrl = (urlToRemove: string) => {
    setKeptUrls((prev) => prev.filter((u) => u !== urlToRemove));
  };

  const handleRemoveNewFile = (index: number) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      setErrorMsg("Vui lòng chọn số sao từ 1 đến 5.");
      return;
    }
    if (comment.length > 500) {
      setErrorMsg("Nội dung bình luận tối đa 500 ký tự.");
      return;
    }
    if (totalImagesCount > MAX_IMAGES) {
      setErrorMsg(`Tổng số ảnh tối đa là ${MAX_IMAGES} ảnh.`);
      return;
    }

    setErrorMsg(null);
    setUploadProgress(newFiles.length > 0 ? 0 : null);
    try {
      let result: ReviewResponse | null = null;
      const reportUploadProgress = (percent: number) => setUploadProgress(percent);
      if (isEditMode && existingReview) {
        result = await updateReview(existingReview.review_id, {
          rating,
          comment: comment.trim(),
          keep_image_urls: keptUrls,
          new_images: newFiles,
        }, reportUploadProgress);
      } else {
        result = await createReview({
          order_item_id: orderItemId,
          rating,
          comment: comment.trim() || undefined,
          images: newFiles,
        }, reportUploadProgress);
      }

      if (result) {
        onSuccess?.(result);
        onClose();
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Đã có lỗi xảy ra, vui lòng thử lại."
      );
    }
  };

  const displayRating = hoverRating || rating;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? "Chỉnh sửa đánh giá" : "Đánh giá sản phẩm"}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {productName && (
          <div className="rounded-xl border border-surface-border bg-surface-bg/50 px-3.5 py-2.5 text-sm font-medium text-text-main">
            {productName}
          </div>
        )}

        {/* Chọn số sao */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-sub">
            Mức độ hài lòng <span className="text-status-error">*</span>
          </label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                className="p-1 transition-transform hover:scale-110"
                aria-label={`${star} sao`}
              >
                <Star
                  className={`h-7 w-7 ${
                    star <= displayRating
                      ? "fill-amber-400 text-amber-400"
                      : "text-text-disabled"
                  }`}
                />
              </button>
            ))}
            <span className="ml-2 text-sm font-medium text-text-sub">
              {displayRating}/5 sao
            </span>
          </div>
        </div>

        {/* Bình luận */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-text-sub">
              Nhận xét của bạn
            </label>
            <span className="text-xs text-text-muted">{comment.length}/500</span>
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            rows={4}
            placeholder="Chia sẻ trải nghiệm sử dụng sản phẩm của bạn..."
            className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-muted focus:border-primary focus:outline-none"
          />
        </div>

        {/* Quản lý ảnh */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-text-sub">
              Hình ảnh đính kèm ({totalImagesCount}/{MAX_IMAGES})
            </label>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {keptUrls.map((url) => (
              <div
                key={url}
                className="relative h-20 w-20 overflow-hidden rounded-xl border border-surface-border bg-surface-bg"
              >
                <Image
                  src={url}
                  alt="Ảnh đánh giá cũ"
                  fill
                  unoptimized
                  className="object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveKeptUrl(url)}
                  className="absolute right-1 top-1 rounded-full bg-black/65 p-1 text-white hover:bg-black"
                  title="Gỡ ảnh này"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {previewUrls.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative h-20 w-20 overflow-hidden rounded-xl border border-primary/40 bg-surface-bg"
              >
                <Image
                  src={url}
                  alt={`Ảnh mới ${idx + 1}`}
                  fill
                  unoptimized
                  className="object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveNewFile(idx)}
                  className="absolute right-1 top-1 rounded-full bg-black/65 p-1 text-white hover:bg-black"
                  title="Gỡ ảnh này"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {totalImagesCount < MAX_IMAGES && (
              <label className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-surface-border bg-surface-bg/60 text-xs text-text-sub transition-colors hover:border-primary hover:text-primary">
                <ImagePlus className="mb-1 h-5 w-5" />
                <span>Thêm ảnh</span>
                <input
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  multiple
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {isEditMode && (
          <p className="text-xs text-amber-600 dark:text-amber-400">
            Lưu ý: Mỗi đánh giá chỉ được phép chỉnh sửa tối đa 1 lần.
          </p>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-status-error/30 bg-status-error-bg px-3 py-2 text-xs text-status-error">
            {errorMsg}
          </div>
        )}

        {isSubmitting && (
          <div className="space-y-2" role="status" aria-live="polite">
            <div className="flex items-center gap-2 text-xs text-text-sub">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" aria-hidden="true" />
              <span>
                {uploadProgress === null
                  ? "Đang gửi và lưu đánh giá..."
                  : uploadProgress < 100
                    ? `Đang tải ảnh lên... ${uploadProgress}%`
                    : "Đã gửi ảnh. Đang xử lý và lưu đánh giá..."}
              </span>
            </div>
            {uploadProgress !== null && uploadProgress < 100 && (
              <div
                role="progressbar"
                aria-label="Tiến độ tải ảnh đánh giá"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={uploadProgress}
                className="h-1.5 overflow-hidden rounded-full bg-surface-hover"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 border-t border-surface-border pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-surface-border px-4 py-2 text-sm font-medium text-text-sub hover:bg-surface-hover disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-medium text-primary-contrast hover:bg-primary-hover disabled:opacity-50"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSubmitting
              ? uploadProgress !== null && uploadProgress < 100
                ? `Đang tải ${uploadProgress}%`
                : "Đang lưu..."
              : isEditMode
                ? "Lưu thay đổi"
                : "Gửi đánh giá"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
