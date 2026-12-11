"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  PackagePlus,
  Plus,
  Search,
  FilterX,
} from "lucide-react";
import { useStockReceiptStore } from "@/features/admin/stock-receipts/stores";
import { useProductStore } from "@/features/admin/product/stores";
import type {
  StockReceiptCreate,
  StockReceiptDetailResponse,
  StockReceiptPatch,
  StockReceiptStatus,
  StockReceiptSummaryResponse,
} from "@/features/admin/stock-receipts/types";
import {
  StockReceiptDetailModal,
  StockReceiptFormModal,
  StockReceiptTable,
} from "@/features/admin/stock-receipts/components";
import { useDebounce } from "@/hooks/useDebounce";
import { confirm } from "@/common/stores/useConfirmStore";
import { toast } from "@/common/stores/useToastStore";

export default function StockReceiptsManagementPage() {
  const {
    stockReceipts,
    selectedReceipt,
    isLoading,
    isSubmitting,
    error,
    fetchStockReceipts,
    fetchStockReceiptDetail,
    createStockReceipt,
    patchStockReceipt,
    completeStockReceipt,
    cancelStockReceipt,
    deleteStockReceipt,
    setSelectedReceipt,
  } = useStockReceiptStore();

  const { categories, fetchCategories } = useProductStore();

  // Filter & Pagination State
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 350);
  const [statusFilter, setStatusFilter] = useState<StockReceiptStatus | "ALL">(
    "ALL"
  );
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [receiptToEdit, setReceiptToEdit] =
    useState<StockReceiptDetailResponse | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const loadReceipts = useCallback(() => {
    fetchStockReceipts({
      page,
      page_size: pageSize,
      search: debouncedSearch.trim() || undefined,
      status: statusFilter === "ALL" ? undefined : statusFilter,
      from_date: fromDate || undefined,
      to_date: toDate || undefined,
    });
  }, [fetchStockReceipts, page, pageSize, debouncedSearch, statusFilter, fromDate, toDate]);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  const handleOpenCreate = () => {
    setReceiptToEdit(null);
    setIsFormOpen(true);
  };

  const handleViewDetail = async (receipt: StockReceiptSummaryResponse) => {
    const detail = await fetchStockReceiptDetail(receipt.receipt_id);
    if (detail) {
      setIsDetailOpen(true);
    } else {
      toast.error(useStockReceiptStore.getState().error || "Không thể tải chi tiết phiếu");
    }
  };

  const handleOpenEdit = async (
    receipt: StockReceiptSummaryResponse | StockReceiptDetailResponse
  ) => {
    const detail =
      "items" in receipt
        ? receipt
        : await fetchStockReceiptDetail(receipt.receipt_id);
    if (detail) {
      setIsDetailOpen(false);
      setReceiptToEdit(detail);
      setIsFormOpen(true);
    } else {
      toast.error(useStockReceiptStore.getState().error || "Không thể tải phiếu nháp");
    }
  };

  const handleCreate = async (payload: StockReceiptCreate) => {
    const created = await createStockReceipt(payload);
    if (created) {
      toast.success(
        created.status === "COMPLETED"
          ? `Đã tạo và hoàn thành nhập kho phiếu ${created.receipt_code}`
          : `Đã lưu nháp phiếu nhập kho ${created.receipt_code}`
      );
      setIsFormOpen(false);
      loadReceipts();
    } else {
      toast.error(useStockReceiptStore.getState().error || "Tạo phiếu thất bại");
    }
  };

  const handlePatch = async (receiptId: number, payload: StockReceiptPatch) => {
    const updated = await patchStockReceipt(receiptId, payload);
    if (updated) {
      toast.success(`Đã cập nhật phiếu nhập ${updated.receipt_code}`);
      setIsFormOpen(false);
      setReceiptToEdit(null);
      loadReceipts();
    } else {
      toast.error(useStockReceiptStore.getState().error || "Cập nhật phiếu thất bại");
    }
  };

  const handleComplete = async (
    receipt: StockReceiptSummaryResponse | StockReceiptDetailResponse
  ) => {
    const ok = await confirm({
      title: "Xác nhận hoàn thành nhập kho",
      message: `Chốt phiếu ${receipt.receipt_code} sẽ cộng dồn ${receipt.total_quantity} sản phẩm vào tồn kho và không thể chỉnh sửa hoặc xóa sau này. Tiếp tục?`,
      confirmText: "Hoàn thành nhập kho",
      cancelText: "Hủy",
      variant: "info",
    });
    if (!ok) return;

    const updated = await completeStockReceipt(receipt.receipt_id);
    if (updated) {
      toast.success(`Đã hoàn thành nhập kho phiếu ${updated.receipt_code}`);
      setIsDetailOpen(false);
      loadReceipts();
    } else {
      toast.error(useStockReceiptStore.getState().error || "Không thể hoàn thành phiếu");
    }
  };

  const handleCancel = async (
    receipt: StockReceiptSummaryResponse | StockReceiptDetailResponse
  ) => {
    const ok = await confirm({
      title: "Hủy phiếu nhập kho",
      message: `Bạn có chắc muốn hủy phiếu nháp ${receipt.receipt_code}? Thao tác này không làm thay đổi tồn kho.`,
      confirmText: "Xác nhận hủy",
      cancelText: "Đóng",
      variant: "warning",
    });
    if (!ok) return;

    const updated = await cancelStockReceipt(receipt.receipt_id);
    if (updated) {
      toast.success(`Đã hủy phiếu ${updated.receipt_code}`);
      setIsDetailOpen(false);
      loadReceipts();
    } else {
      toast.error(useStockReceiptStore.getState().error || "Không thể hủy phiếu");
    }
  };

  const handleDelete = async (
    receipt: StockReceiptSummaryResponse | StockReceiptDetailResponse
  ) => {
    const ok = await confirm({
      title: "Xóa phiếu nhập kho",
      message: `Bạn có chắc muốn xóa vĩnh viễn phiếu ${receipt.receipt_code}?`,
      confirmText: "Xóa phiếu",
      cancelText: "Hủy",
      variant: "danger",
    });
    if (!ok) return;

    const deleted = await deleteStockReceipt(receipt.receipt_id);
    if (deleted) {
      toast.success(`Đã xóa phiếu ${receipt.receipt_code}`);
      setIsDetailOpen(false);
      loadReceipts();
    } else {
      toast.error(useStockReceiptStore.getState().error || "Không thể xóa phiếu");
    }
  };

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[var(--color-surface-bg,#f8fafc)] via-white to-[var(--color-surface-bg,#f8fafc)] text-[var(--color-text-main,#0f172a)] antialiased selection:bg-[var(--color-primary,#0f766e)] selection:text-white">
      <main className="mx-auto px-4 pt-2 pb-8 md:pt-3 md:pb-10 space-y-6">
        {/* Page Header Card */}
        <div className="group flex flex-col gap-4 rounded-2xl border border-[var(--color-surface-border,#e2e8f0)] bg-white px-4 py-3.5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-md sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-emerald-50 text-primary shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:scale-105 group-hover:border-primary group-hover:bg-primary group-hover:text-white group-hover:shadow-md">
              <PackagePlus className="size-5 transition-transform duration-300 group-hover:rotate-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold leading-tight tracking-tight text-[var(--color-text-main,#0f172a)] transition-colors duration-300 group-hover:text-primary">
                Quản lý Nhập kho theo Lô
              </h1>
              <p className="mt-0.5 text-xs text-[var(--color-text-muted,#94a3b8)]">
                Đang quản lý {stockReceipts?.total ?? 0} phiếu nhập kho. Tạo lô nhập hàng và đồng bộ tồn kho sản phẩm
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="group/btn relative inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-contrast shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-lg active:translate-y-0 sm:w-auto cursor-pointer"
          >
            <Plus className="size-4 transition-transform duration-300 group-hover/btn:scale-125 group-hover/btn:rotate-90" aria-hidden="true" />
            <span>Tạo phiếu nhập kho</span>
          </button>
        </div>

        {/* Filter Bar */}
        <div className="bg-surface-card border border-surface-border rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo mã phiếu hoặc nhà cung cấp..."
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StockReceiptStatus | "ALL");
              setPage(1);
            }}
            className="px-3.5 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary cursor-pointer"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="DRAFT">Nháp</option>
            <option value="COMPLETED">Hoàn thành</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="Từ ngày"
            className="px-3.5 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="Đến ngày"
              className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
            />
            {(search || statusFilter !== "ALL" || fromDate || toDate) && (
              <button
                type="button"
                onClick={handleClearFilters}
                title="Xóa bộ lọc"
                className="p-2 rounded-xl border border-surface-border text-text-sub hover:text-text-main hover:bg-surface-bg cursor-pointer"
              >
                <FilterX className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-status-error/10 border border-status-error/25 text-xs font-medium text-status-error">
            {error}
          </div>
        )}

        {/* Table */}
        <StockReceiptTable
          data={stockReceipts}
          isLoading={isLoading}
          pageSize={pageSize}
          onView={handleViewDetail}
          onEdit={handleOpenEdit}
          onComplete={handleComplete}
          onCancel={handleCancel}
          onDelete={handleDelete}
          onPageChange={setPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPage(1);
          }}
        />

        {/* Modals */}
        <StockReceiptFormModal
          isOpen={isFormOpen}
          receiptToEdit={receiptToEdit}
          categories={categories}
          isSubmitting={isSubmitting}
          onClose={() => {
            setIsFormOpen(false);
            setReceiptToEdit(null);
          }}
          onCreate={handleCreate}
          onPatch={handlePatch}
        />

        <StockReceiptDetailModal
          isOpen={isDetailOpen}
          receipt={selectedReceipt}
          isSubmitting={isSubmitting}
          onClose={() => {
            setIsDetailOpen(false);
            setSelectedReceipt(null);
          }}
          onEdit={handleOpenEdit}
          onComplete={handleComplete}
          onCancel={handleCancel}
          onDelete={handleDelete}
        />
      </main>
    </div>
  );
}
