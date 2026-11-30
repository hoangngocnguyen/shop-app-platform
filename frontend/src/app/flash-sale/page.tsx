"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Zap } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { EmptyState } from "@/components/ui";
import { flashSaleApi } from "@/features/flash-sale/api";
import {
  CountdownTimer,
  FlashSaleProductCard,
} from "@/features/flash-sale/components";
import type { ActiveFlashSaleResponse } from "@/features/flash-sale/types";

export default function FlashSalePage() {
  const [data, setData] = useState<ActiveFlashSaleResponse | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await flashSaleApi.getActiveFlashSales();
      setData(res);
      const allSlots = [...res.active_slots, ...res.upcoming_slots];
      if (allSlots.length > 0) {
        setSelectedSlotId((prev) =>
          prev && allSlots.some((s) => s.slot_id === prev)
            ? prev
            : allSlots[0].slot_id
        );
      } else {
        setSelectedSlotId(null);
      }
    } catch {
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    flashSaleApi
      .getActiveFlashSales()
      .then((res) => {
        if (!active) return;
        setData(res);
        const allSlots = [...res.active_slots, ...res.upcoming_slots];
        setSelectedSlotId((prev) =>
          allSlots.length === 0
            ? null
            : prev && allSlots.some((s) => s.slot_id === prev)
            ? prev
            : allSlots[0].slot_id
        );
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allSlots = useMemo(
    () => (data ? [...data.active_slots, ...data.upcoming_slots] : []),
    [data]
  );

  const currentSlot = useMemo(
    () => allSlots.find((s) => s.slot_id === selectedSlotId) ?? allSlots[0] ?? null,
    [allSlots, selectedSlotId]
  );

  const formatTimeLabel = (iso: string) =>
    new Date(iso).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-between">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <div className="rounded-2xl bg-gradient-to-r from-orange-500 via-rose-600 to-pink-600 p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider mb-2">
                <Zap className="w-4 h-4 fill-current" />
                <span>Săn Deal Giới Hạn</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Flash Sale Giá Sốc
              </h1>
              <p className="mt-1 text-sm text-white/90">
                Số lượng có hạn theo từng khung giờ — Nhanh tay đặt ngay kẻo lỡ!
              </p>
            </div>

            {currentSlot && data && (
              <div className="rounded-xl bg-white/95 px-4 py-3 text-neutral-900 shadow-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-600 mb-1">
                  {currentSlot.status === "UPCOMING"
                    ? "Khung giờ bắt đầu sau"
                    : "Khung giờ kết thúc sau"}
                </div>
                <CountdownTimer
                  targetTime={
                    currentSlot.status === "UPCOMING"
                      ? currentSlot.start_at
                      : currentSlot.end_at
                  }
                  serverTime={data.server_time}
                  onExpire={loadData}
                />
              </div>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="h-72 rounded-2xl bg-surface-card border border-surface-border animate-pulse"
              />
            ))}
          </div>
        ) : allSlots.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="Hiện chưa có khung giờ Flash Sale nào"
            description="Hãy quay lại vào các khung giờ vàng hoặc dịp cuối tuần để săn deal nhé!"
          />
        ) : (
          <>
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
              {allSlots.map((slot) => {
                const isSelected = currentSlot?.slot_id === slot.slot_id;
                const isUpcoming = slot.status === "UPCOMING";
                return (
                  <button
                    key={slot.slot_id}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.slot_id)}
                    className={`shrink-0 rounded-xl border px-4 py-2.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-rose-600 bg-rose-600 text-white shadow-sm"
                        : "border-surface-border bg-surface-card text-text-main hover:border-rose-300"
                    }`}
                  >
                    <div className="text-sm font-bold">
                      {slot.title || `${formatTimeLabel(slot.start_at)} - ${formatTimeLabel(slot.end_at)}`}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        isSelected ? "text-white/90" : "text-text-sub"
                      }`}
                    >
                      {isUpcoming ? "Sắp diễn ra" : "Đang diễn ra"}
                    </div>
                  </button>
                );
              })}
            </div>

            {currentSlot && currentSlot.items.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {currentSlot.items.map((item) => (
                  <FlashSaleProductCard
                    key={item.flash_sale_item_id}
                    item={item}
                    isUpcoming={currentSlot.status === "UPCOMING"}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Zap}
                title="Khung giờ này chưa có sản phẩm"
                description="Vui lòng chọn khung giờ khác."
              />
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
