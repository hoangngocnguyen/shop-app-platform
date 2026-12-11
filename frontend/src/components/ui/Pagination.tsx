"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  currentPage: number;
  pageSize?: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  isLoading?: boolean;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  pageSize,
  totalItems,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  itemLabel = "mục",
  isLoading = false,
  className = "",
}) => {
  if (totalItems === 0) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const summaryText =
    pageSize !== undefined
      ? `${Math.min((currentPage - 1) * pageSize + 1, totalItems)}-${Math.min(
          currentPage * pageSize,
          totalItems,
        )} / ${totalItems} ${itemLabel}`
      : `Tổng ${totalItems} ${itemLabel}`;

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 py-3.5 px-4 select-none text-xs text-text-sub border-t border-surface-border bg-surface-card rounded-b-2xl ${className}`}
    >
      {/* Left: Số lượng dòng */}
      <div className="flex items-center gap-3">
        <span className="font-medium text-text-main">{summaryText}</span>

        {onPageSizeChange && pageSize !== undefined && (
          <div className="relative">
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              disabled={isLoading}
              aria-label="Số dòng mỗi trang"
              className="px-2.5 py-1 text-xs font-medium bg-surface-card border border-surface-border rounded-lg text-text-main outline-none hover:border-primary/50 focus:border-primary cursor-pointer disabled:opacity-50"
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option} dòng
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: < Trang 1 / 3 > */}
      <div className="flex items-center gap-1.5 border border-surface-border rounded-xl px-2 py-1 bg-surface-bg/50">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1 || isLoading}
          className="p-1 rounded-lg text-text-sub hover:text-primary hover:bg-surface-hover transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          title="Trang trước"
          aria-label="Trang trước"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="px-2 text-xs font-semibold text-text-main whitespace-nowrap">
          Trang {currentPage} / {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= safeTotalPages || isLoading}
          className="p-1 rounded-lg text-text-sub hover:text-primary hover:bg-surface-hover transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          title="Trang sau"
          aria-label="Trang sau"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
