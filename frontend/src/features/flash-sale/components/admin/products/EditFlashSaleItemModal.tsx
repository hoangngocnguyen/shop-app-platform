"use client";

import { useState } from "react";
import { X, Save } from "lucide-react";
import type { FlashSaleItemResponse, FlashSaleItemUpdatePayload } from "../../../types";
import { FLASH_SALE_ADMIN_COPY } from "@/features/flash-sale/constants/adminCopy";

interface Props {
  item: FlashSaleItemResponse | null;
  onClose: () => void;
  onSave: (payload: FlashSaleItemUpdatePayload) => Promise<void>;
}

export function EditFlashSaleItemModal({ item, onClose, onSave }: Props) {
  const [discount, setDiscount] = useState(item?.discount_percent ?? 1);
  const [quantity, setQuantity] = useState(item?.flash_quantity ?? 1);
  const [limit, setLimit] = useState(item?.limit_per_user ?? 1);
  const [allowCod, setAllowCod] = useState(item?.allow_cod ?? false);
  const [active, setActive] = useState(item?.is_active ?? true);
  const [saving, setSaving] = useState(false);
  if (!item) return null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true);
    try { await onSave({ discount_percent: discount, flash_quantity: quantity, limit_per_user: limit, allow_cod: allowCod, is_active: active }); onClose(); }
    finally { setSaving(false); }
  };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}>
    <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-surface-border bg-surface-card p-5 shadow-xl">
      <header className="flex items-center justify-between"><div><h2 className="font-bold text-text-main">Chỉnh sửa ưu đãi</h2><p className="mt-1 text-sm text-text-sub">{item.product_name}</p></div><button type="button" aria-label="Đóng" onClick={onClose} className="rounded-lg p-2 hover:bg-surface-hover"><X className="h-4 w-4" /></button></header>
      <p className="rounded-lg bg-surface-bg px-3 py-2 text-xs text-text-sub">Giá niêm yết: {Number(item.original_price).toLocaleString("vi-VN")}đ · Giá sale thường: {item.sale_price == null ? "Không có" : `${Number(item.sale_price).toLocaleString("vi-VN")}đ`} · Giá Flash Sale dự kiến: {Math.round(Number(item.original_price) * (100 - discount) / 100).toLocaleString("vi-VN")}đ</p>
      <label className="block text-sm font-medium">Giảm giá (%)<input type="number" min={1} max={99} required value={discount} onChange={e => setDiscount(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-surface-border bg-surface-bg px-3 py-2" /></label>
      <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">Quota<input type="number" min={item.flash_sold} required value={quantity} onChange={e => setQuantity(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-surface-border bg-surface-bg px-3 py-2" /></label><label className="text-sm font-medium">Giới hạn/user<input type="number" min={1} required value={limit} onChange={e => setLimit(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-surface-border bg-surface-bg px-3 py-2" /></label></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allowCod} onChange={e => setAllowCod(e.target.checked)} />Cho phép COD</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />{FLASH_SALE_ADMIN_COPY.form.itemEnable}</label>
      <footer className="flex justify-end gap-2 border-t border-surface-border pt-3"><button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-surface-border px-4 py-2 text-sm">Hủy</button><button disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-60"><Save className="h-4 w-4" />Lưu</button></footer>
    </form>
  </div>;
}
