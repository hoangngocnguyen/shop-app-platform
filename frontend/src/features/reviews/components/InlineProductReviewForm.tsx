"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, Send, Star, Trash2 } from "lucide-react";
import { useReviewStore } from "../stores";

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

interface InlineProductReviewFormProps {
  orderItemId: number;
  onSuccess: () => void;
}

export function InlineProductReviewForm({
  orderItemId,
  onSuccess,
}: InlineProductReviewFormProps) {
  const { createReview, isSubmitting } = useReviewStore();

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [comment, setComment] = useState<string>("");
  const [files, setFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewUrls = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files]
  );

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (selected.length === 0) return;

    if (files.length + selected.length > MAX_IMAGES) {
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
    setFiles((prev) => [...prev, ...selected]);
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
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

    setErrorMsg(null);
    try {
      const created = await createReview({
        order_item_id: orderItemId,
        rating,
        comment: comment.trim() || undefined,
        images: files,
      });
      if (created) {
        onSuccess();
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể gửi đánh giá, vui lòng thử lại."
      );
    }
  };

  const displayRating = hoverRating || rating;

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 rounded-2xl border border-primary/25 bg-primary/5 p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-text-main">
            Bạn đã mua sản phẩm này — Hãy chia sẻ đánh giá của bạn
          </h3>
          <p className="text-xs text-text-sub">
            Đánh giá của bạn giúp những khách hàng khác lựa chọn chính xác hơn.
          </p>
        </div>

        {/* Chọn sao */}
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              onMouseEnter={() => setHoverRating(star)}
              onMouseLeave={() => setHoverRating(0)}
              className="p-0.5 transition-transform hover:scale-110"
              aria-label={`${star} sao`}
            >
              <Star
                className={`h-6 w-6 ${
                  star <= displayRating
                    ? "fill-amber-400 text-amber-400"
                    : "text-text-disabled"
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Bình luận */}
      <div>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={500}
          rows={3}
          placeholder="Nhập cảm nhận của bạn về chất lượng, đóng gói, trải nghiệm sử dụng..."
          className="w-full rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 text-sm text-text-main placeholder:text-text-muted focus:border-primary focus:outline-none"
        />
        <div className="mt-1 flex justify-end text-[11px] text-text-muted">
          {comment.length}/500
        </div>
      </div>

      {/* Ảnh + Nút gửi */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {previewUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative h-14 w-14 overflow-hidden rounded-lg border border-surface-border bg-surface-card"
            >
              <Image
                src={url}
                alt={`Ảnh đánh giá ${idx + 1}`}
                fill
                unoptimized
                className="object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemoveFile(idx)}
                className="absolute right-0.5 top-0.5 rounded-full bg-black/65 p-0.5 text-white hover:bg-black"
                title="Gỡ ảnh"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}

          {files.length < MAX_IMAGES && (
            <label className="inline-flex h-14 cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-surface-card px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/5">
              <ImagePlus className="h-4 w-4" />
              <span>Thêm ảnh ({files.length}/{MAX_IMAGES})</span>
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-contrast shadow-xs transition-colors hover:bg-primary-hover disabled:opacity-50"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          {isSubmitting ? "Đang gửi..." : "Gửi đánh giá"}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-status-error/30 bg-status-error-bg px-3 py-2 text-xs text-status-error">
          {errorMsg}
        </div>
      )}
    </form>
  );
}
