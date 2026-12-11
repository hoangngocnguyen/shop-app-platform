"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Copy,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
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
      presentFlashSaleOperationError(
        error,
        "Không thể đổi trạng thái chiến dịch",
      );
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

  const isInitialLoading = loading && campaigns.length === 0;

  return (
    <main className="mx-auto space-y-4 pb-10">
      {/* Thanh tìm kiếm, bộ lọc & hành động gộp 1 hàng */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <form
          className="relative w-full lg:max-w-xs lg:flex-1"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(draftSearch.trim());
          }}
        >
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <input
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Tìm theo tên chiến dịch..."
            aria-label="Tìm theo tên chiến dịch"
            className="h-10 w-full rounded-xl border border-surface-border bg-surface-card pl-10 pr-8 text-sm text-text-main placeholder:text-text-muted outline-none transition-colors focus:border-primary"
          />
          {(draftSearch || search) && (
            <button
              type="button"
              onClick={() => {
                setDraftSearch("");
                if (search) {
                  setPage(1);
                  setSearch("");
                }
              }}
              title="Xóa tìm kiếm"
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-text-muted transition hover:bg-surface-hover hover:text-text-main"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="relative min-w-[160px] flex-1 sm:flex-initial">
            <select
              aria-label="Lọc trạng thái thời gian"
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value as typeof status);
              }}
              className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-3 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary"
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
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
          </div>

          <div className="relative min-w-[170px] flex-1 sm:flex-initial">
            <select
              aria-label="Lọc trạng thái hoạt động"
              value={active}
              onChange={(event) => {
                setPage(1);
                setActive(event.target.value as typeof active);
              }}
              className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-3 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary"
            >
              <option value={FlashSaleActivityFilter.ALL}>
                Mọi trạng thái
              </option>
              <option value={FlashSaleActivityFilter.ACTIVE}>
                {FlashSaleActivityStatus.ACTIVE}
              </option>
              <option value={FlashSaleActivityFilter.PAUSED}>
                {FlashSaleActivityStatus.PAUSED}
              </option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
          </div>

          <div className="hidden h-5 w-px bg-surface-border sm:block" />

          <button
            type="button"
            onClick={() => void load(page)}
            disabled={loading}
            title="Làm mới danh sách"
            aria-label="Làm mới danh sách"
            className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-surface-border bg-surface-card text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              className={`size-4 ${loading ? "animate-spin text-primary" : ""}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover"
          >
            <Plus className="size-4 shrink-0" aria-hidden="true" />
            <span>Tạo chiến dịch</span>
          </button>
        </div>
      </div>

      {/* Bảng chiến dịch */}
      <section className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
        {isInitialLoading ? (
          <CampaignListLoading rows={4} />
        ) : campaigns.length === 0 ? (
          <div className="px-4 py-12 text-center text-sm">
            <CalendarDays
              className="mx-auto mb-2 size-8 text-text-muted"
              aria-hidden="true"
            />
            <p className="font-medium text-text-main">
              Không tìm thấy chiến dịch
            </p>
            <p className="mt-1 text-xs text-text-sub">
              Thử thay đổi bộ lọc hoặc tạo chiến dịch mới.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile: Danh sách Card (< md) */}
            <div
              className={`divide-y divide-surface-border md:hidden ${
                loading
                  ? "pointer-events-none opacity-60 transition-opacity"
                  : "transition-opacity"
              }`}
            >
              {campaigns.map((campaign) => {
                const time = getCampaignTimeStatus(campaign);
                const isPending = pendingCampaignIds.has(campaign.campaign_id);

                return (
                  <article
                    key={campaign.campaign_id}
                    className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-hover/50"
                  >
                    <Link
                      href={`/admin/flash-sale/campaigns/${campaign.campaign_id}`}
                      className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span className="block truncate text-sm font-semibold text-text-main transition-colors hover:text-primary">
                        {campaign.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-text-muted">
                        {formatFlashSaleDateTime(campaign.start_at)} –{" "}
                        {formatFlashSaleDateTime(campaign.end_at)}
                      </span>
                    </Link>

                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium ${time.style}`}
                      >
                        {time.label}
                      </span>

                      <div className="flex items-center gap-1">
                        <Switch
                          checked={campaign.is_active}
                          disabled={isPending}
                          onCheckedChange={() => void toggleActive(campaign)}
                          label={getFlashSaleToggleLabel(
                            campaign.is_active,
                            "campaign",
                            campaign.name,
                          )}
                        />

                        <button
                          type="button"
                          disabled={campaign.is_active || isPending}
                          onClick={() =>
                            void openEditCampaign(campaign.campaign_id)
                          }
                          title={
                            isPending
                              ? FLASH_SALE_ADMIN_COPY.activity
                                  .updatingBeforeEdit
                              : campaign.is_active
                                ? FLASH_SALE_ADMIN_COPY.activity
                                    .pauseCampaignBeforeEdit
                                : "Chỉnh sửa"
                          }
                          aria-label={`Chỉnh sửa ${campaign.name}`}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-surface-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => void openClone(campaign.campaign_id)}
                          title="Nhân bản"
                          aria-label={`Nhân bản ${campaign.name}`}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-surface-hover hover:text-primary"
                        >
                          <Copy className="size-4" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => void deleteCampaign(campaign)}
                          title="Xóa chiến dịch"
                          aria-label={`Xóa ${campaign.name}`}
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-status-error-bg hover:text-status-error"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop: Bảng có Header cột rõ ràng (>= md) */}
            <div
              className={`hidden overflow-x-auto md:block ${
                loading
                  ? "pointer-events-none opacity-60 transition-opacity"
                  : "transition-opacity"
              }`}
            >
              <table className="w-full table-fixed divide-y divide-surface-border text-left text-sm">
                <colgroup>
                  <col />
                  <col className="w-72" />
                  <col className="w-36" />
                  <col className="w-28" />
                  <col className="w-32" />
                </colgroup>

                <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
                  <tr>
                    <th className="whitespace-nowrap px-5 py-3.5">
                      Chiến dịch
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5">
                      Thời gian chạy
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5">
                      Trạng thái
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-center">
                      Kích hoạt
                    </th>
                    <th className="whitespace-nowrap px-5 py-3.5 text-right">
                      Thao tác
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-surface-border">
                  {campaigns.map((campaign) => {
                    const time = getCampaignTimeStatus(campaign);
                    const isPending = pendingCampaignIds.has(
                      campaign.campaign_id,
                    );

                    return (
                      <tr
                        key={campaign.campaign_id}
                        className="transition-colors hover:bg-surface-hover/50"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/admin/flash-sale/campaigns/${campaign.campaign_id}`}
                            className="block truncate font-semibold text-text-main transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {campaign.name}
                          </Link>
                          {campaign.description && (
                            <p className="mt-0.5 truncate text-xs text-text-muted">
                              {campaign.description}
                            </p>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-text-sub">
                          {formatFlashSaleDateTime(campaign.start_at)} –{" "}
                          {formatFlashSaleDateTime(campaign.end_at)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${time.style}`}
                          >
                            {time.label}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-center">
                          <div className="inline-flex justify-center">
                            <Switch
                              checked={campaign.is_active}
                              disabled={isPending}
                              onCheckedChange={() =>
                                void toggleActive(campaign)
                              }
                              label={getFlashSaleToggleLabel(
                                campaign.is_active,
                                "campaign",
                                campaign.name,
                              )}
                            />
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={campaign.is_active || isPending}
                              onClick={() =>
                                void openEditCampaign(campaign.campaign_id)
                              }
                              title={
                                isPending
                                  ? FLASH_SALE_ADMIN_COPY.activity
                                      .updatingBeforeEdit
                                  : campaign.is_active
                                    ? FLASH_SALE_ADMIN_COPY.activity
                                        .pauseCampaignBeforeEdit
                                    : "Chỉnh sửa"
                              }
                              aria-label={`Chỉnh sửa ${campaign.name}`}
                              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-surface-hover hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void openClone(campaign.campaign_id)
                              }
                              title="Nhân bản"
                              aria-label={`Nhân bản ${campaign.name}`}
                              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-surface-hover hover:text-primary"
                            >
                              <Copy className="size-4" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => void deleteCampaign(campaign)}
                              title="Xóa chiến dịch"
                              aria-label={`Xóa ${campaign.name}`}
                              className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-text-sub transition-colors hover:bg-status-error-bg hover:text-status-error"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {totalPages > 1 && (
          <footer className="flex items-center justify-between border-t border-surface-border px-4 py-3 sm:px-5">
            <button
              type="button"
              disabled={loading || page <= 1}
              onClick={() => void load(page - 1)}
              className="h-9 cursor-pointer rounded-xl border border-surface-border px-3 text-xs font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50"
            >
              Trang trước
            </button>
            <span className="text-xs font-medium text-text-muted">
              Trang {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={loading || page >= totalPages}
              onClick={() => void load(page + 1)}
              className="h-9 cursor-pointer rounded-xl border border-surface-border px-3 text-xs font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50"
            >
              Trang sau
            </button>
          </footer>
        )}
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