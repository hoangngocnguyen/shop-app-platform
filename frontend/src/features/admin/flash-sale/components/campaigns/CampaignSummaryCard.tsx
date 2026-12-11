import { CalendarDays, Pencil } from "lucide-react";
import { Switch } from "@/components/ui";
import type { FlashSaleCampaignDetailResponse } from "@/features/flash-sale/types";
import {
  formatFlashSaleDateTime,
  getCampaignTimeStatus,
} from "@/features/flash-sale/utils/flashSaleFormat";
import { FlashSaleActivityStatus } from "@/features/flash-sale/enums";
import {
  FLASH_SALE_ADMIN_COPY,
  getFlashSaleToggleLabel,
} from "@/features/admin/flash-sale/constants/adminCopy";

interface CampaignSummaryCardProps {
  campaign: FlashSaleCampaignDetailResponse;
  slotCount: number;
  productCount: number;
  totalSold: number;
  pending?: boolean;
  onToggle: () => void;
  onEdit: () => void;
}

export function CampaignSummaryCard({
  campaign,
  slotCount,
  productCount,
  totalSold,
  pending = false,
  onToggle,
  onEdit,
}: CampaignSummaryCardProps) {
  const timeStatus = getCampaignTimeStatus(campaign);

  return (
    <section className="rounded-xl border border-surface-border bg-surface-card">
      <div className="flex flex-col gap-3.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="min-w-0">
            <span className="block text-xs text-text-muted">Tên chiến dịch</span>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-medium text-text-main sm:text-lg">
                {campaign.name}
              </h2>
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${campaign.is_active
                    ? "bg-emerald-500/10 text-emerald-700"
                    : "bg-surface-hover text-text-muted"
                  }`}
              >
                {campaign.is_active
                  ? FlashSaleActivityStatus.ACTIVE
                  : FlashSaleActivityStatus.PAUSED}
              </span>
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${timeStatus.style}`}
              >
                {timeStatus.label}
              </span>
            </div>
          </div>

          {campaign.description && (
            <p className="line-clamp-2 max-w-2xl text-sm text-text-sub">
              {campaign.description}
            </p>
          )}

          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            <span>
              {formatFlashSaleDateTime(campaign.start_at)} –{" "}
              {formatFlashSaleDateTime(campaign.end_at)}
            </span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 self-end sm:self-center">
          {pending && (
            <span role="status" className="text-xs text-text-muted">
              Đang lưu
            </span>
          )}
          <Switch
            checked={campaign.is_active}
            disabled={pending}
            onCheckedChange={onToggle}
            label={getFlashSaleToggleLabel(
              campaign.is_active,
              "campaign",
              campaign.name,
            )}
          />
          <button
            type="button"
            disabled={campaign.is_active || pending}
            title={
              pending
                ? FLASH_SALE_ADMIN_COPY.activity.updatingBeforeEdit
                : campaign.is_active
                ? FLASH_SALE_ADMIN_COPY.activity.pauseCampaignBeforeEdit
                : "Chỉnh sửa chiến dịch"
            }
            onClick={onEdit}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-surface-border px-3 text-xs font-medium text-text-main transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Pencil className="h-3.5 w-3.5" />
            Chỉnh sửa
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-3 divide-x divide-surface-border border-t border-surface-border text-center">
        <div className="px-3 py-2.5">
          <dd className="text-sm font-semibold text-text-main sm:text-base">
            {slotCount}
          </dd>
          <dt className="text-[11px] text-text-muted">Khung giờ</dt>
        </div>
        <div className="px-3 py-2.5">
          <dd className="text-sm font-semibold text-text-main sm:text-base">
            {productCount}
          </dd>
          <dt className="text-[11px] text-text-muted">Sản phẩm</dt>
        </div>
        <div className="px-3 py-2.5">
          <dd className="text-sm font-semibold text-text-main sm:text-base">
            {totalSold}
          </dd>
          <dt className="text-[11px] text-text-muted">Đã bán</dt>
        </div>
      </dl>
    </section>
  );
}
