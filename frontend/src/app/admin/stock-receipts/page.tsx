"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  Filter,
  Calendar,
  X,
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
import { printStockReceipt } from "@/features/admin/stock-receipts/utils/printStockReceipt";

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
  const [isDateFilterOpen, setIsDateFilterOpen] = useState(false);
  const dateFilterRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [receiptToEdit, setReceiptToEdit] =
    useState<StockReceiptDetailResponse | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    void fetchCategories(true).then((options) => {
      if (options === null) toast.error("Không thể tải danh sách danh mục.");
    });
  }, [fetchCategories]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dateFilterRef.current &&
        !dateFilterRef.current.contains(event.target as Node)
      ) {
        setIsDateFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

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

  const handlePrint = async (receipt: StockReceiptSummaryResponse) => {
    const detail = await fetchStockReceiptDetail(receipt.receipt_id);
    if (!detail) {
      toast.error(useStockReceiptStore.getState().error || "Không thể tải dữ liệu để in phiếu");
      return;
    }
    const ok = printStockReceipt(detail);
    if (!ok) {
      toast.error("Trình duyệt đang chặn cửa sổ bật lên (Popup). Vui lòng cho phép popup để in phiếu.");
    }
  };

  const handlePrintSelected = async (receipts: StockReceiptSummaryResponse[]) => {
    // Open each print window during the click gesture so browsers do not block the batch.
    const printWindows = receipts.map(() => window.open("", "_blank", "width=920,height=720"));
    if (printWindows.some((printWindow) => !printWindow)) {
      printWindows.forEach((printWindow) => printWindow?.close());
      toast.error("Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup để in phiếu.");
      return;
    }
    const results = await Promise.all(receipts.map((receipt) => fetchStockReceiptDetail(receipt.receipt_id)));
    results.forEach((detail, index) => {
      const printWindow = printWindows[index];
      if (detail && printWindow) printStockReceipt(detail, printWindow);
      else printWindow?.close();
    });
    if (results.some((detail) => !detail)) {
      toast.error("Không thể tải dữ liệu một số phiếu đã chọn để in.");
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

  const toIsoDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const applyDatePreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setFromDate(toIsoDate(start));
    setToDate(toIsoDate(end));
    setPage(1);
    setIsDateFilterOpen(false);
  };

  const handleClearDateFilter = () => {
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const hasDateFilter = Boolean(fromDate || toDate);

  const dateFilterLabel = (() => {
    if (fromDate && toDate) return `${fromDate.slice(5).replace("-", "/")} - ${toDate.slice(5).replace("-", "/")}`;
    if (fromDate) return `Từ ${fromDate.slice(5).replace("-", "/")}`;
    if (toDate) return `Đến ${toDate.slice(5).replace("-", "/")}`;
    return "Lọc ngày";
  })();

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Filters & Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative w-full sm:w-56 lg:w-64">
            <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm mã phiếu, nhà cung cấp..."
              className="w-full pl-10 pr-3.5 py-2 text-sm bg-white border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StockReceiptStatus | "ALL");
              setPage(1);
            }}
            className="flex-1 sm:flex-none px-3 py-2 text-sm bg-white border border-surface-border rounded-xl text-text-main outline-none focus:border-primary cursor-pointer"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="DRAFT">Nháp</option>
            <option value="COMPLETED">Hoàn thành</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>

          {/* Date Range Filter Popover */}
          <div ref={dateFilterRef} className="relative">
            <button
              type="button"
              onClick={() => setIsDateFilterOpen((prev) => !prev)}
              title="Lọc theo khoảng ngày"
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                hasDateFilter
                  ? "bg-primary/10 border-primary/40 text-primary font-semibold"
                  : "bg-white border-surface-border text-text-main hover:bg-surface-bg"
              }`}
            >
              <Filter className="w-4 h-4" />
              <span>{dateFilterLabel}</span>
              {hasDateFilter && (
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClearDateFilter();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      handleClearDateFilter();
                    }
                  }}
                  className="ml-0.5 p-0.5 rounded-full hover:bg-primary/20"
                  title="Xóa lọc ngày"
                >
                  <X className="w-3.5 h-3.5" />
                </span>
              )}
            </button>

            {isDateFilterOpen && (
              <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 z-30 w-72 max-w-[calc(100vw-2rem)] bg-white border border-surface-border rounded-2xl shadow-xl p-4 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-text-main flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-primary" />
                    <span>Khoảng thời gian</span>
                  </span>
                  {hasDateFilter && (
                    <button
                      type="button"
                      onClick={handleClearDateFilter}
                      className="text-[11px] font-semibold text-status-error hover:underline cursor-pointer"
                    >
                      Xóa lọc
                    </button>
                  )}
                </div>

                {/* Quick Presets */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => applyDatePreset(7)}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-surface-border bg-surface-bg/70 text-text-main hover:border-primary hover:text-primary transition-colors cursor-pointer"
                  >
                    7 ngày gần nhất
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDatePreset(30)}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-surface-border bg-surface-bg/70 text-text-main hover:border-primary hover:text-primary transition-colors cursor-pointer"
                  >
                    Tháng gần nhất
                  </button>
                </div>

                {/* Custom From - To */}
                <div className="space-y-2 pt-2 border-t border-surface-border">
                  <div>
                    <label className="block text-[11px] font-semibold text-text-sub mb-1">
                      Từ ngày
                    </label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => {
                        setFromDate(e.target.value);
                        setPage(1);
                      }}
                      className="w-full px-3 py-1.5 text-xs bg-surface-bg border border-surface-border rounded-lg text-text-main outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-text-sub mb-1">
                      Đến ngày
                    </label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => {
                        setToDate(e.target.value);
                        setPage(1);
                      }}
                      className="w-full px-3 py-1.5 text-xs bg-surface-bg border border-surface-border rounded-lg text-text-main outline-none focus:border-primary"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast shadow-sm hover:bg-primary-hover transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo phiếu</span>
        </button>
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
        onPrint={handlePrint}
        onPrintSelected={handlePrintSelected}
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
    </div>
  );
}
