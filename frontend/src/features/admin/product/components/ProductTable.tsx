"use client";

import React from "react";
import {
  Edit3,
  PackageOpen,
  Plus,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { CategoryResponse, ProductResponse } from "../types";
import { formatPrice } from "../utils/formatPrice";

interface ProductTableProps {
  products: ProductResponse[];
  isLoading: boolean;
  selectedIds: number[];
  categories?: CategoryResponse[];
  onToggleSelectAll: () => void;
  onToggleSelectOne: (id: number) => void;
  onViewDetail: (product: ProductResponse) => void;
  onEdit: (product: ProductResponse) => void;
  onDelete: (product: ProductResponse) => void;
  onOpenAddModal?: () => void;
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
}

function StockStatusText({
  quantity,
  compact = false,
}: {
  quantity: number;
  compact?: boolean;
}) {
  const isOutOfStock = quantity === 0;
  const isLowStock = quantity > 0 && quantity <= 5;

  const textClass = isOutOfStock
    ? "text-status-error"
    : isLowStock
      ? "text-accent-hover"
      : "text-primary-hover";

  return (
    <span
      className={`whitespace-nowrap font-medium ${compact ? "text-[11px]" : "text-xs"
        } ${textClass}`}
    >
      {isOutOfStock
        ? "Hết hàng"
        : isLowStock
          ? `Sắp hết (${quantity})`
          : `Còn (${quantity})`}
    </span>
  );
}

function ProductActionButtons({
  product,
  onEdit,
  onDelete,
}: {
  product: ProductResponse;
  onEdit: (product: ProductResponse) => void;
  onDelete: (product: ProductResponse) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => onEdit(product)}
        title="Chỉnh sửa"
        aria-label={`Chỉnh sửa ${product.product_name}`}
        className="cursor-pointer rounded-lg p-1.5 text-text-sub transition hover:bg-surface-hover hover:text-accent"
      >
        <Edit3 className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onDelete(product)}
        title="Xóa sản phẩm"
        aria-label={`Xóa ${product.product_name}`}
        className="cursor-pointer rounded-lg p-1.5 text-text-sub transition hover:bg-status-error-bg hover:text-status-error"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  isLoading,
  selectedIds,
  categories = [],
  onToggleSelectAll,
  onToggleSelectOne,
  onViewDetail,
  onEdit,
  onDelete,
  onOpenAddModal,
  onResetFilters,
  hasActiveFilters = false,
}) => {
  const isAllSelected =
    products.length > 0 && selectedIds.length === products.length;
  const isPartiallySelected =
    selectedIds.length > 0 && selectedIds.length < products.length;

  const isInitialLoading = isLoading && products.length === 0;
  const isEmpty = !isLoading && products.length === 0;

  const getCategoryName = (catId?: number | null) => {
    if (!catId) return "Chưa phân loại";
    const found = categories.find((c) => c.category_id === catId);
    return found ? found.category_name : `Danh mục #${catId}`;
  };

  const getPriceMeta = (product: ProductResponse) => {
    const numPrice = Number(product.price) || 0;
    const numSalePrice =
      product.sale_price !== null && product.sale_price !== undefined
        ? Number(product.sale_price)
        : null;

    const hasDiscount =
      numSalePrice !== null && numSalePrice > 0 && numSalePrice < numPrice;

    const discountPercent =
      product.discount_percent ??
      (hasDiscount
        ? Math.round(((numPrice - numSalePrice) / numPrice) * 100)
        : null);

    return { numPrice, numSalePrice, hasDiscount, discountPercent };
  };

  const getValidBrand = (brand?: string | null) =>
    brand && brand.trim() !== "" && Number.isNaN(Number(brand))
      ? brand.trim()
      : null;

  if (isInitialLoading) {
    return (
      <div className="px-4 py-12 text-center text-sm text-text-sub">
        Đang tải danh sách sản phẩm...
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="px-4 py-12 text-center text-sm">
        <PackageOpen
          className="mx-auto mb-2 size-8 text-text-muted"
          aria-hidden="true"
        />
        <p className="font-medium text-text-main">
          {hasActiveFilters
            ? "Không tìm thấy sản phẩm phù hợp"
            : "Chưa có sản phẩm nào trong kho"}
        </p>
        <p className="mx-auto mt-1 max-w-sm text-xs text-text-sub">
          {hasActiveFilters
            ? "Thử từ khóa khác hoặc đặt lại bộ lọc tìm kiếm."
            : 'Bấm "Thêm sản phẩm" để tạo sản phẩm đầu tiên.'}
        </p>
        <div className="mt-4 flex items-center justify-center gap-2">
          {hasActiveFilters && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-surface-border bg-surface-bg px-3 py-1.5 text-xs font-semibold text-text-main transition hover:bg-surface-hover"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Đặt lại bộ lọc
            </button>
          )}
          {onOpenAddModal && (
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-contrast transition hover:bg-primary-hover"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              Thêm sản phẩm
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        isLoading
          ? "pointer-events-none opacity-60 transition-opacity"
          : "transition-opacity"
      }
    >
      {/* Mobile: Danh sách Card (< md) */}
      <div className="divide-y divide-surface-border md:hidden">
        <div className="flex items-center justify-between bg-surface-bg/70 px-4 py-2.5 text-xs text-text-sub">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
            <input
              type="checkbox"
              checked={isAllSelected}
              ref={(el) => {
                if (el) el.indeterminate = isPartiallySelected;
              }}
              onChange={onToggleSelectAll}
              className="size-4 cursor-pointer rounded accent-primary"
            />
            <span>Chọn tất cả trang này</span>
          </label>
          {selectedIds.length > 0 && (
            <span className="font-semibold text-primary">
              Đã chọn {selectedIds.length}
            </span>
          )}
        </div>

        {products.map((product) => {
          const isSelected = selectedIds.includes(product.product_id);
          const { numPrice, numSalePrice, hasDiscount, discountPercent } =
            getPriceMeta(product);
          const validBrand = getValidBrand(product.brand);

          return (
            <article
              key={product.product_id}
              className={`space-y-2.5 p-4 transition ${isSelected ? "bg-primary-light/20" : "hover:bg-surface-hover/40"
                }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggleSelectOne(product.product_id)}
                  aria-label={`Chọn ${product.product_name}`}
                  className="mt-1 size-4 shrink-0 cursor-pointer rounded accent-primary"
                />

                <div
                  onClick={() => onViewDetail(product)}
                  className="relative size-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-surface-border bg-white p-1"
                >
                  {product.image_src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.image_src}
                      alt={product.product_name}
                      className="size-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center text-text-muted">
                      <ShoppingBag className="size-4 opacity-40" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] text-text-muted">
                    {getCategoryName(product.category_id)}
                  </p>

                  <button
                    type="button"
                    onClick={() => onViewDetail(product)}
                    className="mt-0.5 line-clamp-2 w-full cursor-pointer text-left text-sm font-semibold leading-snug text-text-main hover:text-primary"
                  >
                    {product.product_name}
                  </button>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-text-muted">
                    {(validBrand || product.origin) && (
                      <p className="mt-0.5 truncate text-[11px] text-text-muted">
                        {[validBrand, product.origin].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    <span>Đã bán: {product.sold || 0}</span>
                    <span>·</span>
                    <StockStatusText quantity={product.quantity} compact />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-surface-border/60 pt-2">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-sm font-bold text-price">
                    {formatPrice(hasDiscount ? numSalePrice! : numPrice)}
                  </span>

                  {hasDiscount && (
                    <>
                      <span className="text-[11px] text-text-muted line-through">
                        {formatPrice(numPrice)}
                      </span>
                      {discountPercent && discountPercent > 0 && (
                        <span className="self-center rounded bg-price-light px-1.5 py-0.2 text-[10px] font-bold text-price">
                          -{discountPercent}%
                        </span>
                      )}
                    </>
                  )}
                </div>

                <div className="shrink-0">
                  <ProductActionButtons
                    product={product}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop: Bảng đầy đủ (>= md) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full table-fixed divide-y divide-surface-border text-left text-sm">
          <colgroup>
            <col className="w-10" />
            <col />
            <col className="w-32" />
            <col className="w-36" />
            <col className="w-28" />
            <col className="w-20" />
            <col className="w-24" />
          </colgroup>

          <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
            <tr>
              <th className="px-3 py-3">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = isPartiallySelected;
                  }}
                  onChange={onToggleSelectAll}
                  aria-label="Chọn tất cả sản phẩm trong trang"
                  className="size-4 cursor-pointer rounded accent-primary"
                />
              </th>
              <th className="whitespace-nowrap px-3 py-3">Sản phẩm</th>
              <th className="whitespace-nowrap px-3 py-3">Danh mục</th>
              <th className="whitespace-nowrap px-3 py-3">Giá bán</th>
              <th className="whitespace-nowrap px-3 py-3">Tồn kho</th>
              <th className="whitespace-nowrap px-3 py-3 text-right">Đã bán</th>
              <th className="whitespace-nowrap px-3 py-3 text-right">Thao tác</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-surface-border">
            {products.map((product) => {
              const isSelected = selectedIds.includes(product.product_id);
              const { numPrice, numSalePrice, hasDiscount, discountPercent } =
                getPriceMeta(product);
              const validBrand = getValidBrand(product.brand);

              return (
                <tr
                  key={product.product_id}
                  className={`transition ${isSelected
                    ? "bg-primary-light/25"
                    : "hover:bg-surface-hover/60"
                    }`}
                >
                  <td className="px-3 py-3 align-middle">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelectOne(product.product_id)}
                      aria-label={`Chọn ${product.product_name}`}
                      className="size-4 cursor-pointer rounded accent-primary"
                    />
                  </td>

                  <td className="px-3 py-3 align-middle">
                    <div className="flex items-start gap-2.5">
                      <div
                        onClick={() => onViewDetail(product)}
                        className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-surface-border bg-white p-1"
                      >
                        {product.image_src ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image_src}
                            alt={product.product_name}
                            className="size-full object-contain"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-text-muted">
                            <ShoppingBag className="size-4 opacity-40" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onViewDetail(product)}
                          title={product.product_name}
                          className="w-full cursor-pointer break-words text-left text-sm font-semibold leading-snug text-text-main transition hover:text-primary"
                        >
                          {product.product_name}
                        </button>
                        {(validBrand || product.origin) && (
                          <p className="mt-0.5 text-[11px] text-text-muted">
                            {[validBrand, product.origin].filter(Boolean).join(" · ")}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-3 align-middle">
                    <p
                      title={getCategoryName(product.category_id)}
                      className="break-words text-sm text-text-main"
                    >
                      {getCategoryName(product.category_id)}
                    </p>
                  </td>

                  <td className="px-3 py-3 align-middle">
                    {hasDiscount ? (
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-price leading-tight">
                          {formatPrice(numSalePrice!)}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-text-muted line-through">
                            {formatPrice(numPrice)}
                          </span>
                          {discountPercent && discountPercent > 0 && (
                            <span className="rounded bg-price-light px-1.5 py-0.5 text-[10px] font-bold text-price">
                              -{discountPercent}%
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="font-bold text-price">
                        {formatPrice(numPrice)}
                      </span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 align-middle">
                    <StockStatusText quantity={product.quantity} />
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-right align-middle font-semibold text-text-main">
                    {product.sold || 0}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-right align-middle">
                    <ProductActionButtons
                      product={product}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};