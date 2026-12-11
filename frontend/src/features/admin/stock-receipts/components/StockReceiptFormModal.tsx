"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Search,
  Plus,
  Trash2,
  Loader2,
  PackagePlus,
  CheckCircle2,
  Save,
  AlertCircle,
  Package,
} from "lucide-react";
import { adminProductApi } from "@/features/admin/product/api";
import type { CategoryResponse, ProductResponse } from "@/features/admin/product/types";
import type {
  StockReceiptCreate,
  StockReceiptCreateStatus,
  StockReceiptDetailResponse,
  StockReceiptPatch,
} from "../types";
import { QuickCreateProductModal } from "./QuickCreateProductModal";
import { formatPrice } from "@/common/utils/formatPrice";
import { useDebounce } from "@/hooks/useDebounce";

interface DraftReceiptItem {
  product_id: number;
  product_name: string;
  image_src?: string | null;
  current_quantity?: number;
  quantity: number;
  import_price: number;
}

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
  const isEditMode = Boolean(receiptToEdit);

  const [receiptCode, setReceiptCode] = useState(
    receiptToEdit?.receipt_code ?? ""
  );
  const [supplierName, setSupplierName] = useState(
    receiptToEdit?.supplier_name ?? ""
  );
  const [note, setNote] = useState(receiptToEdit?.note ?? "");
  const [items, setItems] = useState<DraftReceiptItem[]>(() =>
    receiptToEdit
      ? receiptToEdit.items.map((item) => ({
          product_id: item.product_id,
          product_name: item.product_name,
          image_src: item.image_src,
          quantity: item.quantity,
          import_price: Number(item.import_price),
        }))
      : []
  );
  const [formError, setFormError] = useState<string | null>(null);

  // Product Search State
  const [productSearch, setProductSearch] = useState("");
  const debouncedSearch = useDebounce(productSearch, 300);
  const [searchResults, setSearchResults] = useState<ProductResponse[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Quick Create Product Modal
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProducts = async () => {
      setIsSearching(true);
      try {
        const res = await adminProductApi.getAdminProducts({
          search: debouncedSearch.trim() || undefined,
          page: 1,
          page_size: 8,
          sort_by: "id_desc",
        });
        if (active) {
          setSearchResults(res.items ?? []);
        }
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setIsSearching(false);
      }
    };
    loadProducts();
    return () => {
      active = false;
    };
  }, [debouncedSearch]);

  const addProductToReceipt = (product: ProductResponse) => {
    setFormError(null);
    setItems((prev) => {
      const exists = prev.some((i) => i.product_id === product.product_id);
      if (exists) {
        return prev.map((i) =>
          i.product_id === product.product_id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.product_id,
          product_name: product.product_name,
          image_src: product.image_src,
          current_quantity: product.quantity,
          quantity: 1,
          import_price: Number(product.price) || 0,
        },
      ];
    });
  };

  const updateItemField = (
    productId: number,
    field: "quantity" | "import_price",
    value: number
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, [field]: value } : item
      )
    );
  };

  const removeItem = (productId: number) => {
    setItems((prev) => prev.filter((item) => item.product_id !== productId));
  };

  const totalItems = items.length;
  const totalQuantity = items.reduce(
    (sum, item) => sum + (Number.isFinite(item.quantity) ? item.quantity : 0),
    0
  );
  const totalAmount = items.reduce(
    (sum, item) =>
      sum +
      (Number.isFinite(item.quantity) ? item.quantity : 0) *
        (Number.isFinite(item.import_price) ? item.import_price : 0),
    0
  );

  const validateAndBuildItems = () => {
    if (!supplierName.trim()) {
      setFormError("Vui lòng nhập tên nhà cung cấp");
      return null;
    }
    if (items.length === 0) {
      setFormError("Phiếu nhập kho phải có ít nhất 1 sản phẩm");
      return null;
    }
    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        setFormError(
          `Số lượng nhập của "${item.product_name}" phải là số nguyên lớn hơn 0`
        );
        return null;
      }
      if (!Number.isFinite(item.import_price) || item.import_price < 0) {
        setFormError(
          `Đơn giá nhập của "${item.product_name}" phải lớn hơn hoặc bằng 0`
        );
        return null;
      }
    }
    return items.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity,
      import_price: item.import_price,
    }));
  };

  const handleSubmitCreate = async (targetStatus: StockReceiptCreateStatus) => {
    setFormError(null);
    const validItems = validateAndBuildItems();
    if (!validItems) return;

    await onCreate({
      receipt_code: receiptCode.trim() || null,
      supplier_name: supplierName.trim(),
      status: targetStatus,
      note: note.trim() || null,
      items: validItems,
    });
  };

  const handleSubmitPatch = async () => {
    if (!receiptToEdit) return;
    setFormError(null);
    const validItems = validateAndBuildItems();
    if (!validItems) return;

    await onPatch(receiptToEdit.receipt_id, {
      supplier_name: supplierName.trim(),
      note: note.trim() || null,
      items: validItems,
    });
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50 backdrop-blur-xs overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="w-full max-w-4xl bg-surface-card border border-surface-border rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-surface-border shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <PackagePlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-text-main">
                  {isEditMode
                    ? `Chỉnh sửa phiếu nhập ${receiptToEdit?.receipt_code}`
                    : "Tạo phiếu nhập kho mới"}
                </h2>
                <p className="text-xs text-text-muted">
                  Nhập sản phẩm theo lô để cập nhật tồn kho có kiểm soát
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
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {formError && (
              <div className="p-3.5 rounded-xl bg-status-error/10 border border-status-error/25 text-xs font-medium text-status-error flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Metadata Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-text-main mb-1.5">
                  Mã phiếu nhập
                </label>
                <input
                  type="text"
                  value={receiptCode}
                  disabled={isEditMode}
                  onChange={(e) => setReceiptCode(e.target.value)}
                  placeholder="Tự động tạo khi lưu"
                  className="w-full px-3.5 py-2.5 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary disabled:opacity-60 font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-text-main mb-1.5">
                  Nhà cung cấp / Đối tác{" "}
                  <span className="text-status-error">*</span>
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="VD: Công ty TNHH Phân Phối ABC"
                  className="w-full px-3.5 py-2.5 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-main mb-1.5">
                Ghi chú lô hàng
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú thêm về đợt nhập hàng..."
                className="w-full px-3.5 py-2 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary resize-none"
              />
            </div>

            {/* Product Search & Quick Add */}
            <div className="bg-surface-bg/60 border border-surface-border rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Tìm kiếm sản phẩm theo tên để thêm vào phiếu..."
                    className="w-full pl-10 pr-3.5 py-2 text-sm bg-surface-card border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsQuickCreateOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-primary/10 text-primary hover:bg-primary/15 border border-primary/20 transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm sản phẩm nhanh</span>
                </button>
              </div>

              {/* Search Results */}
              <div className="max-h-44 overflow-y-auto divide-y divide-surface-border rounded-xl border border-surface-border bg-surface-card">
                {isSearching ? (
                  <div className="p-4 text-center text-xs text-text-muted flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang tìm sản phẩm...</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-text-muted">
                    Không tìm thấy sản phẩm phù hợp. Bạn có thể bấm &quot;Thêm sản phẩm nhanh&quot;.
                  </div>
                ) : (
                  searchResults.map((product) => {
                    const alreadyAdded = items.some(
                      (i) => i.product_id === product.product_id
                    );
                    return (
                      <div
                        key={product.product_id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2 hover:bg-surface-bg/60 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {product.image_src ? (
                            <img
                              src={product.image_src}
                              alt={product.product_name}
                              className="w-9 h-9 rounded-lg object-cover border border-surface-border shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-surface-bg border border-surface-border flex items-center justify-center text-text-muted shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-text-main truncate">
                              {product.product_name}
                            </p>
                            <p className="text-[11px] text-text-muted">
                              Tồn kho: <strong>{product.quantity}</strong> · Giá bán:{" "}
                              {formatPrice(Number(product.price))}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => addProductToReceipt(product)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                            alreadyAdded
                              ? "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15"
                              : "bg-primary text-primary-contrast hover:bg-primary-hover"
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{alreadyAdded ? "Tăng SL" : "Chọn"}</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Selected Items Table */}
            <div className="border border-surface-border rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-surface-bg/70 border-b border-surface-border flex items-center justify-between">
                <span className="text-xs font-bold text-text-sub uppercase tracking-wider">
                  Danh sách sản phẩm trong lô ({totalItems})
                </span>
                <span className="text-xs text-text-sub">
                  Tổng SL: <strong className="text-text-main">{totalQuantity}</strong>{" "}
                  · Tổng tiền:{" "}
                  <strong className="text-price font-mono">
                    {formatPrice(totalAmount)}
                  </strong>
                </span>
              </div>

              {items.length === 0 ? (
                <div className="p-6 text-center text-xs text-text-muted">
                  Chưa có sản phẩm nào được chọn. Hãy tìm hoặc thêm nhanh sản phẩm ở trên.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-surface-border bg-surface-bg/40 text-text-sub">
                        <th className="py-2.5 px-3">Sản phẩm</th>
                        <th className="py-2.5 px-3 w-28">Số lượng</th>
                        <th className="py-2.5 px-3 w-40">Đơn giá nhập (VNĐ)</th>
                        <th className="py-2.5 px-3 text-right">Thành tiền</th>
                        <th className="py-2.5 px-3 w-12 text-right">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-border">
                      {items.map((item) => {
                        const subtotal =
                          (Number(item.quantity) || 0) *
                          (Number(item.import_price) || 0);
                        return (
                          <tr key={item.product_id}>
                            <td className="py-2.5 px-3 font-medium text-text-main">
                              {item.product_name}
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) =>
                                  updateItemField(
                                    item.product_id,
                                    "quantity",
                                    Math.max(1, parseInt(e.target.value || "1", 10))
                                  )
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-surface-border bg-surface-bg text-text-main font-mono outline-none focus:border-primary"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                min={0}
                                step={1000}
                                value={item.import_price}
                                onChange={(e) =>
                                  updateItemField(
                                    item.product_id,
                                    "import_price",
                                    Math.max(0, Number(e.target.value || 0))
                                  )
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-surface-border bg-surface-bg text-text-main font-mono outline-none focus:border-primary"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-price">
                              {formatPrice(subtotal)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => removeItem(item.product_id)}
                                className="p-1.5 rounded-lg text-text-muted hover:text-status-error hover:bg-status-error/10 transition-colors cursor-pointer"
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
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-surface-border bg-surface-bg/40 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-surface-border text-text-sub hover:bg-surface-bg transition-colors cursor-pointer"
            >
              Đóng
            </button>

            {isEditMode ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmitPatch}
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
                  onClick={() => handleSubmitCreate("DRAFT")}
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
                  onClick={() => handleSubmitCreate("COMPLETED")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Hoàn thành nhập kho</span>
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
          addProductToReceipt(createdProduct);
          setSearchResults((prev) => [createdProduct, ...prev]);
        }}
      />
    </>
  );
};
