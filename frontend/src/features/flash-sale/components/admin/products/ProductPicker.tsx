"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { ProductResponse } from "@/features/admin/product/types";
import { ProductOptionItem } from "./ProductOptionItem";
import type { FlashSaleProductCandidate } from "@/features/flash-sale/types";

interface ProductPickerProps {
  products: ProductResponse[];
  selectedIds: ReadonlySet<number>;
  unavailableProductIds?: ReadonlySet<number>;
  disabled?: boolean;
  onToggle: (product: ProductResponse) => void;
  scheduleConflicts?: Record<number, FlashSaleProductCandidate["schedule_conflicts"]>;
}

export function ProductPicker({ products, selectedIds, unavailableProductIds = new Set<number>(), disabled = false, onToggle, scheduleConflicts = {} }: ProductPickerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const filteredProducts = useMemo(() => {
    const normalized = searchTerm.trim().toLocaleLowerCase("vi");
    return products.filter((product) => product.product_name.toLocaleLowerCase("vi").includes(normalized));
  }, [products, searchTerm]);

  return (
    <section aria-labelledby="flash-sale-product-picker-title" className="space-y-2">
      <div>
        <h4 id="flash-sale-product-picker-title" className="text-sm font-semibold text-text-main">Chọn sản phẩm từ kho</h4>
        <p className="mt-0.5 text-xs text-text-muted">Chỉ có thể chọn sản phẩm còn tồn kho.</p>
      </div>
      <label className="relative block">
        <span className="sr-only">Tìm sản phẩm theo tên</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
        <input
          type="search"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Tìm kiếm sản phẩm..."
          disabled={disabled}
          className="min-h-11 w-full rounded-xl border border-surface-border bg-surface-bg py-2.5 pl-9 pr-3 text-sm text-text-main outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-60"
        />
      </label>
      <div className="h-[min(42vh,520px)] min-h-56 overflow-y-auto rounded-xl border border-surface-border bg-surface-bg">
        {filteredProducts.length === 0 ? (
          <p className="p-5 text-center text-sm text-text-muted">Không tìm thấy sản phẩm phù hợp.</p>
        ) : (
          <ul className="divide-y divide-surface-border">
            {filteredProducts.map((product) => (
              <li key={product.product_id}>
                <ProductOptionItem
                  product={product}
                  isSelected={selectedIds.has(product.product_id)}
                  disabled={disabled || unavailableProductIds.has(product.product_id) || Boolean(scheduleConflicts[product.product_id]?.length)}
                  disabledLabel={unavailableProductIds.has(product.product_id) ? "Đã có trong khung giờ" : scheduleConflicts[product.product_id]?.length ? "Đang chạy Flash Sale" : undefined}
                  scheduleConflicts={scheduleConflicts[product.product_id]}
                  onSelect={onToggle}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
