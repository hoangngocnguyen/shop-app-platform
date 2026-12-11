"use client";

import React from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { StockReceiptStatus } from "../types";

interface StockReceiptStatusBadgeProps {
  status: StockReceiptStatus;
}

const STATUS_CONFIG: Record<
  StockReceiptStatus,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  DRAFT: {
    label: "Nháp",
    className:
      "bg-amber-500/10 text-amber-600 border-amber-500/25 dark:text-amber-400",
    icon: Clock,
  },
  COMPLETED: {
    label: "Hoàn thành",
    className:
      "bg-emerald-500/10 text-emerald-600 border-emerald-500/25 dark:text-emerald-400",
    icon: CheckCircle2,
  },
  CANCELLED: {
    label: "Đã hủy",
    className:
      "bg-rose-500/10 text-rose-600 border-rose-500/25 dark:text-rose-400",
    icon: XCircle,
  },
};

export const StockReceiptStatusBadge: React.FC<StockReceiptStatusBadgeProps> = ({
  status,
}) => {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.DRAFT;
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.className}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{cfg.label}</span>
    </span>
  );
};
