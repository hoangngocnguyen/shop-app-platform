"use client";

import { SelectedProductItem } from "./SelectedProductItem";
import type { FlashSaleItemDraft } from "../../../hooks/useFlashSaleItemDrafts";

interface SelectedProductsEditorProps {
  items: FlashSaleItemDraft[];
  disabled?: boolean;
  onApplyAll: () => void;
  onChange: (productId: number, value: Partial<FlashSaleItemDraft["values"]>) => void;
  onRemove: (productId: number) => void;
  getErrors: (item: FlashSaleItemDraft) => string[];
}

export function SelectedProductsEditor({ items, disabled = false, onApplyAll, onChange, onRemove, getErrors }: SelectedProductsEditorProps) {
  return (
    <section aria-labelledby="selected-flash-items-title" className="space-y-3 rounded-2xl border border-primary/20 bg-primary-light/10 p-3.5 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/15 pb-3">
        <div>
          <h4 id="selected-flash-items-title" className="text-sm font-semibold text-text-main">Sản phẩm đã chọn <span className="text-primary">({items.length})</span></h4>
          <p className="mt-0.5 text-xs text-text-muted">Điều chỉnh từng mặt hàng hoặc áp dụng thiết lập mặc định bên dưới.</p>
        </div>
        <button
          type="button"
          disabled={disabled || items.length === 0}
          onClick={onApplyAll}
          className="min-h-10 rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Áp dụng thiết lập chung
        </button>
      </header>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-surface-border bg-surface-card/60 px-4 py-6 text-center text-sm text-text-muted">
          Chưa chọn sản phẩm. Hãy chọn ít nhất một sản phẩm trong danh sách kho.
        </p>
      ) : (
        <ul className="max-h-64 space-y-2 overflow-y-auto pr-1" aria-label="Danh sách Flash Sale đã chọn">
          {items.map(({ product, values }) => (
            <SelectedProductItem
              key={product.product_id}
              product={product}
              discount={values.discount_percent}
              quantity={values.flash_quantity}
              limitPerUser={values.limit_per_user}
              allowCod={values.allow_cod}
              errors={getErrors({ product, values })}
              disabled={disabled}
              onRemove={() => onRemove(product.product_id)}
              onDiscountChange={(discount_percent) => onChange(product.product_id, { discount_percent })}
              onQuantityChange={(flash_quantity) => onChange(product.product_id, { flash_quantity })}
              onLimitPerUserChange={(limit_per_user) => onChange(product.product_id, { limit_per_user })}
              onAllowCodChange={(allow_cod) => onChange(product.product_id, { allow_cod })}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
