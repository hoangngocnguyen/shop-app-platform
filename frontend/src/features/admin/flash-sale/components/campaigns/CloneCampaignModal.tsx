"use client";

import React, { useMemo, useState } from "react";
import { Copy, Loader2, X } from "lucide-react";
import type {
  FlashSaleCampaignClonePayload,
  FlashSaleCampaignDetailResponse,
} from "@/features/flash-sale/types";
import { formatPrice } from "@/lib/formatPrice";
import { toLocalDateTimeInput } from "@/features/flash-sale/utils/flashSaleFormat";

interface Props {
  campaign: FlashSaleCampaignDetailResponse | null;
  onClose: () => void;
  onConfirm: (payload: FlashSaleCampaignClonePayload) => Promise<void>;
}

const WEEK_IN_MS = 7 * 86_400_000;

export function CloneCampaignModal({ campaign, onClose, onConfirm }: Props) {
  if (!campaign) return null;

  return (
    <CloneCampaignForm
      key={campaign.campaign_id}
      campaign={campaign}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}

function CloneCampaignForm({
  campaign,
  onClose,
  onConfirm,
}: {
  campaign: FlashSaleCampaignDetailResponse;
  onClose: () => void;
  onConfirm: (payload: FlashSaleCampaignClonePayload) => Promise<void>;
}) {
  const [name, setName] = useState(`${campaign.name} (Bản sao)`);
  const [startAt, setStartAt] = useState(() =>
    toLocalDateTimeInput(
      new Date(new Date(campaign.start_at).getTime() + WEEK_IN_MS).toISOString(),
    ),
  );
  const [endAt, setEndAt] = useState(() =>
    toLocalDateTimeInput(
      new Date(new Date(campaign.end_at).getTime() + WEEK_IN_MS).toISOString(),
    ),
  );
  const [quantities, setQuantities] = useState<Record<number, number>>(() =>
    Object.fromEntries(
      campaign.slots.flatMap((slot) =>
        slot.items.map((item) => [item.flash_sale_item_id, item.flash_quantity]),
      ),
    ),
  );
  const [saving, setSaving] = useState(false);

  const shiftedSlots = useMemo(() => {
    if (!startAt) return [];
    const delta =
      new Date(startAt).getTime() - new Date(campaign.start_at).getTime();

    return campaign.slots.map((slot) => ({
      slot,
      start: new Date(new Date(slot.start_at).getTime() + delta),
      end: new Date(new Date(slot.end_at).getTime() + delta),
    }));
  }, [campaign, startAt]);

  const startMs = new Date(startAt).getTime();
  const endMs = new Date(endAt).getTime();

  const isScheduleValid =
    Number.isFinite(startMs) &&
    Number.isFinite(endMs) &&
    endMs > startMs &&
    shiftedSlots.every(
      (s) => s.start.getTime() >= startMs && s.end.getTime() <= endMs,
    );

  const isQuantityValid = campaign.slots.every((slot) =>
    slot.items.every((item) => {
      const val = quantities[item.flash_sale_item_id];
      return Number.isInteger(val) && val >= 1;
    }),
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isScheduleValid || !isQuantityValid) return;

    const delta = startMs - new Date(campaign.start_at).getTime();
    const payload: FlashSaleCampaignClonePayload = {
      name: name.trim(),
      description: campaign.description,
      start_at: new Date(startAt).toISOString(),
      end_at: new Date(endAt).toISOString(),
      slots: campaign.slots.map((slot) => ({
        title: slot.title,
        start_at: new Date(
          new Date(slot.start_at).getTime() + delta,
        ).toISOString(),
        end_at: new Date(new Date(slot.end_at).getTime() + delta).toISOString(),
        items: slot.items.map((item) => ({
          product_id: item.product_id,
          discount_percent:
            item.discount_percent ??
            Math.max(
              1,
              Math.min(
                99,
                Math.round(
                  (1 - Number(item.flash_price) / Number(item.original_price)) *
                    100,
                ),
              ),
            ),
          flash_quantity: quantities[item.flash_sale_item_id],
          limit_per_user: item.limit_per_user,
          allow_cod: item.allow_cod,
          sort_order: item.sort_order,
          is_active: false,
        })),
      })),
    };

    setSaving(true);
    try {
      await onConfirm(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xl"
      >
        {/* Header */}
        <header className="flex items-start justify-between gap-3 border-b border-surface-border bg-surface-bg/60 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-text-main">
              Nhân bản chiến dịch
            </h2>
            <p className="mt-0.5 text-xs text-text-sub">
              Kiểm tra lại lịch chạy và số lượng mở bán trước khi tạo bản nháp.
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng"
            disabled={saving}
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded-xl p-1.5 text-text-muted transition hover:bg-surface-hover hover:text-text-main disabled:opacity-50"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-main">
              Tên chiến dịch <span className="text-status-error">*</span>
            </label>
            <input
              required
              maxLength={255}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 text-sm text-text-main outline-none transition-colors focus:border-primary"
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-main">
                Thời gian bắt đầu <span className="text-status-error">*</span>
              </label>
              <input
                required
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="h-10 w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 text-sm text-text-main outline-none transition-colors focus:border-primary"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-main">
                Thời gian kết thúc <span className="text-status-error">*</span>
              </label>
              <input
                required
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="h-10 w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 text-sm text-text-main outline-none transition-colors focus:border-primary"
              />
            </div>
          </div>

          {!isScheduleValid && (
            <p
              role="alert"
              className="rounded-xl border border-status-error/30 bg-status-error-bg px-3.5 py-2.5 text-xs font-medium text-status-error"
            >
              Thời gian chiến dịch mới phải bao phủ toàn bộ các khung giờ sau
              khi dời lịch.
            </p>
          )}

          {/* Danh sách khung giờ & sản phẩm */}
          <div className="space-y-3">
            {campaign.slots.map((slot) => {
              const slotShift = shiftedSlots.find(
                (value) => value.slot.slot_id === slot.slot_id,
              );

              return (
                <section
                  key={slot.slot_id}
                  className="overflow-hidden rounded-xl border border-surface-border"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border bg-surface-bg/70 px-4 py-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-text-main">
                      {slot.title || "Khung giờ"}
                    </h3>
                    {slotShift && (
                      <span className="text-xs text-text-muted">
                        {slotShift.start.toLocaleString("vi-VN")} –{" "}
                        {slotShift.end.toLocaleString("vi-VN")}
                      </span>
                    )}
                  </div>

                  {slot.items.length > 0 ? (
                    <div className="divide-y divide-surface-border">
                      {slot.items.map((item) => (
                        <div
                          key={item.flash_sale_item_id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-text-main">
                              {item.product_name}
                            </p>
                            <p className="mt-0.5 text-xs text-text-muted">
                              Giá Flash Sale:{" "}
                              <span className="font-semibold text-price">
                                {formatPrice(item.flash_price)}
                              </span>{" "}
                              · Số lượng cũ: {item.flash_quantity}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <label
                              htmlFor={`clone-qty-${item.flash_sale_item_id}`}
                              className="text-xs font-medium text-text-sub"
                            >
                              Số lượng mới
                            </label>
                            <input
                              id={`clone-qty-${item.flash_sale_item_id}`}
                              type="number"
                              min={1}
                              required
                              value={quantities[item.flash_sale_item_id] ?? ""}
                              onChange={(e) =>
                                setQuantities((prev) => ({
                                  ...prev,
                                  [item.flash_sale_item_id]: Number(
                                    e.target.value,
                                  ),
                                }))
                              }
                              className="h-9 w-24 rounded-xl border border-surface-border bg-surface-bg px-2.5 text-right text-sm font-medium text-text-main outline-none transition-colors focus:border-primary"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="px-4 py-3 text-xs text-text-muted">
                      Chưa có sản phẩm trong khung giờ này.
                    </p>
                  )}
                </section>
              );
            })}
          </div>

          <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800">
            Số lượng mở bán sẽ được đối chiếu với tồn kho thực tế. Bản sao mới
            tạo sẽ ở trạng thái tắt để bạn kiểm tra lại trước khi bật.
          </p>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-end gap-2 border-t border-surface-border bg-surface-bg/40 px-5 py-3.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-10 cursor-pointer rounded-xl border border-surface-border bg-surface-card px-4 text-sm font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:opacity-50"
          >
            Hủy
          </button>

          <button
            type="submit"
            disabled={
              saving || !isScheduleValid || !isQuantityValid || !name.trim()
            }
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Copy className="size-4" aria-hidden="true" />
            )}
            <span>{saving ? "Đang tạo..." : "Tạo bản nháp"}</span>
          </button>
        </footer>
      </form>
    </div>
  );
}