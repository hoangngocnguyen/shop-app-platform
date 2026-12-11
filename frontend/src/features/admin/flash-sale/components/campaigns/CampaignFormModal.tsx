"use client";

import React, { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Loader2, Plus, Calendar } from "lucide-react";
import {
  flashSaleCampaignSchema,
  type FlashSaleCampaignFormValues,
} from "@/features/flash-sale/schemas/flash-sale-schema";
import type { FlashSaleCampaignResponse } from "@/features/flash-sale/types";
import { toLocalDateTimeInput } from "@/features/flash-sale/utils/flashSaleFormat";
import { FLASH_SALE_ADMIN_COPY } from "@/features/admin/flash-sale/constants/adminCopy";

interface CampaignFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: FlashSaleCampaignFormValues, bannerFile: File | null) => Promise<void> | void;
  initialCampaign?: FlashSaleCampaignResponse | null;
  scheduleLocked?: boolean;
}

const DEFAULT_VALUES: FlashSaleCampaignFormValues = {
  name: "",
  description: "",
  start_at: "",
  end_at: "",
  is_active: true,
};

export const CampaignFormModal: React.FC<CampaignFormModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  initialCampaign = null,
  scheduleLocked = false,
}) => {
  const [banner, setBanner] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const handleBannerChange = (file: File | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const url = file ? URL.createObjectURL(file) : null;
    previewRef.current = url;
    setBanner(file);
    setPreviewUrl(url);
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof flashSaleCampaignSchema>, unknown, FlashSaleCampaignFormValues>({
    resolver: zodResolver(flashSaleCampaignSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!isOpen) return;
    reset(initialCampaign ? {
      name: initialCampaign.name,
      description: initialCampaign.description ?? "",
      start_at: toLocalDateTimeInput(initialCampaign.start_at),
      end_at: toLocalDateTimeInput(initialCampaign.end_at),
      is_active: initialCampaign.is_active,
    } : DEFAULT_VALUES);
  }, [initialCampaign, isOpen, reset]);

  if (!isOpen) return null;

  const handleCloseModal = () => {
    if (isSubmitting) return;
    reset(DEFAULT_VALUES);
    handleBannerChange(null);
    onClose();
  };

  const onSubmit = async (data: FlashSaleCampaignFormValues) => {
    await onConfirm(data, banner);
    reset(DEFAULT_VALUES);
    handleBannerChange(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={handleCloseModal}
    >
      <div
        className="relative bg-surface-card border border-surface-border w-full max-w-lg rounded-3xl shadow-brand-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-surface-border">
          <h3 className="text-lg font-bold text-text-main flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            <span>{initialCampaign ? "Chỉnh sửa chiến dịch" : "Tạo chiến dịch Flash Sale mới"}</span>
          </h3>
          <button
            type="button"
            onClick={handleCloseModal}
            className="p-1.5 text-text-muted hover:text-text-main rounded-xl hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 overflow-y-auto space-y-4 flex-1">
          <div>
            <label className="block text-xs font-semibold text-text-sub mb-1">Tên chiến dịch *</label>
            <input
              type="text"
              {...register("name")}
              placeholder="VD: Flash Sale Cuối Tuần"
              className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs"
            />
            {errors.name && (
              <p className="text-[11px] text-status-error font-medium mt-1">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-sub mb-1">Mô tả chiến dịch</label>
            <textarea
              {...register("description")}
              rows={2}
              placeholder="Nhập mô tả ngắn..."
              className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-text-sub mb-1">
                Thời gian bắt đầu *
              </label>
              {scheduleLocked ? (
                <>
                  <input type="hidden" {...register("start_at")} />
                  <input
                    type="datetime-local"
                    value={initialCampaign ? toLocalDateTimeInput(initialCampaign.start_at) : ""}
                    disabled
                    aria-label="Thời gian bắt đầu không thể thay đổi sau khi có đơn"
                    className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </>
              ) : (
                <input
                  type="datetime-local"
                  {...register("start_at")}
                  className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs"
                />
              )}
              {errors.start_at && (
                <p className="text-[11px] text-status-error font-medium mt-1">
                  {errors.start_at.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-sub mb-1">
                Thời gian kết thúc *
              </label>
              {scheduleLocked ? (
                <>
                  <input type="hidden" {...register("end_at")} />
                  <input
                    type="datetime-local"
                    value={initialCampaign ? toLocalDateTimeInput(initialCampaign.end_at) : ""}
                    disabled
                    aria-label="Thời gian kết thúc không thể thay đổi sau khi có đơn"
                    className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </>
              ) : (
                <input
                  type="datetime-local"
                  {...register("end_at")}
                  className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs"
                />
              )}
              {errors.end_at && (
                <p className="text-[11px] text-status-error font-medium mt-1">
                  {errors.end_at.message}
                </p>
              )}
            </div>
          </div>
          {scheduleLocked && (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
              Chiến dịch đã phát sinh đơn. Không thể thay đổi thời gian để giữ nguyên lịch sử đơn hàng.
            </p>
          )}

          <div>
            <label className="block text-xs font-semibold text-text-sub mb-1">Banner chiến dịch</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleBannerChange(e.target.files?.[0] ?? null)}
              className="w-full text-xs text-text-sub file:mr-3 file:rounded-xl file:border-0 file:bg-primary-light file:px-3.5 file:py-2 file:text-xs file:font-semibold file:text-primary file:cursor-pointer"
            />
            {(previewUrl || initialCampaign?.banner_url) && (
              <div className="mt-3 overflow-hidden rounded-xl border border-surface-border bg-surface-bg">
                <div className="relative aspect-[16/6] w-full">
                  <img
                    src={previewUrl ?? initialCampaign?.banner_url ?? ""}
                    alt={previewUrl ? "Xem trước banner mới" : "Banner hiện tại của chiến dịch"}
                    className="h-full w-full object-cover"
                  />
                </div>
                <p className="px-3 py-2 text-xs text-text-muted">
                  {previewUrl ? "Xem trước banner mới" : "Banner hiện tại · chọn ảnh mới để thay thế"}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="is_active_campaign"
              {...register("is_active")}
              className="w-4 h-4 rounded text-primary border-surface-border focus:ring-primary"
            />
            <label
              htmlFor="is_active_campaign"
              className="text-xs font-medium text-text-main select-none cursor-pointer"
            >
              {initialCampaign
                ? FLASH_SALE_ADMIN_COPY.form.campaignActive
                : FLASH_SALE_ADMIN_COPY.form.campaignEnableNow}
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-surface-border">
            <button
              type="button"
              onClick={handleCloseModal}
              disabled={isSubmitting}
              className="px-4 py-2.5 text-xs font-semibold text-text-sub bg-surface-bg hover:bg-surface-hover border border-surface-border rounded-xl transition-all cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-4.5 py-2.5 text-xs font-semibold bg-primary text-primary-contrast rounded-xl hover:bg-primary-hover shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang tạo...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{initialCampaign ? "Lưu thay đổi" : "Tạo chiến dịch"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
