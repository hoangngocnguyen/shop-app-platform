"use client";

import React, { useEffect, useState } from "react";
import { X, Loader2, PackagePlus, AlertCircle } from "lucide-react";
import { adminProductApi } from "@/features/admin/product/api";
import type { CategoryResponse, ProductResponse } from "@/features/admin/product/types";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { toast } from "@/common/stores/useToastStore";
import { formatDotCurrency, parseDotCurrency } from "@/common/utils/formatPrice";

interface QuickCreateProductModalProps {
  isOpen: boolean;
  categories: CategoryResponse[];
  onClose: () => void;
  onCreated: (product: ProductResponse) => void;
}

export const QuickCreateProductModal: React.FC<QuickCreateProductModalProps> = ({
  isOpen,
  categories,
  onClose,
  onCreated,
}) => {
  const [productName, setProductName] = useState("");
  const [categoryId, setCategoryId] = useState<number>(
    categories[0]?.category_id ?? 1
  );
  const [priceDisplay, setPriceDisplay] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const effectiveCategoryId =
    categories.some((c) => c.category_id === categoryId)
      ? categoryId
      : categories[0]?.category_id ?? 1;

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPriceDisplay(formatDotCurrency(e.target.value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = productName.trim();
    const numericPrice = parseDotCurrency(priceDisplay);

    if (!trimmedName) {
      setErrorMsg("Vui lòng nhập tên sản phẩm");
      return;
    }
    if (!effectiveCategoryId || effectiveCategoryId <= 0) {
      setErrorMsg("Vui lòng chọn danh mục hợp lệ");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setErrorMsg("Giá bán phải lớn hơn 0");
      return;
    }

    setIsSaving(true);
    try {
      const created = await adminProductApi.createProduct({
        product_name: trimmedName,
        category_id: effectiveCategoryId,
        price: numericPrice,
      });
      toast.success(`Đã tạo nhanh sản phẩm "${created.product_name}" (tồn kho = 0)`);
      setProductName("");
      setPriceDisplay("");
      onCreated(created);
      onClose();
    } catch (err: unknown) {
      console.error("QuickCreateProduct error:", err);
      setErrorMsg(parseErrorMessage(err, "Không thể thêm sản phẩm nhanh"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-card border border-surface-border rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-border">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <PackagePlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-text-main">
                Thêm sản phẩm nhanh
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-bg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-xs text-status-error flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Tên sản phẩm <span className="text-status-error">*</span>
            </label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="VD: Chuột không dây Logitech MX Master 3S"
              className="w-full px-3.5 py-2.5 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Danh mục <span className="text-status-error">*</span>
            </label>
            <select
              value={effectiveCategoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main outline-none focus:border-primary cursor-pointer"
            >
              {categories.length > 0 ? (
                categories.map((cat) => (
                  <option key={cat.category_id} value={cat.category_id}>
                    {cat.category_name}
                  </option>
                ))
              ) : (
                <option value={1}>Danh mục mặc định (#1)</option>
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-text-main mb-1.5">
              Giá bán niêm yết (VNĐ) <span className="text-status-error">*</span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={priceDisplay}
              onChange={handlePriceChange}
              placeholder="VD: 2.500.000"
              className="w-full px-3.5 py-2.5 text-sm bg-surface-bg border border-surface-border rounded-xl text-text-main font-mono outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl border border-surface-border text-text-sub hover:bg-surface-bg transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-primary text-primary-contrast hover:bg-primary-hover disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Tạo &amp; thêm vào phiếu</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
