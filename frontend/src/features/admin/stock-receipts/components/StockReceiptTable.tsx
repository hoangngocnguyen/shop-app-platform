"use client";

import React, { useState } from "react";
import {
  Edit3,
  CheckCircle2,
  XCircle,
  Trash2,
  PackagePlus,
  Printer,
} from "lucide-react";
import { Pagination } from "@/components/ui/Pagination";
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
  onPrint: (receipt: StockReceiptSummaryResponse) => void;
  onPrintSelected: (receipts: StockReceiptSummaryResponse[]) => void;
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
  onPrint,
  onPrintSelected,
  onEdit,
  onComplete,
  onCancel,
  onDelete,
  onPageChange,
  onPageSizeChange,
}) => {
  const items = data?.items ?? [];
  const currentPage = data?.page ?? 1;
  const totalPages = data?.total_pages ?? 1;
  const total = data?.total ?? 0;
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const selectedReceipts = items.filter((receipt) => selectedIds.includes(receipt.receipt_id));
  const toggleSelected = (receiptId: number) => setSelectedIds((current) =>
    current.includes(receiptId) ? current.filter((id) => id !== receiptId) : [...current, receiptId]
  );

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
      <div className="bg-white border border-[var(--color-surface-border,#e2e8f0)] rounded-2xl p-10 text-center shadow-sm">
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

  const renderActions = (receipt: StockReceiptSummaryResponse) => {
    const isDraft = receipt.status === "DRAFT";
    const canDelete =
      receipt.status === "DRAFT" || receipt.status === "CANCELLED";

    return (
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => onPrint(receipt)}
          title="In phiếu nhập kho"
          className="p-1.5 rounded-lg text-text-sub hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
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
    );
  };

  return (
    <div className="bg-white border border-[var(--color-surface-border,#e2e8f0)] rounded-2xl overflow-hidden shadow-sm">
      {/* Mobile: Danh sách thẻ (< md) */}
      <div className="divide-y divide-surface-border md:hidden">
        {items.map((receipt) => (
          <article key={receipt.receipt_id} className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <input aria-label={`Chọn in ${receipt.receipt_code}`} type="checkbox" checked={selectedIds.includes(receipt.receipt_id)} onChange={() => toggleSelected(receipt.receipt_id)} className="accent-primary" />
              <button
                type="button"
                onClick={() => onView(receipt)}
                className="font-mono font-bold text-sm text-primary hover:underline cursor-pointer"
              >
                {receipt.receipt_code}
              </button>
              <span className="text-xs text-text-muted whitespace-nowrap">
                {formatDateTime(receipt.imported_at ?? receipt.created_at)}
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-text-main break-words">
                {receipt.supplier_name}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-text-sub">
                <span>
                  Số lượng:{" "}
                  <strong className="text-text-main font-mono">
                    {receipt.total_quantity}
                  </strong>
                </span>
                <span>·</span>
                <StockReceiptStatusBadge status={receipt.status} />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-surface-border/60">
              <span className="font-mono font-bold text-sm text-price">
                {formatPrice(Number(receipt.total_amount))}
              </span>
              {renderActions(receipt)}
            </div>
          </article>
        ))}
      </div>

      {/* Tablet & Desktop: Bảng đầy đủ (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full table-auto text-left border-collapse">
          <thead>
            <tr className="bg-surface-bg/80 border-b border-surface-border text-[11px] font-bold text-text-sub uppercase tracking-wider">
              <th className="py-3 px-2.5 lg:px-3"><span className="sr-only">Chọn in</span></th>
              <th className="py-3 px-2.5 lg:px-3 whitespace-nowrap">Mã phiếu</th>
              <th className="py-3 px-2.5 lg:px-3">Nhà cung cấp</th>
              <th className="py-3 px-2.5 lg:px-3 text-right whitespace-nowrap">SL</th>
              <th className="py-3 px-2.5 lg:px-3 text-right whitespace-nowrap">Tổng tiền</th>
              <th className="py-3 px-2.5 lg:px-3 text-right whitespace-nowrap">Ngày nhập</th>
              <th className="py-3 px-2.5 lg:px-3 text-center whitespace-nowrap">Trạng thái</th>
              <th className="py-3 px-2.5 lg:px-3 text-right whitespace-nowrap">Thao tác</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-surface-border text-sm">
            {items.map((receipt) => (
              <tr
                key={receipt.receipt_id}
                className="hover:bg-surface-bg/60 transition-colors"
              >
                <td className="py-3 px-2.5 lg:px-3"><input aria-label={`Chọn in ${receipt.receipt_code}`} type="checkbox" checked={selectedIds.includes(receipt.receipt_id)} onChange={() => toggleSelected(receipt.receipt_id)} className="accent-primary" /></td>
                <td className="py-3 px-2.5 lg:px-3 font-mono font-bold text-xs text-primary whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => onView(receipt)}
                    className="hover:underline cursor-pointer"
                  >
                    {receipt.receipt_code}
                  </button>
                </td>
                <td className="py-3 px-2.5 lg:px-3 font-medium text-text-main truncate max-w-[140px] lg:max-w-[200px]">
                  {receipt.supplier_name}
                </td>
                <td className="py-3 px-2.5 lg:px-3 text-right font-mono text-xs font-bold text-text-main whitespace-nowrap">
                  {receipt.total_quantity}
                </td>
                <td className="py-3 px-2.5 lg:px-3 text-right font-mono font-bold text-xs text-price whitespace-nowrap">
                  {formatPrice(Number(receipt.total_amount))}
                </td>
                <td className="py-3 px-2.5 lg:px-3 text-right text-xs text-text-sub whitespace-nowrap">
                  {formatDateTime(receipt.imported_at ?? receipt.created_at)}
                </td>
                <td className="py-3 px-2.5 lg:px-3 text-center whitespace-nowrap">
                  <StockReceiptStatusBadge status={receipt.status} />
                </td>
                <td className="py-3 px-2.5 lg:px-3 whitespace-nowrap">
                  {renderActions(receipt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedReceipts.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-surface-border bg-surface-bg/50">
          <span className="text-sm text-text-sub">Đã chọn {selectedReceipts.length} phiếu</span>
          <button type="button" onClick={() => onPrintSelected(selectedReceipts)} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover cursor-pointer">
            <Printer className="w-4 h-4" /> In phiếu đã chọn
          </button>
        </div>
      )}

      {/* Shared Pagination */}
      <Pagination
        currentPage={currentPage}
        pageSize={selectedPageSize}
        totalItems={total}
        totalPages={totalPages}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        itemLabel="phiếu nhập"
        isLoading={isLoading}
      />
    </div>
  );
};
