"use client";

import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/common/stores/useToastStore";
import { confirm } from "@/common/stores/useConfirmStore";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { flashSaleApi } from "@/features/flash-sale/api";
import { useProductStore } from "@/features/admin/product/stores";
import type {
  FlashSaleCampaignFormValues,
  FlashSaleItemFormValues,
  FlashSaleSlotFormValues,
} from "@/features/flash-sale/schemas/flash-sale-schema";
import type {
  FlashSaleCampaignClonePayload,
  FlashSaleCampaignDetailResponse,
  FlashSaleCampaignResponse,
  FlashSaleItemResponse,
  FlashSaleItemUpdatePayload,
  FlashSaleProductCandidate,
  FlashSaleSlotResponse,
} from "@/features/flash-sale/types";
import type { ProductResponse } from "@/features/admin/product/types";
import { presentFlashSaleOperationError } from "@/features/admin/flash-sale/utils/presentFlashSaleOperationError";
import {
  FlashSaleActivityFilter,
  FlashSaleCampaignPeriod,
} from "@/features/flash-sale/enums";
import { FLASH_SALE_ADMIN_COPY } from "@/features/admin/flash-sale/constants/adminCopy";

function updatePendingIdSet(
  setter: React.Dispatch<React.SetStateAction<Set<number>>>,
  id: number,
  pending: boolean,
) {
  setter((current) => {
    const next = new Set(current);
    if (pending) next.add(id);
    else next.delete(id);
    return next;
  });
}

export function useFlashSaleWorkspace({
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
  const [slotCandidates, setSlotCandidates] = useState<
    FlashSaleProductCandidate[]
  >([]);
  const [slotCandidateSlotId, setSlotCandidateSlotId] = useState<number | null>(
    null,
  );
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
  const [editingItem, setEditingItem] = useState<FlashSaleItemResponse | null>(
    null,
  );
  const [cloningCampaign, setCloningCampaign] =
    useState<FlashSaleCampaignDetailResponse | null>(null);

  const [search, setSearch] = useState("");
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<
    FlashSaleCampaignPeriod | ""
  >("");
  const [activeFilter, setActiveFilter] = useState<FlashSaleActivityFilter>(
    FlashSaleActivityFilter.ALL,
  );

  useEffect(() => {
    if (selectedSlotForAdd === null) {
      return;
    }
    let alive = true;
    flashSaleApi
      .getSlotProductCandidates(selectedSlotForAdd)
      .then((result) => {
        if (alive) {
          setSlotCandidates(result.items);
          setSlotCandidateSlotId(selectedSlotForAdd);
        }
      })
      .catch((error) => {
        if (alive) {
          toast.error(
            parseErrorMessage(error, "Không thể tải sản phẩm cho khung giờ"),
          );
        }
      });
    return () => {
      alive = false;
    };
  }, [selectedSlotForAdd]);

  const updateCampaignActive = useCallback(
    (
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
    },
    [],
  );

  const refreshCampaignDetail = useCallback(async (campaignId: number) => {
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
  }, []);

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
        if (active) {
          toast.error(
            parseErrorMessage(err, "Không thể tải dữ liệu Flash Sale"),
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAdminProducts, initialCampaignId]);

  const handleSaveCampaign = async (
    data: FlashSaleCampaignFormValues,
    bannerFile: File | null,
  ) => {
    const form = new FormData();
    form.append("name", data.name.trim());
    if (data.description?.trim()) {
      form.append("description", data.description.trim());
    }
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
      presentFlashSaleOperationError(
        err,
        "Không thể tạo hoặc cập nhật chiến dịch",
      );
      throw err;
    }
  };

  const handleToggleCampaign = async (campaign: FlashSaleCampaignResponse) => {
    if (pendingCampaignIds.has(campaign.campaign_id)) return;
    const nextIsActive = !campaign.is_active;
    updatePendingIdSet(setPendingCampaignIds, campaign.campaign_id, true);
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
      updatePendingIdSet(setPendingCampaignIds, campaign.campaign_id, false);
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
    const setSlotActive = (active: boolean) =>
      setSelectedCampaign((current) =>
        current
          ? {
              ...current,
              slots: current.slots.map((currentSlot) =>
                currentSlot.slot_id === slot.slot_id
                  ? { ...currentSlot, is_active: active }
                  : currentSlot,
              ),
            }
          : current,
      );

    updatePendingIdSet(setPendingSlotIds, slot.slot_id, true);
    setSlotActive(nextIsActive);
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
      setSlotActive(slot.is_active);
      presentFlashSaleOperationError(err, "Không thể đổi trạng thái khung giờ");
      await refreshCampaignDetail(campaignId);
    } finally {
      updatePendingIdSet(setPendingSlotIds, slot.slot_id, false);
    }
  };

  const handleToggleItem = async (itemId: number, isActive: boolean) => {
    if (!selectedCampaign) return;
    if (pendingItemIds.has(itemId)) return;
    const campaignId = selectedCampaign.campaign_id;
    const nextIsActive = !isActive;
    updatePendingIdSet(setPendingItemIds, itemId, true);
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
      updatePendingIdSet(setPendingItemIds, itemId, false);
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
    updatePendingIdSet(setPendingBulkSlotIds, slot.slot_id, true);
    for (const item of slot.items) {
      updatePendingIdSet(setPendingItemIds, item.flash_sale_item_id, true);
    }

    const updateSlotItems = (
      resolveActive: (item: FlashSaleItemResponse) => boolean,
    ) =>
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
                        is_active: resolveActive(item),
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
      updateSlotItems(
        (item) =>
          previousActiveStates.get(item.flash_sale_item_id) ?? item.is_active,
      );
      presentFlashSaleOperationError(err, "Không thể cập nhật trạng thái sản phẩm");
      await refreshCampaignDetail(campaignId);
    } finally {
      updatePendingIdSet(setPendingBulkSlotIds, slot.slot_id, false);
      for (const item of slot.items) {
        updatePendingIdSet(setPendingItemIds, item.flash_sale_item_id, false);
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

  const openCreateCampaignModal = () => {
    setIsCampaignEditing(false);
    setEditingCampaign(null);
    setIsCampaignModalOpen(true);
  };

  const openEditSelectedCampaignModal = () => {
    if (!selectedCampaign) return;
    setEditingCampaign(selectedCampaign);
    setIsCampaignEditing(true);
    setIsCampaignModalOpen(true);
  };

  const closeCampaignModal = () => {
    setIsCampaignModalOpen(false);
    setIsCampaignEditing(false);
    setEditingCampaign(null);
  };

  const openCreateSlotModal = () => {
    setEditingSlot(null);
    setIsSlotModalOpen(true);
  };

  const openEditSlotModal = (slot: FlashSaleSlotResponse) => {
    setEditingSlot(slot);
    setIsSlotModalOpen(true);
  };

  const closeSlotModal = () => {
    setIsSlotModalOpen(false);
    setEditingSlot(null);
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

  return {
    campaigns,
    selectedCampaign,
    slots,
    selectedSlot,
    totalItems,
    totalSold,
    products,
    slotCandidates,
    slotCandidateSlotId,
    isLoading,

    // Filters
    search,
    setSearch,
    campaignStatusFilter,
    setCampaignStatusFilter,
    activeFilter,
    setActiveFilter,

    // Pending states
    pendingCampaignIds,
    pendingSlotIds,
    pendingItemIds,
    pendingBulkSlotIds,
    warmingSlotId,

    // Modal states & initial data
    isCampaignModalOpen,
    isCampaignEditing,
    editingCampaign,
    isSlotModalOpen,
    editingSlot,
    selectedSlotForAdd,
    editingItem,
    cloningCampaign,

    // Navigation & selection
    setSelectedSlotId,
    selectCampaign,
    loadCampaigns,

    // Modal openers/closers
    openCreateCampaignModal,
    openEditSelectedCampaignModal,
    closeCampaignModal,
    openCreateSlotModal,
    openEditSlotModal,
    closeSlotModal,
    openAddItemModal: setSelectedSlotForAdd,
    closeAddItemModal: () => setSelectedSlotForAdd(null),
    openEditItemModal: setEditingItem,
    closeEditItemModal: () => setEditingItem(null),
    closeCloneModal: () => setCloningCampaign(null),

    // Mutations / handlers
    handleSaveCampaign,
    handleToggleCampaign,
    handleEditCampaign,
    handleDeleteCampaign,
    handleCloneCampaign,
    confirmCloneCampaign,
    handleSaveSlot,
    handleToggleSlot,
    handleWarmupSlot,
    handleDeleteSlot,
    handleBulkSetItemsActive,
    handleAddItem,
    handleToggleItem,
    handleSaveItem,
    handleDeleteItem,
  };
}
