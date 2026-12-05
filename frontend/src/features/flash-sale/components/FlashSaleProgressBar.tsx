"use client";

import React from "react";
import { Flame } from "lucide-react";

interface FlashSaleProgressBarProps {
  sold: number;
  total: number;
  className?: string;
}

export const FlashSaleProgressBar: React.FC<FlashSaleProgressBarProps> = ({
  sold,
  total,
  className = "",
}) => {
  const safeTotal = Math.max(1, total);
  const pct = Math.min(100, Math.round((sold / safeTotal) * 100));
  const isSoldOut = sold >= total;

  return (
    <div
      role="progressbar"
      aria-label={`Đã bán ${sold} trên ${total} suất Flash Sale`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(sold, total)}
      className={`relative flex h-6 w-full items-center justify-center overflow-hidden rounded-full ${
        isSoldOut ? "bg-status-error-bg" : "bg-primary-light"
      } ${className}`}
    >
      {/* Thanh tiến độ chạy nền */}
      <div
        className={`absolute inset-y-0 left-0 transition-[width] duration-300 ${
          isSoldOut
            ? "bg-status-error/25"
            : "bg-gradient-to-r from-primary-light via-primary/40 to-primary"
        }`}
        style={{ width: `${pct}%` }}
      />

      {/* Icon ngọn lửa góc trái */}
      <Flame
        className={`absolute left-1.5 z-10 h-3.5 w-3.5 ${
          isSoldOut
            ? "fill-status-error text-status-error"
            : "fill-primary text-primary"
        }`}
      />

      {/* Chữ hiển thị số suất căn giữa */}
      <span
        className={`relative z-10 text-xs font-semibold ${
          isSoldOut ? "text-status-error" : "text-text-main"
        }`}
      >
        {isSoldOut ? "Hết suất" : `${sold}/${total} Suất`}
      </span>
    </div>
  );
};