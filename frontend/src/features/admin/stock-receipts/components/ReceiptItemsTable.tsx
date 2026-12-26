"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import {
  formatDotCurrency,
  formatPrice,
  parseDotCurrency,
} from "@/common/utils/formatPrice";
import type { DraftReceiptItem } from "../hooks/useStockReceiptForm";

interface ReceiptItemsTableProps {
  items: DraftReceiptItem[];
  totalItems: number;
  totalQuantity: number;
  totalAmount: number;
  onQuantityChange: (productId: number, rawValue: string) => void;
  onQuantityBlur: (productId: number) => void;
  onImportPriceChange: (productId: number, price: number) => void;
  onRemoveItem: (productId: number) => void;
}

export const ReceiptItemsTable: React.FC<ReceiptItemsTableProps> = ({
  items,
  totalItems,
  totalQuantity,
  totalAmount,
  onQuantityChange,
  onQuantityBlur,
  onImportPriceChange,
  onRemoveItem,
}) => {
  return (
    <div className="lg:col-span-7 border border-surface-border rounded-2xl overflow-hidden flex flex-col bg-surface-card">
      <div className="px-4 py-3 bg-surface-bg/70 border-b border-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <span className="text-xs font-bold text-text-main uppercase tracking-wider whitespace-nowrap">
          Sản phẩm trong phiếu ({totalItems})
        </span>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-sub">
          <span className="whitespace-nowrap">
            Tổng SL: <strong className="text-text-main">{totalQuantity}</strong>
          </span>
          <span className="text-text-muted">·</span>
          <span className="whitespace-nowrap">
            Tổng tiền:{" "}
            <strong className="text-price font-mono">
              {formatPrice(totalAmount)}
            </strong>
          </span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-text-sub">
          Chưa có sản phẩm nào. Hãy chọn sản phẩm để thêm.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="sm:hidden flex-1 max-h-80 overflow-y-auto divide-y divide-surface-border">
            {items.map((item) => {
              const subtotal =
                (Number(item.quantity) || 0) * (Number(item.import_price) || 0);
              return (
                <article key={item.product_id} className="p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 text-sm font-semibold text-text-main break-words">
                      {item.product_name}
                    </p>
                    <button
                      type="button"
                      aria-label={`Xóa ${item.product_name}`}
                      onClick={() => onRemoveItem(item.product_id)}
                      className="p-1.5 rounded-lg text-text-sub hover:text-status-error hover:bg-status-error/10 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <label className="text-text-sub self-center">Số lượng</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={item.quantity === "" ? "" : String(item.quantity)}
                      onChange={(e) =>
                        onQuantityChange(item.product_id, e.target.value)
                      }
                      onBlur={() => onQuantityBlur(item.product_id)}
                      placeholder="1"
                      className="w-full min-w-0 px-2 py-1.5 rounded-lg border border-surface-border bg-surface-bg text-text-main font-mono outline-none focus:border-primary"
                    />
                    <label className="text-text-sub self-center">
                      Đơn giá nhập
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={
                        item.import_price > 0
                          ? formatDotCurrency(item.import_price)
                          : ""
                      }
                      onChange={(e) =>
                        onImportPriceChange(
                          item.product_id,
                          parseDotCurrency(e.target.value)
                        )
                      }
                      placeholder="0"
                      className="w-full min-w-0 px-2 py-1.5 rounded-lg border border-surface-border bg-surface-bg text-text-main font-mono outline-none focus:border-primary"
                    />
                    <span className="text-text-sub self-center">Thành tiền</span>
                    <span className="text-right font-mono font-bold text-price self-center">
                      {formatPrice(subtotal)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden sm:block flex-1 max-h-80 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-surface-border bg-surface-bg/50 text-text-main font-semibold sticky top-0">
                  <th className="py-2.5 px-3">Sản phẩm</th>
                  <th className="py-2.5 px-2.5 w-24">Số lượng</th>
                  <th className="py-2.5 px-2.5 w-32">Đơn giá nhập</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">
                    Thành tiền
                  </th>
                  <th className="py-2.5 px-2 w-10 text-center">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((item) => {
                  const subtotal =
                    (Number(item.quantity) || 0) *
                    (Number(item.import_price) || 0);
                  return (
                    <tr key={item.product_id}>
                      <td className="py-2.5 px-3 font-medium text-text-main max-w-[180px] truncate">
                        {item.product_name}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.quantity === "" ? "" : String(item.quantity)}
                          onChange={(e) =>
                            onQuantityChange(item.product_id, e.target.value)
                          }
                          onBlur={() => onQuantityBlur(item.product_id)}
                          placeholder="1"
                          className="w-full px-2 py-1.5 rounded-lg border border-surface-border bg-surface-bg text-text-main font-mono outline-none focus:border-primary"
                        />
                      </td>
                      <td className="py-2.5 px-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={
                            item.import_price > 0
                              ? formatDotCurrency(item.import_price)
                              : ""
                          }
                          onChange={(e) =>
                            onImportPriceChange(
                              item.product_id,
                              parseDotCurrency(e.target.value)
                            )
                          }
                          placeholder="0"
                          className="w-full px-2 py-1.5 rounded-lg border border-surface-border bg-surface-bg text-text-main font-mono outline-none focus:border-primary"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-price whitespace-nowrap">
                        {formatPrice(subtotal)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product_id)}
                          className="p-1.5 rounded-lg text-text-sub hover:text-status-error hover:bg-status-error/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};