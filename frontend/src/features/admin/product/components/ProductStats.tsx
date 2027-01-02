"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Package, XCircle } from "lucide-react";
import { PaginatedProductResponse, ProductStockStatsResponse, StockStatus } from "../types";

interface ProductStatsProps {
  data: PaginatedProductResponse | null;
  stockStats?: ProductStockStatsResponse | null;
  activeStockStatus?: StockStatus;
  onSelectStockStatus?: (status: StockStatus) => void;
}

export const ProductStats: React.FC<ProductStatsProps> = ({
  data,
  stockStats,
  activeStockStatus = "all",
  onSelectStockStatus,
}) => {
  const items = data?.items ?? [];
  const totalProducts = stockStats?.total_products ?? data?.total ?? 0;

  const inStockCount =
    stockStats?.in_stock ?? items.filter((p) => p.quantity > 5).length;
  const lowStockCount =
    stockStats?.low_stock ??
    items.filter((p) => p.quantity > 0 && p.quantity <= 5).length;
  const outOfStockCount =
    stockStats?.out_of_stock ?? items.filter((p) => p.quantity === 0).length;

  const statCards = [
    {
      id: "all" as StockStatus,
      label: "Tổng sản phẩm",
      value: totalProducts,
      valueClass: "text-text-main",
      icon: Package,
      iconClass: "bg-primary-light text-primary",
    },
    {
      id: "in_stock" as StockStatus,
      label: "Tồn kho an toàn",
      value: inStockCount,
      valueClass: "text-text-main",
      icon: CheckCircle2,
      iconClass: "bg-status-success-bg text-status-success",
    },
    {
      id: "low_stock" as StockStatus,
      label: "Sắp hết hàng",
      value: lowStockCount,
      valueClass: "text-accent-hover",
      icon: AlertTriangle,
      iconClass: "bg-status-warning-bg text-accent-hover",
    },
    {
      id: "out_of_stock" as StockStatus,
      label: "Hết hàng",
      value: outOfStockCount,
      valueClass: "text-status-error",
      icon: XCircle,
      iconClass: "bg-status-error-bg text-status-error",
    },
  ];

  return (
    <section
      aria-label="Thống kê tồn kho sản phẩm"
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {statCards.map(({ id, label, value, valueClass, icon: Icon, iconClass }) => {
        const isActive = activeStockStatus === id;

        const handleClick = () => {
          if (!onSelectStockStatus) return;
          if (id === "all" || isActive) {
            onSelectStockStatus("all");
          } else {
            onSelectStockStatus(id);
          }
        };

        return (
          <button
            key={id}
            type="button"
            onClick={handleClick}
            aria-pressed={isActive}
            className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border p-3.5 text-left shadow-xs transition-all sm:px-4 sm:py-3.5 ${
              isActive
                ? "border-primary bg-primary-light/20 ring-2 ring-primary/15"
                : "border-surface-border bg-surface-card hover:border-primary/30 hover:bg-surface-hover/40"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-text-sub">
                {label}
              </p>
              <p
                className={`mt-1.5 text-xl font-bold leading-none sm:text-2xl ${valueClass}`}
              >
                {value.toLocaleString("vi-VN")}
              </p>
            </div>
            <div
              className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
            >
              <Icon className="size-4" aria-hidden="true" />
            </div>
          </button>
        );
      })}
    </section>
  );
};