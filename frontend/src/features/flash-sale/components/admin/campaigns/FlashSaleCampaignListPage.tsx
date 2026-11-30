"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Copy,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { confirm } from "@/common/stores/useConfirmStore";
import { flashSaleApi } from "@/features/flash-sale/api";
import { CampaignFormModal } from "./CampaignFormModal";
import { CloneCampaignModal } from "./CloneCampaignModal";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { presentFlashSaleOperationError } from "@/features/flash-sale/utils/presentFlashSaleOperationError";
import {
  formatFlashSaleDateTime,
  getCampaignTimeStatus,
} from "@/features/flash-sale/utils/flashSaleFormat";
import type {
  FlashSaleCampaignClonePayload,
  FlashSaleCampaignDetailResponse,
  FlashSaleCampaignResponse,
} from "@/features/flash-sale/types";
import type { FlashSaleCampaignFormValues } from "@/features/flash-sale/schemas/flash-sale-schema";
import { Switch } from "@/components/ui";
import { CampaignListLoading } from "../shared/CampaignListLoading";
import {
  FlashSaleActivityFilter,
  FlashSaleActivityStatus,
  FlashSaleCampaignPeriod,
  FlashSalePeriodLabel,
} from "@/features/flash-sale/enums";
import {
  FLASH_SALE_ADMIN_COPY,
  getFlashSaleToggleLabel,
} from "@/features/flash-sale/constants/adminCopy";

export default function FlashSaleCampaignListPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<FlashSaleCampaignResponse[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [status, setStatus] = useState<FlashSaleCampaignPeriod | "">("");
  const [active, setActive] = useState<FlashSaleActivityFilter>(
    FlashSaleActivityFilter.ALL,
  );
  const [loading, setLoading] = useState(true);
  const [pendingCampaignIds, setPendingCampaignIds] = useState<Set<number>>(
    new Set(),
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<FlashSaleCampaignDetailResponse | null>(null);
  const [cloningCampaign, setCloningCampaign] =
    useState<FlashSaleCampaignDetailResponse | null>(null);

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      try {
        const result = await flashSaleApi.listCampaigns(
          nextPage,
          20,
          active === FlashSaleActivityFilter.ALL
            ? undefined
            : active === FlashSaleActivityFilter.ACTIVE,
          status || undefined,
          search || undefined,
        );
        setCampaigns(result.items);
        setPage(result.page);
        setTotalPages(result.total_pages);
      } catch (error) {
        toast.error(
          parseErrorMessage(error, "Không thể tải danh sách chiến dịch"),
        );
      } finally {
        setLoading(false);
      }
    },
    [active, search, status],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load(1);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const saveCampaign = async (
    data: FlashSaleCampaignFormValues,
    banner: File | null,
  ) => {
    const form = new FormData();
    form.append("name", data.name.trim());
    form.append("description", data.description?.trim() ?? "");
    form.append(
      "start_at",
      editingCampaign?.has_orders
        ? editingCampaign.start_at
        : new Date(data.start_at).toISOString(),
    );
    form.append(
      "end_at",
      editingCampaign?.has_orders
        ? editingCampaign.end_at
        : new Date(data.end_at).toISOString(),
    );
    form.append("is_active", String(data.is_active));
    if (banner) form.append("banner", banner);
    try {
      if (editingCampaign) {
        await flashSaleApi.updateCampaign(editingCampaign.campaign_id, form);
        toast.success("Đã cập nhật chiến dịch");
        setEditingCampaign(null);
        await load(page);
      } else {
        const created = await flashSaleApi.createCampaign(form);
        toast.success("Đã tạo chiến dịch");
        setCreateOpen(false);
        router.push(`/admin/flash-sale/campaigns/${created.campaign_id}`);
      }
    } catch (error) {
      toast.error(parseErrorMessage(error, "Không thể lưu chiến dịch"));
      throw error;
    }
  };

  const openEditCampaign = async (campaignId: number) => {
    try {
      setEditingCampaign(await flashSaleApi.getCampaignDetail(campaignId));
    } catch (error) {
      toast.error(parseErrorMessage(error, "Không thể tải chiến dịch"));
    }
  };

  const deleteCampaign = async (campaign: FlashSaleCampaignResponse) => {
    const accepted = await confirm({
      title: "Xóa chiến dịch Flash Sale",
      message: `Xóa “${campaign.name}” cùng toàn bộ khung giờ và cấu hình sản phẩm? Chiến dịch đã có đơn sẽ không thể xóa.`,
      confirmText: "Xóa chiến dịch",
      cancelText: "Hủy",
      variant: "danger",
    });
    if (!accepted) return;
    try {
      await flashSaleApi.deleteCampaign(campaign.campaign_id);
      toast.success("Đã xóa chiến dịch");
      await load(page);
    } catch (error) {
      toast.error(parseErrorMessage(error, "Không thể xóa chiến dịch"));
    }
  };

  const toggleActive = async (campaign: FlashSaleCampaignResponse) => {
    if (pendingCampaignIds.has(campaign.campaign_id)) return;
    const nextIsActive = !campaign.is_active;
    setPendingCampaignIds((current) =>
      new Set(current).add(campaign.campaign_id),
    );
    const updateCampaign = (isActive: boolean) =>
      setCampaigns((current) =>
        current.flatMap((item) => {
          if (item.campaign_id !== campaign.campaign_id) return [item];
          if (
            (active === FlashSaleActivityFilter.ACTIVE && !isActive) ||
            (active === FlashSaleActivityFilter.PAUSED && isActive)
          ) {
            return [];
          }
          return [{ ...item, is_active: isActive }];
        }),
      );
    updateCampaign(nextIsActive);
    const form = new FormData();
    form.append("is_active", String(nextIsActive));
    try {
      const updated = await flashSaleApi.updateCampaign(
        campaign.campaign_id,
        form,
      );
      updateCampaign(updated.is_active);
      toast.success(
        updated.is_active
          ? FLASH_SALE_ADMIN_COPY.result.campaignEnabled
          : FLASH_SALE_ADMIN_COPY.result.campaignPaused,
      );
    } catch (error) {
      updateCampaign(campaign.is_active);
      presentFlashSaleOperationError(error, "Không thể đổi trạng thái chiến dịch");
      await load(page);
    } finally {
      setPendingCampaignIds((current) => {
        const next = new Set(current);
        next.delete(campaign.campaign_id);
        return next;
      });
    }
  };

  const openClone = async (campaignId: number) => {
    try {
      setCloningCampaign(await flashSaleApi.getCampaignDetail(campaignId));
    } catch (error) {
      toast.error(parseErrorMessage(error, "Không thể tải dữ liệu chiến dịch"));
    }
  };

  const cloneCampaign = async (payload: FlashSaleCampaignClonePayload) => {
    if (!cloningCampaign) return;
    try {
      const created = await flashSaleApi.cloneCampaign(
        cloningCampaign.campaign_id,
        payload,
      );
      setCloningCampaign(null);
      toast.success("Đã tạo bản nháp để rà soát");
      router.push(`/admin/flash-sale/campaigns/${created.campaign_id}`);
    } catch (error) {
      toast.error(parseErrorMessage(error, "Không thể nhân bản chiến dịch"));
      throw error;
    }
  };

  return (
    <main className="mx-auto space-y-5 pb-10">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-surface-border bg-surface-card px-5 py-4 sm:px-6 sm:py-5">
  <div>
    <h1 className="text-lg font-semibold text-text-main sm:text-xl">
      Chiến dịch Flash Sale
    </h1>
    <p className="mt-1 text-sm text-text-sub">
      Tìm kiếm, theo dõi lịch chạy và mở cấu hình từng chiến dịch.
    </p>
  </div>
  <button
    type="button"
    onClick={() => setCreateOpen(true)}
    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-contrast transition-opacity hover:opacity-90"
  >
    <Plus className="h-4 w-4" />
    Tạo chiến dịch
  </button>
</header>
      <section className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface-card p-4 lg:flex-row">
        <form
          className="relative min-w-0 flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(draftSearch.trim());
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Tìm theo tên chiến dịch"
            aria-label="Tìm chiến dịch"
            className="w-full rounded-xl border border-surface-border bg-surface-bg py-2.5 pl-9 pr-3 text-sm"
          />
        </form>
        <select
          aria-label="Lọc trạng thái thời gian"
          value={status}
          onChange={(event) => {
            setPage(1);
            setStatus(event.target.value as typeof status);
          }}
          className="rounded-xl border border-surface-border bg-surface-bg px-3 py-2.5 text-sm"
        >
          <option value="">Mọi mốc thời gian</option>
          <option value={FlashSaleCampaignPeriod.UPCOMING}>
            {FlashSalePeriodLabel.UPCOMING}
          </option>
          <option value={FlashSaleCampaignPeriod.ONGOING}>
            {FlashSalePeriodLabel.ONGOING}
          </option>
          <option value={FlashSaleCampaignPeriod.ENDED}>
            {FlashSalePeriodLabel.ENDED}
          </option>
        </select>
        <select
          aria-label="Lọc trạng thái hoạt động"
          value={active}
          onChange={(event) => {
            setPage(1);
            setActive(event.target.value as typeof active);
          }}
          className="rounded-xl border border-surface-border bg-surface-bg px-3 py-2.5 text-sm"
        >
          <option value="">Mọi trạng thái hoạt động</option>
          <option value={FlashSaleActivityFilter.ACTIVE}>
            {FlashSaleActivityStatus.ACTIVE}
          </option>
          <option value={FlashSaleActivityFilter.PAUSED}>
            {FlashSaleActivityStatus.PAUSED}
          </option>
        </select>
      </section>
      <section className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
        <div className="flex items-center justify-between border-b border-surface-border px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-medium text-text-main sm:text-base">
              Danh sách chiến dịch
            </h2>
            <p className="mt-0.5 text-xs text-text-muted">
              Trang {page} / {totalPages}
            </p>
          </div>
        </div>

        {loading ? (
          <CampaignListLoading rows={4} />
        ) : campaigns.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-text-muted/80" />
            <p className="mt-2.5 text-sm font-medium text-text-main">
              Không tìm thấy chiến dịch
            </p>
            <p className="mt-1 text-xs text-text-sub">
              Thử thay đổi bộ lọc hoặc tạo chiến dịch mới.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-surface-border">
            {campaigns.map((campaign) => {
              const time = getCampaignTimeStatus(campaign);
              return (
                <article
                  key={campaign.campaign_id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-hover/40 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5"
                >
                  <Link
                    href={`/admin/flash-sale/campaigns/${campaign.campaign_id}`}
                    className="min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="block truncate text-sm font-medium text-text-main hover:text-primary">
                      {campaign.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-text-muted">
                      {formatFlashSaleDateTime(campaign.start_at)} –{" "}
                      {formatFlashSaleDateTime(campaign.end_at)}
                    </span>
                  </Link>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end sm:gap-4">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${time.style}`}
                      >
                        {time.label}
                      </span>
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
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Switch
                        checked={campaign.is_active}
                        disabled={pendingCampaignIds.has(campaign.campaign_id)}
                        onCheckedChange={() => void toggleActive(campaign)}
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
                        disabled={
                          campaign.is_active ||
                          pendingCampaignIds.has(campaign.campaign_id)
                        }
                        onClick={() => void openEditCampaign(campaign.campaign_id)}
                        title={
                          pendingCampaignIds.has(campaign.campaign_id)
                            ? FLASH_SALE_ADMIN_COPY.activity.updatingBeforeEdit
                            : campaign.is_active
                              ? FLASH_SALE_ADMIN_COPY.activity.pauseCampaignBeforeEdit
                              : "Chỉnh sửa"
                        }
                        aria-label={`Chỉnh sửa ${campaign.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void openClone(campaign.campaign_id)}
                        title="Nhân bản"
                        aria-label={`Nhân bản ${campaign.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-main"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteCampaign(campaign)}
                        title="Xóa chiến dịch"
                        aria-label={`Xóa ${campaign.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <footer className="flex items-center justify-between border-t border-surface-border px-4 py-3">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => void load(page - 1)}
            className="rounded-lg border border-surface-border px-3 py-2 text-sm disabled:opacity-50"
          >
            Trang trước
          </button>
          <span className="text-sm text-text-muted">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() => void load(page + 1)}
            className="rounded-lg border border-surface-border px-3 py-2 text-sm disabled:opacity-50"
          >
            Trang sau
          </button>
        </footer>
      </section>
      <CampaignFormModal
        isOpen={createOpen || Boolean(editingCampaign)}
        onClose={() => {
          setCreateOpen(false);
          setEditingCampaign(null);
        }}
        onConfirm={saveCampaign}
        initialCampaign={editingCampaign}
        scheduleLocked={Boolean(editingCampaign?.has_orders)}
      />
      {cloningCampaign && (
        <CloneCampaignModal
          campaign={cloningCampaign}
          onClose={() => setCloningCampaign(null)}
          onConfirm={cloneCampaign}
        />
      )}
    </main>
  );
}
