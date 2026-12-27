"use client";

import React from "react";
import {
  ChevronDown,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { CategoryResponse, StockStatus } from "../types";

interface ProductFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  stockStatus: StockStatus;
  onStockStatusChange: (status: StockStatus) => void;
  categoryId: number | null;
  onCategoryChange: (id: number | null) => void;
  categories: CategoryResponse[];
  sortBy: string;
  onSortChange: (sort: string) => void;
  viewMode: "table" | "grid";
  onViewModeChange: (mode: "table" | "grid") => void;
  onResetFilters: () => void;
  isLoading?: boolean;
  onRefresh: () => void;
  onAddNew: () => void;
  onSyncAi?: () => void;
  isSyncingAi?: boolean;
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  search,
  onSearchChange,
  stockStatus,
  onStockStatusChange,
  categoryId,
  onCategoryChange,
  categories,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  onResetFilters,
  isLoading = false,
  onRefresh,
  onAddNew,
  onSyncAi,
  isSyncingAi = false,
}) => {
  const hasActiveFilters = Boolean(
    search.trim() ||
      stockStatus !== "all" ||
      categoryId !== null ||
      sortBy !== "id_desc",
  );

  return (
    <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between">
      {/* Trái: Ô tìm kiếm */}
      <div className="relative w-full xl:max-w-xs xl:flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <input
          type="text"
          placeholder="Tìm theo tên sản phẩm..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          aria-label="Tìm theo tên sản phẩm"
          className="h-10 w-full rounded-xl border border-surface-border bg-surface-card pl-10 pr-8 text-sm text-text-main placeholder:text-text-muted outline-none transition-colors focus:border-primary"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            title="Xóa tìm kiếm"
            aria-label="Xóa từ khóa tìm kiếm"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-text-muted transition hover:bg-surface-hover hover:text-text-main"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Phải: Bộ lọc + Chế độ xem + Thao tác */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {/* Danh mục */}
        <div className="relative min-w-[140px] flex-1 sm:flex-initial">
          <select
            value={categoryId !== null ? String(categoryId) : ""}
            onChange={(e) =>
              onCategoryChange(e.target.value ? Number(e.target.value) : null)
            }
            aria-label="Lọc theo danh mục"
            className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-3 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.category_id} value={cat.category_id}>
                {cat.category_name}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
        </div>

        {/* Trạng thái kho */}
        <div className="relative min-w-[130px] flex-1 sm:flex-initial">
          <select
            value={stockStatus}
            onChange={(e) =>
              onStockStatusChange(e.target.value as StockStatus)
            }
            aria-label="Lọc theo trạng thái tồn kho"
            className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-3 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary"
          >
            <option value="all">Kho: Tất cả</option>
            <option value="in_stock">Còn hàng (&gt;5)</option>
            <option value="low_stock">Sắp hết (1–5)</option>
            <option value="out_of_stock">Hết hàng (0)</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
        </div>

        {/* Sắp xếp */}
        <div className="relative min-w-[145px] flex-1 sm:flex-initial">
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            aria-label="Sắp xếp sản phẩm"
            className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-3 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary"
          >
            <option value="id_desc">Mới nhất</option>
            <option value="price_asc">Giá: Thấp → Cao</option>
            <option value="price_desc">Giá: Cao → Thấp</option>
            <option value="quantity_asc">Kho: Tăng dần</option>
            <option value="quantity_desc">Kho: Giảm dần</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
        </div>

        {/* Đặt lại bộ lọc */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            title="Đặt lại bộ lọc"
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3 text-xs font-semibold text-text-sub transition hover:border-status-error/30 hover:bg-status-error-bg hover:text-status-error"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Đặt lại</span>
          </button>
        )}

        {/* Chuyển đổi Bảng / Lưới */}
        <div className="hidden h-10 items-center rounded-xl border border-surface-border bg-surface-card p-1 sm:flex">
          <button
            type="button"
            onClick={() => onViewModeChange("table")}
            title="Hiển thị dạng bảng"
            aria-label="Hiển thị dạng bảng"
            className={`cursor-pointer rounded-lg p-1.5 transition ${
              viewMode === "table"
                ? "bg-primary-light text-primary"
                : "text-text-muted hover:text-text-main"
            }`}
          >
            <List className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("grid")}
            title="Hiển thị dạng lưới"
            aria-label="Hiển thị dạng lưới"
            className={`cursor-pointer rounded-lg p-1.5 transition ${
              viewMode === "grid"
                ? "bg-primary-light text-primary"
                : "text-text-muted hover:text-text-main"
            }`}
          >
            <LayoutGrid className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="hidden h-5 w-px bg-surface-border sm:block" />

        {/* Làm mới */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          title="Làm mới danh sách"
          aria-label="Làm mới danh sách"
          className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-surface-border bg-surface-card text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            className={`size-4 ${isLoading ? "animate-spin text-primary" : ""}`}
            aria-hidden="true"
          />
        </button>

        {/* Đồng bộ AI Vector (Admin) */}
        {onSyncAi && (
          <button
            type="button"
            onClick={onSyncAi}
            disabled={isSyncingAi}
            title="Đồng bộ dữ liệu sản phẩm sang AI Chatbot"
            aria-label="Đồng bộ dữ liệu sản phẩm sang AI Chatbot"
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary-light px-3.5 text-sm font-semibold text-primary transition hover:bg-primary/15 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles
              className={`size-4 shrink-0 ${isSyncingAi ? "animate-pulse" : ""}`}
              aria-hidden="true"
            />
            <span>{isSyncingAi ? "Đang đồng bộ AI..." : "Đồng bộ AI"}</span>
          </button>
        )}

        {/* Thêm sản phẩm */}
        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span>Thêm sản phẩm</span>
        </button>
      </div>
    </div>
  );
};