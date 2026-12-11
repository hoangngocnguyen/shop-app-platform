import { CalendarDays, Copy, Layers3, Pencil, Trash2 } from "lucide-react";
import { Switch } from "@/components/ui";
import type { FlashSaleCampaignResponse } from "@/features/flash-sale/types";
import {
  formatFlashSaleDateTime,
  getCampaignTimeStatus,
} from "@/features/flash-sale/utils/flashSaleFormat";
import { FlashSaleActivityStatus } from "@/features/flash-sale/enums";
import {
  FLASH_SALE_ADMIN_COPY,
  getFlashSaleToggleLabel,
} from "@/features/admin/flash-sale/constants/adminCopy";

interface CampaignListSidebarProps {
  campaigns: FlashSaleCampaignResponse[];
  selectedCampaignId: number | null;
  isLoading: boolean;
  pendingCampaignIds?: ReadonlySet<number>;
  onCreate: () => void;
  onSelect: (campaignId: number) => void;
  onEdit: (campaignId: number) => void;
  onToggle: (campaign: FlashSaleCampaignResponse) => void;
  onClone: (campaignId: number) => void;
  onDelete: (campaignId: number) => void;
}

export function CampaignListSidebar({
  campaigns,
  selectedCampaignId,
  isLoading,
  pendingCampaignIds = new Set<number>(),
  onCreate,
  onSelect,
  onEdit,
  onToggle,
  onClone,
  onDelete,
}: CampaignListSidebarProps) {
  return (
    <aside className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
      <div className="flex items-center justify-between border-b border-surface-border px-4 py-4">
        <div>
          <h2 className="font-medium text-text-main">Chiến dịch</h2>
          <p className="mt-0.5 text-xs text-text-muted">
            {campaigns.length} chiến dịch
          </p>
        </div>
        <Layers3 aria-hidden="true" className="h-5 w-5 text-text-muted" />
      </div>

      {isLoading && campaigns.length === 0 ? (
        <div className="space-y-3 p-4" aria-label="Đang tải chiến dịch">
          <div className="h-20 animate-pulse rounded-xl bg-surface-hover" />
          <div className="h-20 animate-pulse rounded-xl bg-surface-hover" />
        </div>
      ) : campaigns.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <CalendarDays aria-hidden="true" className="mx-auto h-8 w-8 text-text-muted" />
          <p className="mt-3 text-sm font-medium text-text-main">
            Chưa có chiến dịch
          </p>
          <p className="mt-1 text-xs text-text-muted">
            Tạo chiến dịch đầu tiên để bắt đầu.
          </p>
          <button
            type="button"
            onClick={onCreate}
            className="mt-4 text-sm font-medium text-primary hover:underline"
          >
            Tạo chiến dịch
          </button>
        </div>
      ) : (
        <div className="max-h-[70vh] space-y-2 overflow-y-auto p-3">
          {campaigns.map((campaign) => {
            const timeStatus = getCampaignTimeStatus(campaign);
            const selected = campaign.campaign_id === selectedCampaignId;

            return (
              <div
                key={campaign.campaign_id}
                className={`group flex gap-2 rounded-xl border p-3 transition-colors ${selected ? "border-primary/40 bg-primary/5" : "border-transparent hover:border-surface-border hover:bg-surface-hover"}`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(campaign.campaign_id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block line-clamp-2 text-sm font-medium text-text-main">
                    {campaign.name}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-normal ${campaign.is_active ? "bg-emerald-500/10 text-emerald-700" : "bg-surface-hover text-text-muted"}`}
                    >
                      {campaign.is_active
                        ? FlashSaleActivityStatus.ACTIVE
                        : FlashSaleActivityStatus.PAUSED}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-normal ${timeStatus.style}`}
                    >
                      {timeStatus.label}
                    </span>
                  </span>
                  <span className="mt-2 block text-xs text-text-muted">
                    {formatFlashSaleDateTime(campaign.start_at)} – {formatFlashSaleDateTime(campaign.end_at)}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={
                      campaign.is_active ||
                      pendingCampaignIds.has(campaign.campaign_id)
                    }
                    aria-label={`Chỉnh sửa ${campaign.name}`}
                    title={
                      pendingCampaignIds.has(campaign.campaign_id)
                        ? FLASH_SALE_ADMIN_COPY.activity.updatingBeforeEdit
                        : campaign.is_active
                          ? FLASH_SALE_ADMIN_COPY.activity.pauseCampaignBeforeEdit
                          : "Chỉnh sửa"
                    }
                    onClick={() => onEdit(campaign.campaign_id)}
                    className="rounded-lg p-2 text-text-muted transition-colors hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Pencil aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <Switch
                    checked={campaign.is_active}
                    disabled={pendingCampaignIds.has(campaign.campaign_id)}
                    onCheckedChange={() => onToggle(campaign)}
                    label={getFlashSaleToggleLabel(
                      campaign.is_active,
                      "campaign",
                      campaign.name,
                    )}
                  />
                  {pendingCampaignIds.has(campaign.campaign_id) && (
                    <span role="status" className="text-[10px] text-text-muted">
                      Đang lưu
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Nhân bản ${campaign.name}`}
                    title="Nhân bản"
                    onClick={() => onClone(campaign.campaign_id)}
                    className="rounded-lg p-2 text-text-muted transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    <Copy aria-hidden="true" className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Xóa ${campaign.name}`}
                    onClick={() => onDelete(campaign.campaign_id)}
                    className="rounded-lg p-2 text-text-muted transition-colors hover:bg-status-error/10 hover:text-status-error"
                  >
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
