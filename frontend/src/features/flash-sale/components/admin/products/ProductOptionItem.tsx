import React from "react";
import { Check, Image as ImageIcon } from "lucide-react";
import { formatPrice } from "@/lib/formatPrice";
import type { ProductResponse } from "@/features/admin/product/types";
import type { FlashSaleProductCandidate } from "@/features/flash-sale/types";

interface Props {
  product: ProductResponse;
  isSelected: boolean;
  disabled?: boolean;
  disabledLabel?: string;
  onSelect: (p: ProductResponse) => void;
  scheduleConflicts?: FlashSaleProductCandidate["schedule_conflicts"];
}

export const ProductOptionItem: React.FC<Props> = ({ product, isSelected, disabled = false, disabledLabel, scheduleConflicts = [], onSelect }) => {
  return (
    <div className="group relative">
    <button
      type="button"
      onClick={() => onSelect(product)}
      aria-pressed={isSelected}
      disabled={disabled || product.quantity < 1}
      className={`flex min-h-[72px] w-full items-center gap-3 p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60 ${
        isSelected ? "bg-primary-light/50 border-l-4 border-primary" : "hover:bg-surface-hover"
      }`}
    >
      <div className="w-10 h-10 rounded-lg bg-surface-card border border-surface-border overflow-hidden shrink-0">
        {product.image_src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image_src} alt={product.product_name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-muted">
            <ImageIcon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-normal text-text-main line-clamp-1" title={product.product_name}>
          {product.product_name}
        </p>
        <p className="mt-1 text-xs text-text-muted">
          Giá gốc: <span className="text-price">{formatPrice(product.price)}</span>
          {product.sale_price != null && <span className="ml-2">Giá sale: <span className="font-medium text-rose-600">{formatPrice(product.sale_price)}</span></span>}
        </p>
      </div>
      <span
        className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
          product.quantity > 0 ? "bg-emerald-500/10 text-emerald-700" : "bg-rose-500/10 text-rose-700"
        }`}
      >
        {disabledLabel ?? `Tồn kho: ${product.quantity}`}
      </span>
      {isSelected && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}
    </button>
    {scheduleConflicts.length > 0 && (
      <div className="absolute left-16 right-3 top-full z-20 hidden rounded-lg border border-rose-200 bg-white p-2 text-xs shadow-lg group-hover:block group-focus-within:block">
        {scheduleConflicts.map((conflict) => (
          <p key={`${conflict.campaign_id}-${conflict.slot_id}`} className="text-rose-800">
            Trùng với <a className="font-semibold underline" href={`/admin/flash-sale/campaigns/${conflict.campaign_id}`}>{conflict.campaign_name}</a>
            {` · ${conflict.slot_title || `Slot #${conflict.slot_id}`} · ${new Date(conflict.start_at).toLocaleString("vi-VN")} – ${new Date(conflict.end_at).toLocaleString("vi-VN")} · ${formatPrice(conflict.flash_price)}`}
          </p>
        ))}
      </div>
    )}
    </div>
  );
};
