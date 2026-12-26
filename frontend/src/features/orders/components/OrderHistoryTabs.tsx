"use client";

import { useEffect, useRef } from "react";
import type { OrderStatus } from "@/features/orders/types";
import { ORDER_STATUS_OPTIONS, getStatusLabel } from "@/features/orders/utils/orderStatus";

interface OrderHistoryTabsProps {
    activeStatus: OrderStatus | "ALL";
    onChange: (status: OrderStatus | "ALL") => void;
    counts?: Partial<Record<OrderStatus | "ALL", number>>;
}

export function OrderHistoryTabs({ activeStatus, onChange, counts }: OrderHistoryTabsProps) {
    const tabsScrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = tabsScrollRef.current;
        if (!container) return;

        const handleWheel = (event: WheelEvent) => {
            if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

            event.preventDefault();
            event.stopPropagation();

            const maxScrollLeft = container.scrollWidth - container.clientWidth;
            container.scrollLeft = Math.max(0, Math.min(maxScrollLeft, container.scrollLeft + event.deltaY));
        };

        container.addEventListener("wheel", handleWheel, { passive: false });
        return () => container.removeEventListener("wheel", handleWheel);
    }, []);

    const tabs: Array<{ value: OrderStatus | "ALL"; label: string }> = [
        { value: "ALL", label: "Tất cả" },
        ...ORDER_STATUS_OPTIONS.map((status) => ({ value: status, label: getStatusLabel(status) })),
    ];

    return (
        <div
            ref={tabsScrollRef}
            className="sticky top-0 z-20 overflow-x-auto scrollbar-none border-b border-surface-border bg-surface-card/95 backdrop-blur-xs"
        >
            <div className="flex min-w-max items-center gap-1 px-2">
                {tabs.map((tab) => {
                    const isActive = tab.value === activeStatus;
                    const count = counts?.[tab.value] ?? 0;

                    return (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => onChange(tab.value)}
                            className={[
                                "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-3.5 py-3 text-xs sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring-brand",
                                isActive
                                    ? "font-semibold text-primary"
                                    : "font-medium text-text-sub hover:text-primary",
                            ].join(" ")}
                        >
                            <span>{tab.label}</span>
                            {count > 0 && (
                                <span
                                    className={[
                                        "inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold leading-none tabular-nums transition-colors",
                                        isActive
                                            ? "bg-primary text-primary-contrast"
                                            : "bg-surface-hover text-text-sub",
                                    ].join(" ")}
                                >
                                    {count > 99 ? "99+" : count}
                                </span>
                            )}

                            {/* Thanh gạch chân active */}
                            {isActive && (
                                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}