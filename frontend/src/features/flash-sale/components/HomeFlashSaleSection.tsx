"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Zap } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { flashSaleApi } from "../api";
import type { ActiveFlashSaleResponse } from "../types";
import { CountdownTimer } from "./CountdownTimer";
import { FlashSaleProductCard } from "./FlashSaleProductCard";

export const HomeFlashSaleSection: React.FC = () => {
  const [data, setData] = useState<ActiveFlashSaleResponse | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const loadFlashSale = useCallback(async () => {
    try {
      const res = await flashSaleApi.getActiveFlashSales();
      setData(res);
    } catch {
      setData(null);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    flashSaleApi
      .getActiveFlashSales()
      .then((res) => {
        if (active) setData(res);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!isLoaded || !data) return null;

  const activeSlot = data.active_slots[0];
  const upcomingSlot = data.upcoming_slots[0];
  const displaySlot = activeSlot ?? upcomingSlot;

  if (!displaySlot || displaySlot.items.length === 0) return null;

  const isUpcoming = !activeSlot;
  const targetTime = isUpcoming ? displaySlot.start_at : displaySlot.end_at;

  return (
    <section className="my-6 rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/80 via-surface-card to-orange-50/70 p-4 sm:p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-600 px-3 py-1.5 text-white shadow-xs">
            <Zap className="w-4 h-4 fill-current animate-pulse" />
            <span className="text-sm sm:text-base font-extrabold tracking-wide uppercase">
              Flash Sale
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-text-sub">
            <span>{isUpcoming ? "Bắt đầu sau:" : "Kết thúc sau:"}</span>
            <CountdownTimer
              targetTime={targetTime}
              serverTime={data.server_time}
              onExpire={loadFlashSale}
              size="sm"
            />
          </div>
        </div>

        <Link
          href={ROUTES.FLASH_SALE}
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-rose-600 hover:text-rose-700 transition-colors"
        >
          <span>Xem tất cả</span>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {displaySlot.items.slice(0, 6).map((item) => (
          <FlashSaleProductCard
            key={item.flash_sale_item_id}
            item={item}
            isUpcoming={isUpcoming}
          />
        ))}
      </div>
    </section>
  );
};
