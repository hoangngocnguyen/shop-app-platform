"use client";

import React from "react";
import {
  Eye,
  Edit3,
  CheckCircle2,
  XCircle,
  Trash2,
  ChevronLeft,
  ChevronRight,
  PackagePlus,
} from "lucide-react";
import type {
  PaginatedStockReceiptResponse,
  StockReceiptSummaryResponse,
} from "../types";
import { StockReceiptStatusBadge } from "./StockReceiptStatusBadge";
import { formatPrice } from "@/common/utils/formatPrice";

interface StockReceiptTableProps {
  data: PaginatedStockReceiptResponse | null;
  isLoading: boolean;
  pageSize: number;
  onView: (receipt: StockReceiptSummaryResponse) => void;
  onEdit: (receipt: StockReceiptSummaryResponse) => void;
  onComplete: (receipt: StockReceiptSummaryResponse) => void;
  onCancel: (receipt: StockReceiptSummaryResponse) => void;
  onDelete: (receipt: StockReceiptSummaryResponse) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const StockReceiptTable: React.FC<StockReceiptTableProps> = ({
  data,
  isLoading,
  pageSize: selectedPageSize,
  onView,
  onEdit,
  onComplete,
  onCancel,
  onDelete,
  onPageChange,
  onPageSizeChange,
}) => {
  const items = data?.items ?? [];
  const currentPage = data?.page ?? 1;
  const pageSize = data?.page_size ?? selectedPageSize;
  const totalPages = data?.total_pages ?? 1;
  const total = data?.total ?? 0;

  const startRow = total === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRow = Math.min(currentPage * pageSize, total);

  if (isLoading && items.length === 0) {
    return (
      <div className="bg-white border border-[var(--color-surface-border,#e2e8f0)] rounded-2xl p-6 space-y-3 shadow-sm">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-12 bg-surface-bg animate-pulse rounded-xl"
          />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-white border border-[var(--color-surface-border,#e2e8f0)] rounded-2xl p-12 text-center shadow-sm">
        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-emerald-50 border border-primary/15 text-primary flex items-center justify-center">
          <PackagePlus className="w-7 h-7" />
        </div>
        <h3 className="text-base font-bold text-text-main">
          Chưa có phiếu nhập kho nào
        </h3>
        <p className="text-xs text-text-muted mt-1">
          Hãy tạo phiếu nhập kho mới để nhập hàng theo lô và cập nhật tồn kho sản phẩm.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[var(--color-surface-border,#e2e8f0)] rounded-2xl overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full table-auto text-left border-collapse">
          <thead>
            <tr className="bg-surface-bg/80 border-b border-surface-border text-[11px] font-bold text-text-sub uppercase tracking-wider">
              <th className="py-3 px-3 whitespace-nowrap">Mã phiếu</th>
              <th className="py-3 px-3">Nhà cung cấp</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Số Lượng</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Tổng tiền</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Ngày nhập</th>
              <th className="py-3 px-3 text-center whitespace-nowrap">Trạng thái</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Thao tác</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-surface-border text-sm">
            {items.map((receipt) => {
              const isDraft = receipt.status === "DRAFT";
              const canDelete =
                receipt.status === "DRAFT" || receipt.status === "CANCELLED";

              return (
                <tr
                  key={receipt.receipt_id}
                  className="hover:bg-surface-bg/60 transition-colors"
                >
                  <td className="py-3 px-3 font-mono font-bold text-xs text-primary whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onView(receipt)}
                      className="hover:underline cursor-pointer"
                    >
                      {receipt.receipt_code}
                    </button>
                  </td>
                  <td className="py-3 px-3 font-medium text-text-main truncate max-w-[180px]">
                    {receipt.supplier_name}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs font-bold text-text-main whitespace-nowrap">
                    {receipt.total_quantity}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold text-xs text-price whitespace-nowrap">
                    {formatPrice(Number(receipt.total_amount))}
                  </td>
                  <td className="py-3 px-3 text-right text-xs text-text-sub whitespace-nowrap">
                    {formatDateTime(receipt.imported_at ?? receipt.created_at)}
                  </td>
                  <td className="py-3 px-3 text-center whitespace-nowrap">
                    <StockReceiptStatusBadge status={receipt.status} />
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onView(receipt)}
                        title="Xem chi tiết"
                        className="p-1.5 rounded-lg text-text-sub hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {isDraft && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEdit(receipt)}
                            title="Sửa phiếu nháp"
                            className="p-1.5 rounded-lg text-text-sub hover:text-amber-600 hover:bg-amber-500/10 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onComplete(receipt)}
                            title="Hoàn thành nhập kho"
                            className="p-1.5 rounded-lg text-text-sub hover:text-emerald-600 hover:bg-emerald-500/10 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancel(receipt)}
                            title="Hủy phiếu nháp"
                            className="p-1.5 rounded-lg text-text-sub hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(receipt)}
                          title="Xóa phiếu"
                          className="p-1.5 rounded-lg text-text-sub hover:text-status-error hover:bg-status-error/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-surface-border bg-white text-xs text-text-sub">
        <div className="flex items-center gap-3">
          <span>
            <strong className="text-text-main">
              {startRow}-{endRow}
            </strong>{" "}
            / {total} phiếu nhập
          </span>
          <select
            value={selectedPageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Số dòng mỗi trang"
            className="px-2.5 py-1 rounded-xl border border-surface-border bg-white text-xs font-medium text-text-main outline-none focus:border-primary cursor-pointer"
          >
            <option value={10}>10 dòng</option>
            <option value={20}>20 dòng</option>
            <option value={50}>50 dòng</option>
          </select>
        </div>

        <div className="inline-flex items-center gap-2 px-2 py-1 rounded-xl border border-surface-border bg-white">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            title="Trang trước"
            className="p-1 rounded-lg text-text-sub hover:text-text-main hover:bg-surface-bg disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-semibold text-text-main whitespace-nowrap">
            Trang {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            title="Trang sau"
            className="p-1 rounded-lg text-text-sub hover:text-text-main hover:bg-surface-bg disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
