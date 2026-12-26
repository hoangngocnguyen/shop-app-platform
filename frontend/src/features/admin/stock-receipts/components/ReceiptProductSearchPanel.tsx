"use client";

import React from "react";
import { Loader2, Package, Plus, Search } from "lucide-react";
import type { ProductResponse } from "@/features/admin/product/types";
import { formatPrice } from "@/common/utils/formatPrice";

interface ReceiptProductSearchPanelProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  results: ProductResponse[];
  isSearching: boolean;
  selectedProductIds: Set<number>;
  onAddProduct: (product: ProductResponse) => void;
  onOpenQuickCreate: () => void;
}

export const ReceiptProductSearchPanel: React.FC<
  ReceiptProductSearchPanelProps
> = ({
  searchQuery,
  onSearchChange,
  results,
  isSearching,
  selectedProductIds,
  onAddProduct,
  onOpenQuickCreate,
}) => {
  return (
    <div className="lg:col-span-5 bg-surface-bg/60 border border-surface-border rounded-2xl p-3.5 flex flex-col gap-3">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs font-bold text-text-main uppercase tracking-wider">
          Danh sách sản phẩm
        </span>
        <button
          type="button"
          onClick={onOpenQuickCreate}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-primary/10 text-primary hover:bg-primary/15 border border-primary/20 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm sản phẩm</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-text-sub absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo tên sản phẩm..."
          className="w-full pl-9 pr-3 py-2 text-xs bg-surface-card border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
        />
      </div>

      <div className="h-72 overflow-y-auto divide-y divide-surface-border rounded-xl border border-surface-border bg-surface-card">
        {isSearching ? (
          <div className="p-6 text-center text-xs text-text-sub flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang tìm sản phẩm...</span>
          </div>
        ) : results.length === 0 ? (
          <div className="p-6 text-center text-xs text-text-sub">
            Không tìm thấy sản phẩm phù hợp. Bạn có thể bấm &quot;Thêm sản phẩm&quot;.
          </div>
        ) : (
          results.map((product) => {
            const alreadyAdded = selectedProductIds.has(product.product_id);
            return (
              <div
                key={product.product_id}
                className="flex items-center justify-between gap-2.5 px-3 py-2.5 hover:bg-surface-bg/60 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {product.image_src ? (
                    <img
                      src={product.image_src}
                      alt={product.product_name}
                      className="w-9 h-9 rounded-lg object-cover border border-surface-border shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-surface-bg border border-surface-border flex items-center justify-center text-text-sub shrink-0">
                      <Package className="w-4 h-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-text-main truncate">
                      {product.product_name}
                    </p>
                    <p className="text-[11px] text-text-sub mt-0.5">
                      Tồn kho:{" "}
                      <strong className="text-text-main font-semibold">
                        {product.quantity}
                      </strong>{" "}
                      · Giá:{" "}
                      <span className="font-semibold text-price">
                        {formatPrice(Number(product.price))}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddProduct(product)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    alreadyAdded
                      ? "bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15"
                      : "bg-primary text-primary-contrast hover:bg-primary-hover"
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{alreadyAdded ? "Tăng SL" : "Chọn"}</span>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};