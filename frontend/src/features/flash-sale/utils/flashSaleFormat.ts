import type { FlashSaleCampaignResponse } from "../types";
import { FlashSalePeriodLabel } from "../enums";

export const formatFlashSaleDateTime = (iso: string) => new Date(iso).toLocaleString("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export function getCampaignTimeStatus(campaign: FlashSaleCampaignResponse) {
  const now = Date.now();
  if (now < new Date(campaign.start_at).getTime()) return { label: FlashSalePeriodLabel.UPCOMING, style: "bg-amber-500/10 text-amber-700" };
  if (now >= new Date(campaign.end_at).getTime()) return { label: FlashSalePeriodLabel.ENDED, style: "bg-surface-hover text-text-muted" };
  return { label: FlashSalePeriodLabel.ONGOING, style: "bg-emerald-500/10 text-emerald-700" };
}

export const toLocalDateTimeInput = (value: string) =>
  new Date(new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
