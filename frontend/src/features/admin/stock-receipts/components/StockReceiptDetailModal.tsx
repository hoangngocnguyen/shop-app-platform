"use client";

import React from "react";
import {
  X,
  Edit3,
  CheckCircle2,
  XCircle,
  Trash2,
  Package,
  Calendar,
  Building2,
  FileText,
  Printer,
} from "lucide-react";
import type { StockReceiptDetailResponse } from "../types";
import { StockReceiptStatusBadge } from "./StockReceiptStatusBadge";
import { formatPrice } from "@/common/utils/formatPrice";
import { printStockReceipt } from "../utils/printStockReceipt";
import { toast } from "@/common/stores/useToastStore";

interface StockReceiptDetailModalProps {
  isOpen: boolean;
  receipt: StockReceiptDetailResponse | null;
  isSubmitting: boolean;
  onClose: () => void;
  onEdit: (receipt: StockReceiptDetailResponse) => void;
  onComplete: (receipt: StockReceiptDetailResponse) => void;
  onCancel: (receipt: StockReceiptDetailResponse) => void;
  onDelete: (receipt: StockReceiptDetailResponse) => void;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN");
}

export const StockReceiptDetailModal: React.FC<StockReceiptDetailModalProps> = ({
  isOpen,
  receipt,
  isSubmitting,
  onClose,
  onEdit,
  onComplete,
  onCancel,
  onDelete,
}) => {
  if (!isOpen || !receipt) return null;

  const isDraft = receipt.status === "DRAFT";
  const canDelete =
    receipt.status === "DRAFT" || receipt.status === "CANCELLED";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/50 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-surface-card border border-surface-border rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-surface-border shrink-0">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-bold font-mono text-primary break-all">
                  {receipt.receipt_code}
                </h2>
                <StockReceiptStatusBadge status={receipt.status} />
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                Chi tiết phiếu nhập kho theo lô
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-text-muted hover:text-text-main hover:bg-surface-bg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-bg/60 border border-surface-border rounded-2xl p-4 text-xs">
            <div className="flex items-start gap-2.5">
              <Building2 className="w-4 h-4 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-text-muted">Nhà cung cấp</p>
                <p className="font-semibold text-text-main text-sm">
                  {receipt.supplier_name}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-text-muted">Ngày nhập</p>
                <p className="font-semibold text-text-main text-sm">
                  {formatDateTime(receipt.imported_at ?? receipt.created_at)}
                </p>
              </div>
            </div>

            {receipt.note && (
              <div className="sm:col-span-2 flex items-start gap-2.5 pt-2 border-t border-surface-border">
                <FileText className="w-4 h-4 text-text-muted mt-0.5 shrink-0" />
                <div>
                  <p className="text-text-muted">Ghi chú</p>
                  <p className="text-text-main">{receipt.note}</p>
                </div>
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="border border-surface-border rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-surface-bg/70 border-b border-surface-border flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between text-xs">
              <span className="font-bold text-text-sub uppercase tracking-wider">
                Sản phẩm trong lô ({receipt.total_items})
              </span>
              <span className="text-text-sub">
                Tổng SL:{" "}
                <strong className="text-text-main">{receipt.total_quantity}</strong>{" "}
                · Tổng tiền:{" "}
                <strong className="text-price font-mono">
                  {formatPrice(Number(receipt.total_amount))}
                </strong>
              </span>
            </div>

            <div className="sm:hidden divide-y divide-surface-border">
              {receipt.items.map((item) => (
                <article key={item.item_id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {item.image_src ? (
                      <img src={item.image_src} alt={item.product_name} className="w-12 h-12 rounded-lg object-cover border border-surface-border shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-surface-bg border border-surface-border flex items-center justify-center text-text-muted shrink-0"><Package className="w-5 h-5" /></div>
                    )}
                    <span className="min-w-0 font-medium text-sm text-text-main break-words">{item.product_name}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 pl-[60px] text-xs">
                    <span className="text-text-muted">Số lượng</span>
                    <span className="text-right font-mono font-semibold text-text-main">{item.quantity}</span>
                    <span className="text-text-muted">Đơn giá</span>
                    <span className="text-right font-mono text-text-sub">{formatPrice(Number(item.import_price))}</span>
                    <span className="text-text-muted">Thành tiền</span>
                    <span className="text-right font-mono font-bold text-price">{formatPrice(Number(item.subtotal))}</span>
                  </div>
                </article>
              ))}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-surface-border bg-surface-bg/40 text-text-sub">
                    <th className="py-2.5 px-4">Sản phẩm</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Số lượng</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Đơn giá</th>
                    <th className="py-2.5 px-4 text-right whitespace-nowrap">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border">
                  {receipt.items.map((item) => (
                    <tr key={item.item_id}>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {item.image_src ? (
                            <img
                              src={item.image_src}
                              alt={item.product_name}
                              className="w-9 h-9 rounded-lg object-cover border border-surface-border shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-surface-bg border border-surface-border flex items-center justify-center text-text-muted shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <span className="font-medium text-text-main">
                            {item.product_name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-text-main">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-text-sub">
                        {formatPrice(Number(item.import_price))}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-price">
                        {formatPrice(Number(item.subtotal))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 sm:px-6 py-4 border-t border-surface-border bg-surface-bg/40 shrink-0">
          {isDraft && (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onEdit(receipt)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-surface-border bg-surface-card text-text-main hover:bg-surface-bg transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Sửa</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onCancel(receipt)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Hủy phiếu</span>
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onComplete(receipt)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Hoàn thành</span>
              </button>
            </>
          )}

          {canDelete && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onDelete(receipt)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-status-error/30 text-status-error hover:bg-status-error/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const ok = printStockReceipt(receipt);
              if (!ok) {
                toast.error("Trình duyệt đang chặn cửa sổ bật lên (Popup). Vui lòng cho phép popup để in phiếu.");
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In phiếu</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-xl border border-surface-border text-text-sub hover:bg-surface-bg transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
