"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  RefreshCw,
  Zap,
  Search,
  ArrowLeft,
} from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { confirm } from "@/common/stores/useConfirmStore";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { flashSaleApi } from "@/features/flash-sale/api";
import { useProductStore } from "@/features/admin/product/stores";
import { AddFlashSaleItemModal } from "../products/AddFlashSaleItemModal";
import { CampaignFormModal } from "./CampaignFormModal";
import { EditFlashSaleItemModal } from "../products/EditFlashSaleItemModal";
import { SlotFormModal } from "../slots/SlotFormModal";
import { CloneCampaignModal } from "./CloneCampaignModal";
import type {
  FlashSaleCampaignFormValues,
  FlashSaleItemFormValues,
  FlashSaleSlotFormValues,
} from "@/features/flash-sale/schemas/flash-sale-schema";
import type {
  FlashSaleCampaignDetailResponse,
  FlashSaleCampaignResponse,
  FlashSaleSlotResponse,
  FlashSaleItemResponse,
  FlashSaleItemUpdatePayload,
  FlashSaleCampaignClonePayload,
  FlashSaleProductCandidate,
} from "@/features/flash-sale/types";
import type { ProductResponse } from "@/features/admin/product/types";
import { getCampaignTimeStatus } from "@/features/flash-sale/utils/flashSaleFormat";
import { presentFlashSaleOperationError } from "@/features/flash-sale/utils/presentFlashSaleOperationError";
import {
  FlashSaleActivityFilter,
  FlashSaleActivityStatus,
  FlashSaleCampaignPeriod,
  FlashSalePeriodLabel,
} from "@/features/flash-sale/enums";
import { CampaignSummaryCard } from "./CampaignSummaryCard";
import { CampaignListSidebar } from "./CampaignListSidebar";
import { FlashSaleSlotSelector } from "../slots/FlashSaleSlotSelector";
import { FlashSaleSlotPanel } from "../slots/FlashSaleSlotPanel";
import { FLASH_SALE_ADMIN_COPY } from "@/features/flash-sale/constants/adminCopy";

export default function FlashSaleCampaignWorkspace({
  initialCampaignId,
}: { initialCampaignId?: number } = {}) {
  const router = useRouter();
  const fetchAdminProducts = useProductStore(
    (state) => state.fetchAdminProducts,
  );
  const [campaigns, setCampaigns] = useState<FlashSaleCampaignResponse[]>([]);
  const [selectedCampaign, setSelectedCampaign] =
    useState<FlashSaleCampaignDetailResponse | null>(null);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [slotCandidates, setSlotCandidates] = useState<FlashSaleProductCandidate[]>([]);
  const [slotCandidateSlotId, setSlotCandidateSlotId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCampaignModalOpen, setIsCampaignModalOpen] = useState(false);
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [selectedSlotForAdd, setSelectedSlotForAdd] = useState<number | null>(
    null,
  );
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [pendingCampaignIds, setPendingCampaignIds] = useState<Set<number>>(
    new Set(),
  );
  const [pendingSlotIds, setPendingSlotIds] = useState<Set<number>>(new Set());
  const [pendingItemIds, setPendingItemIds] = useState<Set<number>>(new Set());
  const [pendingBulkSlotIds, setPendingBulkSlotIds] = useState<Set<number>>(
    new Set(),
  );
  const [warmingSlotId, setWarmingSlotId] = useState<number | null>(null);
  const [editingSlot, setEditingSlot] = useState<FlashSaleSlotResponse | null>(
    null,
  );
  const [isCampaignEditing, setIsCampaignEditing] = useState(false);
  const [editingCampaign, setEditingCampaign] =
    useState<FlashSaleCampaignDetailResponse | null>(null);
  const [search, setSearch] = useState("");
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<
    FlashSaleCampaignPeriod | ""
  >("");
  const [activeFilter, setActiveFilter] = useState<FlashSaleActivityFilter>(
    FlashSaleActivityFilter.ALL,
  );
  const [editingItem, setEditingItem] = useState<FlashSaleItemResponse | null>(
    null,
  );
  const [cloningCampaign, setCloningCampaign] =
    useState<FlashSaleCampaignDetailResponse | null>(null);

  useEffect(() => {
    if (selectedSlotForAdd === null) {
      return;
    }
    let alive = true;
    flashSaleApi.getSlotProductCandidates(selectedSlotForAdd)
      .then((result) => {
        if (alive) {
          setSlotCandidates(result.items);
          setSlotCandidateSlotId(selectedSlotForAdd);
        }
      })
      .catch((error) => { if (alive) toast.error(parseErrorMessage(error, "Không thể tải sản phẩm cho khung giờ")); });
    return () => { alive = false; };
  }, [selectedSlotForAdd]);

  const updatePendingIds = (
    setter: React.Dispatch<React.SetStateAction<Set<number>>>,
    id: number,
    pending: boolean,
  ) => {
    setter((current) => {
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const updateCampaignActive = (
    campaignId: number,
    isActive: boolean,
    response?: FlashSaleCampaignResponse,
  ) => {
    setCampaigns((current) =>
      current.map((campaign) =>
        campaign.campaign_id === campaignId
          ? { ...campaign, ...response, is_active: isActive }
          : campaign,
      ),
    );
    setSelectedCampaign((current) =>
      current?.campaign_id === campaignId
        ? { ...current, ...response, is_active: isActive }
        : current,
    );
  };

  const refreshCampaignDetail = async (campaignId: number) => {
    try {
      const detail = await flashSaleApi.getCampaignDetail(campaignId);
      setCampaigns((current) =>
        current.map((campaign) =>
          campaign.campaign_id === campaignId
            ? { ...campaign, is_active: detail.is_active }
            : campaign,
        ),
      );
      setSelectedCampaign((current) =>
        current?.campaign_id === campaignId ? detail : current,
      );
    } catch {
      // Keep the optimistic rollback if the reconciliation request also fails.
    }
  };

  const selectCampaign = useCallback(
    async (campaignId: number) => {
      router.push(`/admin/flash-sale/campaigns/${campaignId}`);
      try {
        const detail = await flashSaleApi.getCampaignDetail(campaignId);
        setSelectedCampaign(detail);
      } catch (err) {
        toast.error(
          parseErrorMessage(err, "Không thể tải chi tiết chiến dịch"),
        );
      }
    },
    [router],
  );

  const loadCampaigns = useCallback(
    async (preferredId?: number) => {
      setIsLoading(true);
      try {
        const res = await flashSaleApi.listCampaigns(
          1,
          50,
          activeFilter === FlashSaleActivityFilter.ALL
            ? undefined
            : activeFilter === FlashSaleActivityFilter.ACTIVE,
          campaignStatusFilter || undefined,
          search || undefined,
        );
        setCampaigns(res.items);
        if (!res.items.length) {
          setSelectedCampaign(null);
          return;
        }
        const currentId = preferredId ?? selectedCampaign?.campaign_id;
        const target =
          res.items.find((campaign) => campaign.campaign_id === currentId) ??
          res.items[0];
        const detail = await flashSaleApi.getCampaignDetail(target.campaign_id);
        setSelectedCampaign(detail);
      } catch (err) {
        toast.error(
          parseErrorMessage(err, "Không thể tải danh sách chiến dịch"),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCampaign, campaignStatusFilter, search, activeFilter],
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      flashSaleApi.listCampaigns(1, 50),
      fetchAdminProducts({
        page: 1,
        page_size: 100,
        stock_status: "all",
        sort_by: "quantity_desc",
      }),
    ])
      .then(async ([campaignRes, productRes]) => {
        if (!active) return;
        setCampaigns(campaignRes.items);
        if (!productRes)
          throw new Error("Không thể tải danh sách sản phẩm quản trị");
        setProducts(productRes.items);
        const preferredCampaignId =
          initialCampaignId ?? campaignRes.items[0]?.campaign_id;
        if (preferredCampaignId) {
          const detail =
            await flashSaleApi.getCampaignDetail(preferredCampaignId);
          if (active) setSelectedCampaign(detail);
        }
      })
      .catch((err) => {
        if (active)
          toast.error(
            parseErrorMessage(err, "Không thể tải dữ liệu Flash Sale"),
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAdminProducts, initialCampaignId]);

  const handleCreateCampaign = async (
    data: FlashSaleCampaignFormValues,
    bannerFile: File | null,
  ) => {
    const form = new FormData();
    form.append("name", data.name.trim());
    if (data.description?.trim())
      form.append("description", data.description.trim());
    form.append(
      "start_at",
      isCampaignEditing && editingCampaign?.has_orders
        ? editingCampaign.start_at
        : new Date(data.start_at).toISOString(),
    );
    form.append(
      "end_at",
      isCampaignEditing && editingCampaign?.has_orders
        ? editingCampaign.end_at
        : new Date(data.end_at).toISOString(),
    );
    form.append("is_active", String(data.is_active));
    if (bannerFile) form.append("banner", bannerFile);
    try {
      if (isCampaignEditing && editingCampaign) {
        await flashSaleApi.updateCampaign(editingCampaign.campaign_id, form);
        toast.success("Đã cập nhật chiến dịch");
        setIsCampaignEditing(false);
        await loadCampaigns(editingCampaign.campaign_id);
      } else {
        const created = await flashSaleApi.createCampaign(form);
        toast.success("Tạo chiến dịch Flash Sale thành công");
        await loadCampaigns(created.campaign_id);
      }
    } catch (err) {
      presentFlashSaleOperationError(err, "Không thể tạo hoặc cập nhật chiến dịch");
      throw err;
    }
  };

  const handleToggleCampaign = async (campaign: FlashSaleCampaignResponse) => {
    if (pendingCampaignIds.has(campaign.campaign_id)) return;
    const nextIsActive = !campaign.is_active;
    updatePendingIds(setPendingCampaignIds, campaign.campaign_id, true);
    updateCampaignActive(campaign.campaign_id, nextIsActive);
    const form = new FormData();
    form.append("is_active", String(nextIsActive));
    try {
      const updated = await flashSaleApi.updateCampaign(
        campaign.campaign_id,
        form,
      );
      updateCampaignActive(campaign.campaign_id, updated.is_active, updated);
      toast.success(
        updated.is_active
          ? FLASH_SALE_ADMIN_COPY.result.campaignEnabled
          : FLASH_SALE_ADMIN_COPY.result.campaignPaused,
      );
    } catch (err) {
      updateCampaignActive(campaign.campaign_id, campaign.is_active);
      presentFlashSaleOperationError(err, "Không thể đổi trạng thái chiến dịch");
      await loadCampaigns(campaign.campaign_id);
    } finally {
      updatePendingIds(setPendingCampaignIds, campaign.campaign_id, false);
    }
  };

  const handleEditCampaign = async (campaignId: number) => {
    try {
      const detail = await flashSaleApi.getCampaignDetail(campaignId);
      setEditingCampaign(detail);
      setIsCampaignEditing(true);
      setIsCampaignModalOpen(true);
    } catch (err) {
      toast.error(
        parseErrorMessage(err, "Không thể tải chiến dịch để chỉnh sửa"),
      );
    }
  };

  const handleSaveSlot = async (data: FlashSaleSlotFormValues) => {
    if (!selectedCampaign) return;
    const payload = {
      title: data.title?.trim() || null,
      start_at: editingSlot?.has_orders
        ? editingSlot.start_at
        : new Date(data.start_at).toISOString(),
      end_at: editingSlot?.has_orders
        ? editingSlot.end_at
        : new Date(data.end_at).toISOString(),
      is_active: data.is_active ?? true,
    };
    try {
      if (editingSlot) {
        await flashSaleApi.updateSlot(editingSlot.slot_id, payload);
        toast.success("Đã cập nhật khung giờ");
        setSelectedSlotId(editingSlot.slot_id);
      } else {
        const created = await flashSaleApi.createSlot(
          selectedCampaign.campaign_id,
          payload,
        );
        setSelectedSlotId(created.slot_id);
        toast.success("Đã thêm khung giờ mới");
      }
      setEditingSlot(null);
      await selectCampaign(selectedCampaign.campaign_id);
    } catch (err) {
      presentFlashSaleOperationError(err, "Không thể lưu khung giờ");
      throw err;
    }
  };

  const handleToggleSlot = async (slot: FlashSaleSlotResponse) => {
    if (!selectedCampaign) return;
    if (pendingSlotIds.has(slot.slot_id)) return;
    const campaignId = selectedCampaign.campaign_id;
    const nextIsActive = !slot.is_active;
    updatePendingIds(setPendingSlotIds, slot.slot_id, true);
    setSelectedCampaign((current) =>
      current
        ? {
            ...current,
            slots: current.slots.map((currentSlot) =>
              currentSlot.slot_id === slot.slot_id
                ? { ...currentSlot, is_active: nextIsActive }
                : currentSlot,
            ),
          }
        : current,
    );
    try {
      const updated = await flashSaleApi.updateSlot(slot.slot_id, {
        is_active: nextIsActive,
      });
      toast.success(
        updated.is_active
          ? FLASH_SALE_ADMIN_COPY.result.slotEnabled
          : FLASH_SALE_ADMIN_COPY.result.slotPaused,
      );
    } catch (err) {
      setSelectedCampaign((current) =>
        current
          ? {
              ...current,
              slots: current.slots.map((currentSlot) =>
                currentSlot.slot_id === slot.slot_id
                  ? { ...currentSlot, is_active: slot.is_active }
                  : currentSlot,
              ),
            }
          : current,
      );
      presentFlashSaleOperationError(err, "Không thể đổi trạng thái khung giờ");
      await refreshCampaignDetail(campaignId);
    } finally {
      updatePendingIds(setPendingSlotIds, slot.slot_id, false);
    }
  };

  const handleToggleItem = async (itemId: number, isActive: boolean) => {
    if (!selectedCampaign) return;
    if (pendingItemIds.has(itemId)) return;
    const campaignId = selectedCampaign.campaign_id;
    const nextIsActive = !isActive;
    updatePendingIds(setPendingItemIds, itemId, true);
    const updateItemState = (active: boolean) =>
      setSelectedCampaign((current) =>
        current
          ? {
              ...current,
              slots: current.slots.map((slot) => ({
                ...slot,
                items: slot.items.map((item) =>
                  item.flash_sale_item_id === itemId
                    ? { ...item, is_active: active }
                    : item,
                ),
              })),
            }
          : current,
      );
    updateItemState(nextIsActive);
    try {
      const updated = await flashSaleApi.updateItem(itemId, {
        is_active: nextIsActive,
      });
      updateItemState(updated.is_active);
      toast.success(
        updated.is_active
          ? FLASH_SALE_ADMIN_COPY.result.itemEnabled
          : FLASH_SALE_ADMIN_COPY.result.itemPaused,
      );
    } catch (err) {
      updateItemState(isActive);
      presentFlashSaleOperationError(err, "Không thể đổi trạng thái sản phẩm");
      await refreshCampaignDetail(campaignId);
    } finally {
      updatePendingIds(setPendingItemIds, itemId, false);
    }
  };

  const handleSaveItem = async (payload: FlashSaleItemUpdatePayload) => {
    if (!selectedCampaign || !editingItem) return;
    try {
      await flashSaleApi.updateItem(editingItem.flash_sale_item_id, payload);
      toast.success("Đã cập nhật sản phẩm Flash Sale");
      const campaignId = selectedCampaign.campaign_id;
      setEditingItem(null);
      await selectCampaign(campaignId);
    } catch (err) {
      presentFlashSaleOperationError(err, "Không thể cập nhật sản phẩm");
      throw err;
    }
  };

  const handleCloneCampaign = async (campaignId: number) => {
    try {
      const source = await flashSaleApi.getCampaignDetail(campaignId);
      setCloningCampaign(source);
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể tải dữ liệu để nhân bản"));
    }
  };

  const confirmCloneCampaign = async (
    payload: FlashSaleCampaignClonePayload,
  ) => {
    if (!cloningCampaign) return;
    try {
      const cloned = await flashSaleApi.cloneCampaign(
        cloningCampaign.campaign_id,
        payload,
      );
      setCloningCampaign(null);
      toast.success(
        "Đã tạo bản nháp. Campaign, slot và sản phẩm đang tắt để bạn rà soát trước khi bật.",
      );
      await loadCampaigns(cloned.campaign_id);
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể nhân bản chiến dịch"));
      throw err;
    }
  };

  const handleDeleteCampaign = async (campaignId: number) => {
    const ok = await confirm({
      title: "Xóa chiến dịch Flash Sale",
      message:
        "Bạn có chắc muốn xóa chiến dịch này? Toàn bộ khung giờ và cấu hình deal cũng sẽ bị xóa.",
      confirmText: "Xóa chiến dịch",
      cancelText: "Hủy",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await flashSaleApi.deleteCampaign(campaignId);
      toast.success("Đã xóa chiến dịch");
      await loadCampaigns();
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể xóa chiến dịch"));
    }
  };

  const handleWarmupSlot = async (slot: FlashSaleSlotResponse) => {
    setWarmingSlotId(slot.slot_id);
    try {
      const result = await flashSaleApi.warmupSlot(slot.slot_id);
      toast.success(
        `Đã đồng bộ ${result.warmed_items} sản phẩm lên Redis Cache`,
      );
    } catch (err) {
      toast.error(parseErrorMessage(err, "Warm-up Redis thất bại"));
    } finally {
      setWarmingSlotId(null);
    }
  };

  const handleDeleteSlot = async (slotId: number) => {
    if (!selectedCampaign) return;
    const ok = await confirm({
      title: "Xóa khung giờ Flash Sale",
      message: "Tất cả sản phẩm trong khung giờ này cũng sẽ bị gỡ bỏ.",
      confirmText: "Xóa khung giờ",
      cancelText: "Hủy",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await flashSaleApi.deleteSlot(slotId);
      toast.success("Đã xóa khung giờ");
      await selectCampaign(selectedCampaign.campaign_id);
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể xóa khung giờ"));
    }
  };

  const handleBulkSetItemsActive = async (
    slot: FlashSaleSlotResponse,
    isActive: boolean,
  ) => {
    if (!selectedCampaign) return;
    if (pendingBulkSlotIds.has(slot.slot_id)) return;
    const targetLabel = isActive ? "Bật" : "Tắt";
    const accepted = await confirm({
      title: isActive
        ? FLASH_SALE_ADMIN_COPY.bulkItems.enableTitle
        : FLASH_SALE_ADMIN_COPY.bulkItems.pauseTitle,
      message: `Thao tác sẽ ${targetLabel} toàn bộ sản phẩm thuộc “${slot.title || `Khung giờ #${slot.slot_id}`}”, kể cả sản phẩm không nằm trên trang hiện tại. Trạng thái khung giờ không thay đổi.`,
      confirmText: isActive
        ? FLASH_SALE_ADMIN_COPY.bulkItems.enableAll
        : FLASH_SALE_ADMIN_COPY.bulkItems.pauseAll,
      cancelText: "Hủy",
      variant: isActive ? "warning" : "info",
    });
    if (!accepted) return;
    const campaignId = selectedCampaign.campaign_id;
    const previousActiveStates = new Map<number, boolean>(
      slot.items.map(
        (item) => [item.flash_sale_item_id, item.is_active] as const,
      ),
    );
    updatePendingIds(setPendingBulkSlotIds, slot.slot_id, true);
    for (const item of slot.items) {
      updatePendingIds(setPendingItemIds, item.flash_sale_item_id, true);
    }
    const updateSlotItems = (resolveActive: (current: boolean) => boolean) =>
      setSelectedCampaign((current) =>
        current
          ? {
              ...current,
              slots: current.slots.map((currentSlot) =>
                currentSlot.slot_id === slot.slot_id
                  ? {
                      ...currentSlot,
                      items: currentSlot.items.map((item) => ({
                        ...item,
                        is_active: resolveActive(item.is_active),
                      })),
                    }
                  : currentSlot,
              ),
            }
          : current,
      );
    updateSlotItems(() => isActive);
    try {
      const result = await flashSaleApi.setSlotItemsActive(
        slot.slot_id,
        isActive,
      );
      toast.success(
        `Đã hoàn tất cho ${result.total} sản phẩm: cập nhật ${result.changed}, đã ở trạng thái đích ${result.already_in_target}.`,
      );
    } catch (err) {
      setSelectedCampaign((current) =>
        current
          ? {
              ...current,
              slots: current.slots.map((currentSlot) =>
                currentSlot.slot_id === slot.slot_id
                  ? {
                      ...currentSlot,
                      items: currentSlot.items.map((item) => ({
                        ...item,
                        is_active:
                          previousActiveStates.get(item.flash_sale_item_id) ??
                          item.is_active,
                      })),
                    }
                  : currentSlot,
              ),
            }
          : current,
      );
      presentFlashSaleOperationError(err, "Không thể cập nhật trạng thái sản phẩm");
      await refreshCampaignDetail(campaignId);
    } finally {
      updatePendingIds(setPendingBulkSlotIds, slot.slot_id, false);
      for (const item of slot.items) {
        updatePendingIds(setPendingItemIds, item.flash_sale_item_id, false);
      }
    }
  };

  const handleAddItem = async (payload: FlashSaleItemFormValues[]) => {
    if (!selectedCampaign || selectedSlotForAdd === null) return;
    const targetSlot = selectedCampaign.slots.find(
      (slot) => slot.slot_id === selectedSlotForAdd,
    );
    const existing = new Set(
      targetSlot?.items.map((item) => item.product_id) ?? [],
    );
    const duplicate = payload.find((item) => existing.has(item.product_id));
    if (duplicate) {
      const productName =
        products.find((product) => product.product_id === duplicate.product_id)
          ?.product_name ?? `#${duplicate.product_id}`;
      toast.error(`${productName} đã có trong khung giờ này`);
      throw new Error("Sản phẩm đã tồn tại trong khung giờ");
    }
    try {
      await flashSaleApi.addItemsToSlot(selectedSlotForAdd, payload);
      toast.success(`Đã thêm ${payload.length} sản phẩm vào khung giờ`);
      setSelectedSlotForAdd(null);
      await selectCampaign(selectedCampaign.campaign_id);
    } catch (err) {
      presentFlashSaleOperationError(err, "Không thể thêm sản phẩm");
      throw err;
    }
  };

  const handleDeleteItem = async (itemId: number) => {
    if (!selectedCampaign) return;
    const ok = await confirm({
      title: "Gỡ sản phẩm khỏi Flash Sale",
      message: "Bạn có chắc muốn gỡ sản phẩm này khỏi khung giờ?",
      confirmText: "Gỡ sản phẩm",
      cancelText: "Hủy",
      variant: "danger",
    });
    if (!ok) return;
    try {
      await flashSaleApi.deleteItem(itemId);
      toast.success("Đã gỡ sản phẩm khỏi khung giờ");
      await selectCampaign(selectedCampaign.campaign_id);
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể gỡ sản phẩm"));
    }
  };

  const slots = selectedCampaign?.slots ?? [];
  const selectedSlot =
    slots.find((slot) => slot.slot_id === selectedSlotId) ?? slots[0] ?? null;
  const totalItems = slots.reduce(
    (count, slot) => count + slot.items.length,
    0,
  );
  const totalSold = slots.reduce(
    (count, slot) =>
      count + slot.items.reduce((sum, item) => sum + item.flash_sold, 0),
    0,
  );

  return (
    <div className="mx-auto space-y-6 pb-8">
      <header className="flex items-center gap-3 rounded-xl border border-surface-border bg-surface-card px-4 py-3.5 sm:px-5 sm:py-4">
        <Link
          href="/admin/flash-sale"
          aria-label="Quay lại danh sách chiến dịch"
          title="Quay lại danh sách chiến dịch"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-surface-border text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>

        <div className="min-w-0">
          <h1 className="truncate text-base font-medium text-text-main sm:text-lg">
            Chi tiết chiến dịch
          </h1>
          <p className="mt-0.5 truncate text-xs text-text-muted">
            Quản lý khung giờ và danh sách sản phẩm trong chiến dịch
          </p>
        </div>
      </header>

      {!initialCampaignId && (
        <section className="flex flex-col gap-3 rounded-2xl border border-surface-border bg-surface-card p-4 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && loadCampaigns()}
              placeholder="Tìm chiến dịch theo tên"
              className="w-full rounded-xl border border-surface-border bg-surface-bg py-2.5 pl-9 pr-3 text-sm"
            />
          </label>
          <select
            aria-label="Lọc trạng thái chiến dịch"
            value={campaignStatusFilter}
            onChange={(event) =>
              setCampaignStatusFilter(
                event.target.value as typeof campaignStatusFilter,
              )
            }
            className="rounded-xl border border-surface-border bg-surface-bg px-3 py-2.5 text-sm"
          >
            <option value="">Tất cả trạng thái</option>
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
            aria-label="Lọc hoạt động chiến dịch"
            value={activeFilter}
            onChange={(event) =>
              setActiveFilter(event.target.value as typeof activeFilter)
            }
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
          <button
            type="button"
            onClick={() => loadCampaigns()}
            className="rounded-xl border border-surface-border px-4 py-2 text-sm font-semibold hover:bg-surface-hover"
          >
            Lọc
          </button>
        </section>
      )}

      <div
        className={
          initialCampaignId
            ? "grid grid-cols-1 gap-5"
            : "grid grid-cols-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]"
        }
      >
        {!initialCampaignId && (
          <CampaignListSidebar
            campaigns={campaigns}
            selectedCampaignId={selectedCampaign?.campaign_id ?? null}
            isLoading={isLoading}
            pendingCampaignIds={pendingCampaignIds}
            onCreate={() => setIsCampaignModalOpen(true)}
            onSelect={(campaignId) => void selectCampaign(campaignId)}
            onEdit={(campaignId) => void handleEditCampaign(campaignId)}
            onToggle={(campaign) => void handleToggleCampaign(campaign)}
            onClone={handleCloneCampaign}
            onDelete={handleDeleteCampaign}
          />
        )}

        <main className="min-w-0 space-y-5">
          {isLoading && initialCampaignId ? (
            <section
              aria-busy="true"
              className="space-y-4"
            >
              <span className="sr-only" role="status">
                Đang tải chiến dịch Flash Sale
              </span>
              <div className="animate-pulse space-y-3 rounded-xl border border-surface-border bg-surface-card p-5">
                <div className="h-5 w-2/5 rounded bg-surface-hover" />
                <div className="h-4 w-3/5 rounded bg-surface-hover/70" />
                <div className="h-3 w-1/3 rounded bg-surface-hover/60" />
              </div>
              <div className="h-16 animate-pulse rounded-xl border border-surface-border bg-surface-card" />
              <div className="overflow-hidden rounded-xl border border-surface-border bg-surface-card">
                <div className="h-10 animate-pulse border-b border-surface-border bg-surface-hover/50" />
                <div className="space-y-px">
                  {Array.from({ length: 4 }, (_, index) => (
                    <div
                      key={index}
                      className="h-16 animate-pulse bg-surface-hover/30"
                    />
                  ))}
                </div>
              </div>
            </section>
          ) : !selectedCampaign ? (
            <section className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-surface-border bg-surface-card p-8 text-center">
              <Zap className="h-10 w-10 text-rose-500" />
              <h2 className="mt-3 text-lg font-bold text-text-main">
                Chọn một chiến dịch
              </h2>
              <p className="mt-1 max-w-sm text-sm text-text-sub">
                Chọn chiến dịch ở danh sách để xem khung giờ và sản phẩm, hoặc
                tạo chiến dịch mới.
              </p>
            </section>
          ) : (
            <>
              <CampaignSummaryCard
                campaign={selectedCampaign}
                slotCount={slots.length}
                productCount={totalItems}
                totalSold={totalSold}
                pending={pendingCampaignIds.has(selectedCampaign.campaign_id)}
                onToggle={() => void handleToggleCampaign(selectedCampaign)}
                onEdit={() => {
                  setEditingCampaign(selectedCampaign);
                  setIsCampaignEditing(true);
                  setIsCampaignModalOpen(true);
                }}
              />

              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-text-main">
                      Khung giờ ưu đãi
                    </h2>
                    <p className="mt-0.5 text-sm text-text-sub">
                      Chọn khung giờ để quản lý sản phẩm.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSlot(null);
                      setIsSlotModalOpen(true);
                    }}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-surface-border bg-surface-card px-3.5 py-2.5 text-sm font-medium text-text-main hover:bg-surface-hover"
                  >
                    <Plus className="h-4 w-4" />
                    Thêm khung giờ
                  </button>
                </div>

                {slots.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-surface-border bg-surface-card px-6 py-12 text-center">
                    <p className="text-sm font-medium text-text-main">
                      Chưa có khung giờ nào
                    </p>
                    <p className="mt-1 text-sm text-text-sub">
                      Tạo khung giờ để bắt đầu thêm sản phẩm Flash Sale.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSlot(null);
                        setIsSlotModalOpen(true);
                      }}
                      className="mt-4 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-contrast"
                    >
                      Thêm khung giờ
                    </button>
                  </div>
                ) : (
                  <>
                    <FlashSaleSlotSelector
                      slots={slots}
                      selectedSlotId={selectedSlot?.slot_id ?? null}
                      onSelect={setSelectedSlotId}
                    />
                    {selectedSlot && (
                      <FlashSaleSlotPanel
                        slot={selectedSlot}
                        warming={warmingSlotId === selectedSlot.slot_id}
                        slotPending={pendingSlotIds.has(selectedSlot.slot_id)}
                        bulkPending={pendingBulkSlotIds.has(selectedSlot.slot_id)}
                        pendingItemIds={pendingItemIds}
                        onToggleSlot={() => void handleToggleSlot(selectedSlot)}
                        onAddItem={() => setSelectedSlotForAdd(selectedSlot.slot_id)}
                        onEditSlot={() => {
                          setEditingSlot(selectedSlot);
                          setIsSlotModalOpen(true);
                        }}
                        onWarmup={() => void handleWarmupSlot(selectedSlot)}
                        onActivateAll={() =>
                          void handleBulkSetItemsActive(selectedSlot, true)
                        }
                        onPauseAll={() =>
                          void handleBulkSetItemsActive(selectedSlot, false)
                        }
                        onDeleteSlot={() =>
                          void handleDeleteSlot(selectedSlot.slot_id)
                        }
                        onToggleItem={handleToggleItem}
                        onEditItem={setEditingItem}
                        onDeleteItem={(itemId) => void handleDeleteItem(itemId)}
                      />
                    )}
                  </>
                )}
              </section>
            </>
          )}
        </main>
      </div>
      <CampaignFormModal
        isOpen={isCampaignModalOpen}
        onClose={() => {
          setIsCampaignModalOpen(false);
          setIsCampaignEditing(false);
          setEditingCampaign(null);
        }}
        onConfirm={handleCreateCampaign}
        initialCampaign={isCampaignEditing ? editingCampaign : null}
        scheduleLocked={Boolean(
          isCampaignEditing && editingCampaign?.has_orders,
        )}
      />
      <SlotFormModal
        isOpen={isSlotModalOpen}
        onClose={() => {
          setIsSlotModalOpen(false);
          setEditingSlot(null);
        }}
        onConfirm={handleSaveSlot}
        initialSlot={editingSlot}
      />
      <AddFlashSaleItemModal
        isOpen={selectedSlotForAdd !== null}
        onClose={() => setSelectedSlotForAdd(null)}
        onConfirm={handleAddItem}
        products={slotCandidateSlotId === selectedSlotForAdd && slotCandidates.length ? slotCandidates.map((candidate) => ({ ...candidate, price: Number(candidate.price), sale_price: candidate.sale_price === null ? null : Number(candidate.sale_price) })) : products}
        unavailableProductIds={
          new Set(
            selectedCampaign?.slots
              .find((slot) => slot.slot_id === selectedSlotForAdd)
              ?.items.map((item) => item.product_id) ?? [],
          )
        }
        scheduleConflicts={Object.fromEntries((slotCandidateSlotId === selectedSlotForAdd ? slotCandidates : []).filter((candidate) => candidate.schedule_conflicts.length).map((candidate) => [candidate.product_id, candidate.schedule_conflicts]))}
      />
      {editingItem && (
        <EditFlashSaleItemModal
          key={editingItem.flash_sale_item_id}
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={handleSaveItem}
        />
      )}
      {cloningCampaign && (
        <CloneCampaignModal
          campaign={cloningCampaign}
          onClose={() => setCloningCampaign(null)}
          onConfirm={confirmCloneCampaign}
        />
      )}
    </div>
  );
}
