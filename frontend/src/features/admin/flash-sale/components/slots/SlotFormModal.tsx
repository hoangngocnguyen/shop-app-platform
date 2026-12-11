"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Loader2, Plus, Clock } from "lucide-react";
import {
  flashSaleSlotSchema,
  type FlashSaleSlotFormValues,
} from "@/features/flash-sale/schemas/flash-sale-schema";
import type { FlashSaleSlotResponse } from "@/features/flash-sale/types";
import { toLocalDateTimeInput } from "@/features/flash-sale/utils/flashSaleFormat";
import { FLASH_SALE_ADMIN_COPY } from "@/features/admin/flash-sale/constants/adminCopy";

interface SlotFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: FlashSaleSlotFormValues) => Promise<void> | void;
  initialSlot?: FlashSaleSlotResponse | null;
}

export const SlotFormModal: React.FC<SlotFormModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  initialSlot = null,
}) => {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof flashSaleSlotSchema>, unknown, FlashSaleSlotFormValues>({
    resolver: zodResolver(flashSaleSlotSchema),
    defaultValues: {
      title: "",
      start_at: "",
      end_at: "",
      is_active: true,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    reset(initialSlot ? { title: initialSlot.title ?? "", start_at: toLocalDateTimeInput(initialSlot.start_at), end_at: toLocalDateTimeInput(initialSlot.end_at), is_active: initialSlot.is_active } : { title: "", start_at: "", end_at: "", is_active: true });
  }, [initialSlot, isOpen, reset]);

  if (!isOpen) return null;

  const onSubmit = async (data: FlashSaleSlotFormValues) => {
    await onConfirm(data);
    reset();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative bg-surface-card border border-surface-border w-full max-w-md rounded-3xl shadow-brand-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-surface-border">
          <h3 className="text-lg font-bold text-text-main flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            <span>{initialSlot ? "Chỉnh sửa khung giờ" : "Thêm khung giờ mới"}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-text-muted hover:text-text-main rounded-xl hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 overflow-y-auto space-y-4 flex-1">
          <div>
            <label className="block text-xs font-semibold text-text-sub mb-1">Tiêu đề khung giờ (tùy chọn)</label>
            <input
              type="text"
              {...register("title")}
              placeholder="VD: Khung giờ vàng 00:00 - 02:00"
              className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-sub mb-1">Thời gian bắt đầu *</label>
            {initialSlot?.has_orders ? (
              <>
                <input type="hidden" {...register("start_at")} />
                <input type="datetime-local" value={toLocalDateTimeInput(initialSlot.start_at)} disabled aria-label="Thời gian bắt đầu không thể thay đổi sau khi có đơn" className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-60" />
              </>
            ) : (
              <input type="datetime-local" {...register("start_at")} className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs" />
            )}
            {errors.start_at && <p className="text-[11px] text-status-error font-medium mt-1">{errors.start_at.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-sub mb-1">Thời gian kết thúc *</label>
            {initialSlot?.has_orders ? (
              <>
                <input type="hidden" {...register("end_at")} />
                <input type="datetime-local" value={toLocalDateTimeInput(initialSlot.end_at)} disabled aria-label="Thời gian kết thúc không thể thay đổi sau khi có đơn" className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-60" />
              </>
            ) : (
              <input type="datetime-local" {...register("end_at")} className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-xs" />
            )}
            {errors.end_at && <p className="text-[11px] text-status-error font-medium mt-1">{errors.end_at.message}</p>}
          </div>
          {initialSlot?.has_orders && (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
              Sản phẩm trong khung giờ đã phát sinh đơn. Không thể thay đổi thời gian.
            </p>
          )}

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="is_active_slot"
              {...register("is_active")}
              className="w-4 h-4 rounded text-primary border-surface-border focus:ring-primary"
            />
            <label htmlFor="is_active_slot" className="text-xs font-medium text-text-main select-none cursor-pointer">
              {FLASH_SALE_ADMIN_COPY.form.slotEnableNow}
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-surface-border">
            <button
              type="button"
              onClick={onClose}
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
                  <span>Đang thêm...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>{initialSlot ? "Lưu thay đổi" : "Thêm khung giờ"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
