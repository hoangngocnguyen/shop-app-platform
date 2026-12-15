"use client";

import React from "react";
import type { StockReceiptStatus } from "../types";

interface StockReceiptStatusBadgeProps {
  status: StockReceiptStatus;
}

const STATUS_CONFIG: Record<
  StockReceiptStatus,
  { label: string; className: string }
> = {
  DRAFT: {
    label: "Nháp",
    className: "bg-amber-50 text-amber-700",
  },
  COMPLETED: {
    label: "Hoàn thành",
    className: "bg-emerald-50 text-emerald-700",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-rose-50 text-rose-700",
  },
};

export const StockReceiptStatusBadge: React.FC<StockReceiptStatusBadgeProps> = ({
  status,
}) => {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.DRAFT;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
};
