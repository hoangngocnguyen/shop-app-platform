"use client";

import React from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  currentPage: number;
  pageSize: number;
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
  const startRecord = Math.min((currentPage - 1) * pageSize + 1, totalItems);
  const endRecord = Math.min(currentPage * pageSize, totalItems);

  return (
    <nav
      aria-label="Phân trang"
      className={`flex flex-wrap items-center justify-between gap-2.5 rounded-b-2xl border-t border-surface-border bg-surface-card px-3.5 py-3 text-xs text-text-sub select-none sm:px-4 ${className}`}
    >
      {/* Bên trái: Khoảng bản ghi & chọn số dòng */}
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap text-text-sub">
          <strong className="font-semibold text-text-main">
            {startRecord}–{endRecord}
          </strong>{" "}
          / {totalItems}
          <span className="hidden sm:inline"> {itemLabel}</span>
        </span>

        {onPageSizeChange && (
          <div className="relative">
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              disabled={isLoading}
              aria-label="Số dòng mỗi trang"
              className="h-8 cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-bg pl-2.5 pr-7 text-xs font-semibold text-text-main outline-none transition-colors hover:border-primary/50 focus:border-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {option} / trang
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
          </div>
        )}
      </div>

      {/* Bên phải: Điều hướng trang */}
      <div className="ml-auto flex items-center gap-1 rounded-xl border border-surface-border bg-surface-bg p-0.5">
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1 || isLoading}
          title="Trang trước"
          aria-label="Trang trước"
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-surface-card hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 sm:size-8"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>

        <span className="min-w-[3.25rem] px-1.5 text-center text-xs font-semibold text-text-main whitespace-nowrap sm:px-2.5">
          <span className="hidden sm:inline">Trang </span>
          {currentPage} / {safeTotalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= safeTotalPages || isLoading}
          title="Trang sau"
          aria-label="Trang sau"
          className="inline-flex size-7 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-surface-card hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 sm:size-8"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};