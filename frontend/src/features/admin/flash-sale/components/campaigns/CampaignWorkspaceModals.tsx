"use client";

import type { ProductResponse } from "@/features/admin/product/types";
import type {
  FlashSaleCampaignFormValues,
  FlashSaleItemFormValues,
  FlashSaleSlotFormValues,
} from "@/features/flash-sale/schemas/flash-sale-schema";
import type {
  FlashSaleCampaignClonePayload,
  FlashSaleCampaignDetailResponse,
  FlashSaleItemResponse,
  FlashSaleItemUpdatePayload,
  FlashSaleProductCandidate,
  FlashSaleSlotResponse,
} from "@/features/flash-sale/types";
import { AddFlashSaleItemModal } from "../products/AddFlashSaleItemModal";
import { EditFlashSaleItemModal } from "../products/EditFlashSaleItemModal";
import { SlotFormModal } from "../slots/SlotFormModal";
import { CampaignFormModal } from "./CampaignFormModal";
import { CloneCampaignModal } from "./CloneCampaignModal";

export interface CampaignWorkspaceModalsProps {
  selectedCampaign: FlashSaleCampaignDetailResponse | null;
  products: ProductResponse[];
  slotCandidates: FlashSaleProductCandidate[];
  slotCandidateSlotId: number | null;

  isCampaignModalOpen: boolean;
  isCampaignEditing: boolean;
  editingCampaign: FlashSaleCampaignDetailResponse | null;
  onCloseCampaignModal: () => void;
  onConfirmCampaign: (
    data: FlashSaleCampaignFormValues,
    bannerFile: File | null,
  ) => Promise<void>;

  isSlotModalOpen: boolean;
  editingSlot: FlashSaleSlotResponse | null;
  onCloseSlotModal: () => void;
  onConfirmSlot: (data: FlashSaleSlotFormValues) => Promise<void>;

  selectedSlotForAdd: number | null;
  onCloseAddItemModal: () => void;
  onConfirmAddItems: (payload: FlashSaleItemFormValues[]) => Promise<void>;

  editingItem: FlashSaleItemResponse | null;
  onCloseEditItemModal: () => void;
  onSaveItem: (payload: FlashSaleItemUpdatePayload) => Promise<void>;

  cloningCampaign: FlashSaleCampaignDetailResponse | null;
  onCloseCloneModal: () => void;
  onConfirmCloneCampaign: (
    payload: FlashSaleCampaignClonePayload,
  ) => Promise<void>;
}

export function CampaignWorkspaceModals({
  selectedCampaign,
  products,
  slotCandidates,
  slotCandidateSlotId,
  isCampaignModalOpen,
  isCampaignEditing,
  editingCampaign,
  onCloseCampaignModal,
  onConfirmCampaign,
  isSlotModalOpen,
  editingSlot,
  onCloseSlotModal,
  onConfirmSlot,
  selectedSlotForAdd,
  onCloseAddItemModal,
  onConfirmAddItems,
  editingItem,
  onCloseEditItemModal,
  onSaveItem,
  cloningCampaign,
  onCloseCloneModal,
  onConfirmCloneCampaign,
}: CampaignWorkspaceModalsProps) {
  const isCandidateListReady =
    slotCandidateSlotId === selectedSlotForAdd && slotCandidates.length > 0;

  const addModalProducts = isCandidateListReady
    ? slotCandidates.map((candidate) => ({
        ...candidate,
        price: Number(candidate.price),
        sale_price:
          candidate.sale_price === null ? null : Number(candidate.sale_price),
      }))
    : products;

  const unavailableProductIds = new Set(
    selectedCampaign?.slots
      .find((slot) => slot.slot_id === selectedSlotForAdd)
      ?.items.map((item) => item.product_id) ?? [],
  );

  const scheduleConflicts = Object.fromEntries(
    (slotCandidateSlotId === selectedSlotForAdd ? slotCandidates : [])
      .filter((candidate) => candidate.schedule_conflicts.length)
      .map((candidate) => [candidate.product_id, candidate.schedule_conflicts]),
  );

  return (
    <>
      <CampaignFormModal
        isOpen={isCampaignModalOpen}
        onClose={onCloseCampaignModal}
        onConfirm={onConfirmCampaign}
        initialCampaign={isCampaignEditing ? editingCampaign : null}
        scheduleLocked={Boolean(
          isCampaignEditing && editingCampaign?.has_orders,
        )}
      />

      <SlotFormModal
        isOpen={isSlotModalOpen}
        onClose={onCloseSlotModal}
        onConfirm={onConfirmSlot}
        initialSlot={editingSlot}
      />

      <AddFlashSaleItemModal
        isOpen={selectedSlotForAdd !== null}
        onClose={onCloseAddItemModal}
        onConfirm={onConfirmAddItems}
        products={addModalProducts}
        unavailableProductIds={unavailableProductIds}
        scheduleConflicts={scheduleConflicts}
      />

      {editingItem && (
        <EditFlashSaleItemModal
          key={editingItem.flash_sale_item_id}
          item={editingItem}
          onClose={onCloseEditItemModal}
          onSave={onSaveItem}
        />
      )}

      {cloningCampaign && (
        <CloneCampaignModal
          campaign={cloningCampaign}
          onClose={onCloseCloneModal}
          onConfirm={onConfirmCloneCampaign}
        />
      )}
    </>
  );
}
