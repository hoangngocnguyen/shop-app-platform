"use client";

import Link from "next/link";
import { ArrowLeft, ChevronDown, Plus, Search, X, Zap } from "lucide-react";
import {
  FlashSaleActivityFilter,
  FlashSaleActivityStatus,
  FlashSaleCampaignPeriod,
  FlashSalePeriodLabel,
} from "@/features/flash-sale/enums";
import { FlashSaleSlotPanel } from "../slots/FlashSaleSlotPanel";
import { FlashSaleSlotSelector } from "../slots/FlashSaleSlotSelector";
import { CampaignListSidebar } from "./CampaignListSidebar";
import { CampaignSummaryCard } from "./CampaignSummaryCard";
import { CampaignWorkspaceModals } from "./CampaignWorkspaceModals";
import { CampaignWorkspaceSkeleton } from "./CampaignWorkspaceSkeleton";
import { useFlashSaleWorkspace } from "../../../hooks/useFlashSaleWorkspace";

export default function FlashSaleCampaignWorkspace({
  initialCampaignId,
}: { initialCampaignId?: number } = {}) {
  const workspace = useFlashSaleWorkspace({ initialCampaignId });

  return (
    <div className="mx-auto space-y-5 pb-10">
      {/* Breadcrumb quay lại gọn gàng */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/admin/flash-sale"
          className="inline-flex h-9 items-center gap-2 rounded-xl border border-surface-border bg-surface-card px-3 text-xs font-semibold text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Danh sách chiến dịch</span>
        </Link>
      </div>

      {/* Bộ lọc (chỉ hiện khi mở workspace dạng split-view không có initialCampaignId) */}
      {!initialCampaignId && (
        <section className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs lg:flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              value={workspace.search}
              onChange={(event) => workspace.setSearch(event.target.value)}
              onKeyDown={(event) =>
                event.key === "Enter" && workspace.loadCampaigns()
              }
              placeholder="Tìm chiến dịch theo tên..."
              aria-label="Tìm chiến dịch theo tên"
              className="h-10 w-full rounded-xl border border-surface-border bg-surface-card pl-10 pr-8 text-sm text-text-main placeholder:text-text-muted outline-none transition-colors focus:border-primary"
            />
            {workspace.search && (
              <button
                type="button"
                onClick={() => {
                  workspace.setSearch("");
                  void workspace.loadCampaigns();
                }}
                title="Xóa tìm kiếm"
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-text-muted transition hover:bg-surface-hover hover:text-text-main"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <div className="relative min-w-[160px] flex-1 sm:flex-initial">
              <select
                aria-label="Lọc trạng thái thời gian"
                value={workspace.campaignStatusFilter}
                onChange={(event) =>
                  workspace.setCampaignStatusFilter(
                    event.target.value as typeof workspace.campaignStatusFilter,
                  )
                }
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
                value={workspace.activeFilter}
                onChange={(event) =>
                  workspace.setActiveFilter(
                    event.target.value as typeof workspace.activeFilter,
                  )
                }
                className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-3 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary"
              >
                <option value="">Mọi trạng thái</option>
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

            <button
              type="button"
              onClick={() => void workspace.loadCampaigns()}
              className="h-10 cursor-pointer rounded-xl border border-surface-border bg-surface-card px-4 text-sm font-semibold text-text-main transition hover:bg-surface-hover"
            >
              Lọc
            </button>
          </div>
        </section>
      )}

      {/* Khu vực nội dung chính */}
      <div
        className={
          initialCampaignId
            ? "grid grid-cols-1 gap-5"
            : "grid grid-cols-1 gap-5 xl:grid-cols-[320px_minmax(0,1fr)]"
        }
      >
        {!initialCampaignId && (
          <CampaignListSidebar
            campaigns={workspace.campaigns}
            selectedCampaignId={workspace.selectedCampaign?.campaign_id ?? null}
            isLoading={workspace.isLoading}
            pendingCampaignIds={workspace.pendingCampaignIds}
            onCreate={workspace.openCreateCampaignModal}
            onSelect={(campaignId) => void workspace.selectCampaign(campaignId)}
            onEdit={(campaignId) =>
              void workspace.handleEditCampaign(campaignId)
            }
            onToggle={(campaign) =>
              void workspace.handleToggleCampaign(campaign)
            }
            onClone={workspace.handleCloneCampaign}
            onDelete={workspace.handleDeleteCampaign}
          />
        )}

        <main className="min-w-0 space-y-5">
          {workspace.isLoading && initialCampaignId ? (
            <CampaignWorkspaceSkeleton />
          ) : !workspace.selectedCampaign ? (
            <section className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-surface-border bg-surface-card p-8 text-center">
              <Zap className="size-8 text-primary" aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold text-text-main">
                Chọn một chiến dịch
              </h2>
              <p className="mt-1 max-w-sm text-xs text-text-sub">
                Chọn chiến dịch ở danh sách để cấu hình khung giờ và sản phẩm,
                hoặc tạo chiến dịch mới.
              </p>
            </section>
          ) : (
            <>
              <CampaignSummaryCard
                campaign={workspace.selectedCampaign}
                slotCount={workspace.slots.length}
                productCount={workspace.totalItems}
                totalSold={workspace.totalSold}
                pending={workspace.pendingCampaignIds.has(
                  workspace.selectedCampaign.campaign_id,
                )}
                onToggle={() =>
                  void workspace.handleToggleCampaign(
                    workspace.selectedCampaign!,
                  )
                }
                onEdit={workspace.openEditSelectedCampaignModal}
              />

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-text-main">
                    Khung giờ ưu đãi
                  </h2>

                  <button
                    type="button"
                    onClick={workspace.openCreateSlotModal}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-surface-border bg-surface-card px-3.5 text-sm font-semibold text-text-main transition hover:bg-surface-hover"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    <span>Thêm khung giờ</span>
                  </button>
                </div>

                {workspace.slots.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-surface-border bg-surface-card px-6 py-12 text-center">
                    <p className="text-sm font-semibold text-text-main">
                      Chưa có khung giờ nào
                    </p>
                    <p className="mt-1 text-xs text-text-sub">
                      Tạo khung giờ để bắt đầu thêm sản phẩm Flash Sale.
                    </p>
                    <button
                      type="button"
                      onClick={workspace.openCreateSlotModal}
                      className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Thêm khung giờ</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <FlashSaleSlotSelector
                      slots={workspace.slots}
                      selectedSlotId={workspace.selectedSlot?.slot_id ?? null}
                      onSelect={workspace.setSelectedSlotId}
                    />

                    {workspace.selectedSlot && (
                      <FlashSaleSlotPanel
                        slot={workspace.selectedSlot}
                        warming={
                          workspace.warmingSlotId ===
                          workspace.selectedSlot.slot_id
                        }
                        slotPending={workspace.pendingSlotIds.has(
                          workspace.selectedSlot.slot_id,
                        )}
                        bulkPending={workspace.pendingBulkSlotIds.has(
                          workspace.selectedSlot.slot_id,
                        )}
                        pendingItemIds={workspace.pendingItemIds}
                        onToggleSlot={() =>
                          void workspace.handleToggleSlot(
                            workspace.selectedSlot!,
                          )
                        }
                        onAddItem={() =>
                          workspace.openAddItemModal(
                            workspace.selectedSlot!.slot_id,
                          )
                        }
                        onEditSlot={() =>
                          workspace.openEditSlotModal(workspace.selectedSlot!)
                        }
                        onWarmup={() =>
                          void workspace.handleWarmupSlot(
                            workspace.selectedSlot!,
                          )
                        }
                        onActivateAll={() =>
                          void workspace.handleBulkSetItemsActive(
                            workspace.selectedSlot!,
                            true,
                          )
                        }
                        onPauseAll={() =>
                          void workspace.handleBulkSetItemsActive(
                            workspace.selectedSlot!,
                            false,
                          )
                        }
                        onDeleteSlot={() =>
                          void workspace.handleDeleteSlot(
                            workspace.selectedSlot!.slot_id,
                          )
                        }
                        onToggleItem={workspace.handleToggleItem}
                        onEditItem={workspace.openEditItemModal}
                        onDeleteItem={(itemId) =>
                          void workspace.handleDeleteItem(itemId)
                        }
                      />
                    )}
                  </>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      <CampaignWorkspaceModals
        selectedCampaign={workspace.selectedCampaign}
        products={workspace.products}
        slotCandidates={workspace.slotCandidates}
        slotCandidateSlotId={workspace.slotCandidateSlotId}
        isCampaignModalOpen={workspace.isCampaignModalOpen}
        isCampaignEditing={workspace.isCampaignEditing}
        editingCampaign={workspace.editingCampaign}
        onCloseCampaignModal={workspace.closeCampaignModal}
        onConfirmCampaign={workspace.handleSaveCampaign}
        isSlotModalOpen={workspace.isSlotModalOpen}
        editingSlot={workspace.editingSlot}
        onCloseSlotModal={workspace.closeSlotModal}
        onConfirmSlot={workspace.handleSaveSlot}
        selectedSlotForAdd={workspace.selectedSlotForAdd}
        onCloseAddItemModal={workspace.closeAddItemModal}
        onConfirmAddItems={workspace.handleAddItem}
        editingItem={workspace.editingItem}
        onCloseEditItemModal={workspace.closeEditItemModal}
        onSaveItem={workspace.handleSaveItem}
        cloningCampaign={workspace.cloningCampaign}
        onCloseCloneModal={workspace.closeCloneModal}
        onConfirmCloneCampaign={workspace.confirmCloneCampaign}
      />
    </div>
  );
}