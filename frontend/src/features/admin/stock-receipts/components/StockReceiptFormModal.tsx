"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PackagePlus,
  Save,
  X,
} from "lucide-react";
import type { CategoryResponse } from "@/features/admin/product/types";
import type {
  StockReceiptCreate,
  StockReceiptDetailResponse,
  StockReceiptPatch,
} from "../types";
import { useStockReceiptForm } from "../hooks/useStockReceiptForm";
import { QuickCreateProductModal } from "./QuickCreateProductModal";
import { ReceiptItemsTable } from "./ReceiptItemsTable";
import { ReceiptProductSearchPanel } from "./ReceiptProductSearchPanel";

interface StockReceiptFormModalProps {
  isOpen: boolean;
  receiptToEdit?: StockReceiptDetailResponse | null;
  categories: CategoryResponse[];
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: StockReceiptCreate) => Promise<void>;
  onPatch: (receiptId: number, payload: StockReceiptPatch) => Promise<void>;
}

export const StockReceiptFormModal: React.FC<StockReceiptFormModalProps> = ({
  isOpen,
  receiptToEdit,
  categories,
  isSubmitting,
  onClose,
  onCreate,
  onPatch,
}) => {
  if (!isOpen) return null;

  const modalKey = receiptToEdit
    ? `edit-${receiptToEdit.receipt_id}-${receiptToEdit.updated_at}`
    : "create";

  return (
    <StockReceiptFormBody
      key={modalKey}
      receiptToEdit={receiptToEdit}
      categories={categories}
      isSubmitting={isSubmitting}
      onClose={onClose}
      onCreate={onCreate}
      onPatch={onPatch}
    />
  );
};

type FormBodyProps = Omit<StockReceiptFormModalProps, "isOpen">;

const StockReceiptFormBody: React.FC<FormBodyProps> = ({
  receiptToEdit,
  categories,
  isSubmitting,
  onClose,
  onCreate,
  onPatch,
}) => {
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);

  const form = useStockReceiptForm({
    receiptToEdit,
    onCreate,
    onPatch,
  });

  const selectedProductIds = useMemo(
    () => new Set(form.items.map((item) => item.product_id)),
    [form.items]
  );

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/50 backdrop-blur-xs"
        onClick={onClose}
      >
        <div
          className="w-full max-w-6xl bg-surface-card border border-surface-border rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-surface-border shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <PackagePlus className="w-5 h-5" />
              </div>
              <h2 className="text-base font-bold text-text-main">
                {form.isEditMode
                  ? `Chỉnh sửa phiếu nhập ${receiptToEdit?.receipt_code}`
                  : "Tạo phiếu nhập kho mới"}
              </h2>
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
            {form.formError && (
              <div className="p-3.5 rounded-xl bg-status-error/10 border border-status-error/25 text-xs font-medium text-status-error flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{form.formError}</span>
              </div>
            )}

            {/* Metadata Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1.5">
                  Nhà cung cấp / Đối tác{" "}
                  <span className="text-status-error">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={form.supplierName}
                    onChange={(e) => form.setSupplierName(e.target.value)}
                    placeholder="VD: Công ty TNHH Phân Phối ABC"
                    className="w-full pl-3.5 pr-9 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
                  />
                  {form.supplierName && (
                    <button
                      type="button"
                      onClick={() => form.setSupplierName("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-main mb-1.5">
                  Ghi chú lô hàng
                </label>
                <input
                  type="text"
                  value={form.note}
                  onChange={(e) => form.setNote(e.target.value)}
                  placeholder="Ghi chú thêm về đợt nhập hàng..."
                  className="w-full px-3.5 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Split 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <ReceiptProductSearchPanel
                searchQuery={form.productSearch}
                onSearchChange={form.setProductSearch}
                results={form.searchResults}
                isSearching={form.isSearching}
                selectedProductIds={selectedProductIds}
                onAddProduct={form.addProductToReceipt}
                onOpenQuickCreate={() => setIsQuickCreateOpen(true)}
              />

              <ReceiptItemsTable
                items={form.items}
                totalItems={form.totalItems}
                totalQuantity={form.totalQuantity}
                totalAmount={form.totalAmount}
                onQuantityChange={form.handleQuantityChange}
                onQuantityBlur={form.handleQuantityBlur}
                onImportPriceChange={form.handleImportPriceChange}
                onRemoveItem={form.removeItem}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-end gap-2 px-3 sm:px-6 py-3 sm:py-4 border-t border-surface-border bg-surface-bg/40 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-surface-border text-text-sub hover:bg-surface-bg transition-colors cursor-pointer"
            >
              Đóng
            </button>

            {form.isEditMode ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={form.submitPatch}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-primary text-primary-contrast hover:bg-primary-hover disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Lưu thay đổi (Nháp)</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => form.submitCreate("DRAFT")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Lưu nháp</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => form.submitCreate("COMPLETED")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Hoàn thành</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <QuickCreateProductModal
        isOpen={isQuickCreateOpen}
        categories={categories}
        onClose={() => setIsQuickCreateOpen(false)}
        onCreated={(createdProduct) => {
          form.addProductToReceipt(createdProduct);
          form.prependSearchResult(createdProduct);
        }}
      />
    </>
  );
};