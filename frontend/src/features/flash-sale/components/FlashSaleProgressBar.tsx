"use client";

import React from "react";

interface FlashSaleProgressBarProps {
  sold: number;
  total: number;
}

export const FlashSaleProgressBar: React.FC<FlashSaleProgressBarProps> = ({
  sold,
  total,
}) => {
  const safeTotal = Math.max(1, total);
  const pct = Math.min(100, Math.round((sold / safeTotal) * 100));
  const isSoldOut = sold >= total;
  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={isSoldOut ? "font-medium text-status-error" : "font-medium text-text-sub"}>
          {isSoldOut ? "Hết suất" : `${sold}/${total} đã bán`}
        </span>
        {!isSoldOut && <span className="text-text-muted">Còn {Math.max(0, total - sold)}</span>}
      </div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover"
        role="progressbar"
        aria-label={`Đã bán ${sold} trên tổng ${total} sản phẩm`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(sold, total)}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${isSoldOut ? "bg-status-error" : "bg-primary"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
