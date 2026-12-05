"use client";

import { useMemo, useState } from "react";
import { Copy, X } from "lucide-react";
import type { FlashSaleCampaignClonePayload, FlashSaleCampaignDetailResponse } from "../../../types";
import { formatPrice } from "@/lib/formatPrice";
import { toLocalDateTimeInput } from "../../../utils/flashSaleFormat";

interface Props {
  campaign: FlashSaleCampaignDetailResponse | null;
  onClose: () => void;
  onConfirm: (payload: FlashSaleCampaignClonePayload) => Promise<void>;
}

export function CloneCampaignModal({ campaign, onClose, onConfirm }: Props) {
  const [name, setName] = useState(campaign ? `${campaign.name} (Bản sao)` : "");
  const [startAt, setStartAt] = useState(() => campaign ? toLocalDateTimeInput(new Date(new Date(campaign.start_at).getTime() + 7 * 86400000).toISOString()) : "");
  const [endAt, setEndAt] = useState(() => campaign ? toLocalDateTimeInput(new Date(new Date(campaign.end_at).getTime() + 7 * 86400000).toISOString()) : "");
  const [quotas, setQuotas] = useState<Record<number, number>>(() => Object.fromEntries((campaign?.slots ?? []).flatMap(slot => slot.items.map(item => [item.flash_sale_item_id, item.flash_quantity]))));
  const [saving, setSaving] = useState(false);
  const shifted = useMemo(() => {
    if (!campaign || !startAt) return [];
    const delta = new Date(startAt).getTime() - new Date(campaign.start_at).getTime();
    return campaign.slots.map(slot => ({ slot, start: new Date(new Date(slot.start_at).getTime() + delta), end: new Date(new Date(slot.end_at).getTime() + delta) }));
  }, [campaign, startAt]);
  if (!campaign) return null;
  const startMs = new Date(startAt).getTime(), endMs = new Date(endAt).getTime();
  const scheduleValid = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs && shifted.every(s => s.start.getTime() >= startMs && s.end.getTime() <= endMs);
  const quotaValid = campaign.slots.every(slot => slot.items.every(item => Number.isInteger(quotas[item.flash_sale_item_id]) && quotas[item.flash_sale_item_id] >= 1));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if (!scheduleValid || !quotaValid) return;
    const delta = startMs - new Date(campaign.start_at).getTime();
    const payload: FlashSaleCampaignClonePayload = {
      name: name.trim(), description: campaign.description,
      start_at: new Date(startAt).toISOString(), end_at: new Date(endAt).toISOString(),
      slots: campaign.slots.map(slot => ({
        title: slot.title,
        start_at: new Date(new Date(slot.start_at).getTime() + delta).toISOString(),
        end_at: new Date(new Date(slot.end_at).getTime() + delta).toISOString(),
        items: slot.items.map(item => ({
          product_id: item.product_id,
          discount_percent: item.discount_percent ?? Math.max(1, Math.min(99, Math.round((1 - Number(item.flash_price) / Number(item.original_price)) * 100))),
          flash_quantity: quotas[item.flash_sale_item_id], limit_per_user: item.limit_per_user,
          allow_cod: item.allow_cod, sort_order: item.sort_order, is_active: false,
        })),
      })),
    };
    setSaving(true); try { await onConfirm(payload); } finally { setSaving(false); }
  };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={e => e.target === e.currentTarget && !saving && onClose()}>
    <form onSubmit={submit} className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xl">
      <header className="flex items-center justify-between border-b border-surface-border p-5"><div><h2 className="font-bold text-text-main">Nhân bản chiến dịch</h2><p className="mt-1 text-sm text-text-sub">Rà lại lịch và quota trước khi tạo bản nháp.</p></div><button type="button" aria-label="Đóng" onClick={onClose} className="rounded-lg p-2 hover:bg-surface-hover"><X className="h-4 w-4" /></button></header>
      <div className="space-y-4 overflow-y-auto p-5">
        <label className="block text-sm font-medium">Tên chiến dịch<input required maxLength={255} value={name} onChange={e => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-surface-border bg-surface-bg px-3 py-2" /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Bắt đầu<input required type="datetime-local" value={startAt} onChange={e => setStartAt(e.target.value)} className="mt-1 w-full rounded-lg border border-surface-border bg-surface-bg px-3 py-2" /></label><label className="text-sm font-medium">Kết thúc<input required type="datetime-local" value={endAt} onChange={e => setEndAt(e.target.value)} className="mt-1 w-full rounded-lg border border-surface-border bg-surface-bg px-3 py-2" /></label></div>
        {!scheduleValid && <p role="alert" className="text-sm text-status-error">Lịch mới phải bao phủ tất cả khung giờ sau khi dịch theo thời gian bắt đầu.</p>}
        <div className="space-y-3">{campaign.slots.map(slot => <section key={slot.slot_id} className="rounded-xl border border-surface-border"><div className="border-b border-surface-border px-4 py-3"><h3 className="text-sm font-semibold">{slot.title || "Khung giờ"}</h3><p className="mt-1 text-xs text-text-muted">{shifted.find(value => value.slot.slot_id === slot.slot_id)?.start.toLocaleString("vi-VN")} – {shifted.find(value => value.slot.slot_id === slot.slot_id)?.end.toLocaleString("vi-VN")}</p></div>{slot.items.length ? <div className="divide-y divide-surface-border">{slot.items.map(item => <div key={item.flash_sale_item_id} className="flex flex-wrap items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.product_name}</p><p className="text-xs text-text-muted">Giá sale {formatPrice(item.flash_price)} · quota cũ {item.flash_quantity}</p></div><label className="text-xs font-medium">Quota mới<input type="number" min={1} required value={quotas[item.flash_sale_item_id] ?? ""} onChange={e => setQuotas(prev => ({ ...prev, [item.flash_sale_item_id]: Number(e.target.value) }))} className="mt-1 block w-28 rounded-lg border border-surface-border bg-surface-bg px-2 py-1.5" /></label></div>)}</div> : <p className="px-4 py-3 text-sm text-text-muted">Chưa có sản phẩm trong khung giờ.</p>}</section>)}</div>
        <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-800">Bản mới sẽ ở trạng thái tắt. Quota được kiểm tra theo tồn kho hiện tại; campaign và sản phẩm cần được rà soát rồi bật thủ công.</p>
      </div>
      <footer className="flex justify-end gap-2 border-t border-surface-border p-4"><button type="button" disabled={saving} onClick={onClose} className="rounded-lg border border-surface-border px-4 py-2 text-sm">Hủy</button><button disabled={saving || !scheduleValid || !quotaValid || !name.trim()} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast disabled:opacity-50"><Copy className="h-4 w-4" />{saving ? "Đang tạo..." : "Tạo bản nháp"}</button></footer>
    </form>
  </div>;
}
