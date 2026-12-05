"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Zap } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { flashSaleApi } from "../api";
import type { ActiveFlashSaleResponse } from "../types";
import { CountdownTimer } from "./CountdownTimer";
import { FlashSaleProductCard } from "./FlashSaleProductCard";

export const HomeFlashSaleSection: React.FC = () => {
  const [data, setData] = useState<ActiveFlashSaleResponse | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel({
    align: "start",
    containScroll: "trimSnaps",
    dragFree: true,
    slidesToScroll: 1,
  });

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

  useEffect(() => {
    if (!emblaApi) return;

    const updateButtons = () => {
      setCanScrollPrev(emblaApi.canScrollPrev());
      setCanScrollNext(emblaApi.canScrollNext());
    };

    updateButtons();
    emblaApi.on("select", updateButtons);
    emblaApi.on("reInit", updateButtons);
    return () => {
      emblaApi.off("select", updateButtons);
      emblaApi.off("reInit", updateButtons);
    };
  }, [emblaApi, data]);

  if (!isLoaded || !data) return null;

  const activeSlot = data.active_slots[0];
  const upcomingSlot = data.upcoming_slots[0];
  const displaySlot = activeSlot ?? upcomingSlot;

  if (!displaySlot || displaySlot.items.length === 0) return null;

  const isUpcoming = !activeSlot;
  const targetTime = isUpcoming ? displaySlot.start_at : displaySlot.end_at;
  const hasOverflow = canScrollPrev || canScrollNext;

  return (
    <section className="my-6 overflow-hidden rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50/70 via-surface-card to-orange-50/50 p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <Zap aria-hidden="true" className="h-[18px] w-[18px] fill-current" />
            </span>
            <h2 className="text-lg font-bold tracking-tight text-text-main sm:text-xl">
              Flash Sale
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-text-sub sm:text-sm">
            <span>{isUpcoming ? "Bắt đầu sau" : "Kết thúc sau"}</span>
            <CountdownTimer
              targetTime={targetTime}
              serverTime={data.server_time}
              onExpire={loadFlashSale}
              size="sm"
              variant="rose"
            />
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {hasOverflow && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Xem sản phẩm trước"
                onClick={() => emblaApi?.scrollPrev()}
                disabled={!canScrollPrev}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-surface-border bg-surface-card text-text-main transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Xem sản phẩm tiếp theo"
                onClick={() => emblaApi?.scrollNext()}
                disabled={!canScrollNext}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-surface-border bg-surface-card text-text-main transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronRight aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
          )}

          <Link
            href={ROUTES.FLASH_SALE}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 sm:text-sm"
          >
            <span>Xem tất cả</span>
            <ChevronRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="-mx-1 px-1">
        <div
          ref={emblaRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Sản phẩm Flash Sale"
          className="touch-pan-y overflow-hidden"
        >
          <div className="-ml-3 flex cursor-grab active:cursor-grabbing sm:-ml-4">
            {displaySlot.items.map((item, index) => (
              <div
                key={item.flash_sale_item_id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${index + 1} trên ${displaySlot.items.length}`}
                className="min-w-0 flex-[0_0_48%] pl-3 sm:flex-[0_0_32%] sm:pl-4 md:flex-[0_0_25%] lg:flex-[0_0_20%] xl:flex-[0_0_17%]"
              >
                <FlashSaleProductCard item={item} isUpcoming={isUpcoming} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
