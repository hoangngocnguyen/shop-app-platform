"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, X } from "lucide-react";
import type { ProductResponse } from "@/features/admin/product/types";
import type { FlashSaleProductCandidate } from "@/features/flash-sale/types";
import { ApplyFlashSaleDefaultsDialog } from "./ApplyFlashSaleDefaultsDialog";
import { ProductPicker } from "./ProductPicker";
import { SelectedProductsEditor } from "./SelectedProductsEditor";
import {
  flashSaleItemDefaultsSchema,
  type FlashSaleItemDefaults,
  type FlashSaleItemFormValues,
} from "@/features/flash-sale/schemas/flash-sale-schema";
import { useFlashSaleItemDrafts } from "../../hooks/useFlashSaleItemDrafts";

interface AddFlashSaleItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (payload: FlashSaleItemFormValues[]) => Promise<void> | void;
  products: ProductResponse[];
  unavailableProductIds?: ReadonlySet<number>;
  scheduleConflicts?: Record<number, FlashSaleProductCandidate["schedule_conflicts"]>;
}

const DEFAULT_VALUES: FlashSaleItemDefaults = {
  discount_percent: 30,
  flash_quantity: 10,
  limit_per_user: 1,
  allow_cod: false,
};

export const AddFlashSaleItemModal = ({
  isOpen,
  onClose,
  onConfirm,
  products,
  unavailableProductIds = new Set<number>(),
  scheduleConflicts = {},
}: AddFlashSaleItemModalProps) => {
  const [showApplyConfirmation, setShowApplyConfirmation] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof flashSaleItemDefaultsSchema>, unknown, FlashSaleItemDefaults>({
    resolver: zodResolver(flashSaleItemDefaultsSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onChange",
  });
  const {
    selectedIds,
    selectedProducts,
    toggleProduct,
    updateProduct,
    removeProduct,
    applyDefaults,
    clear,
  } = useFlashSaleItemDrafts(products);

  const discountPercent = useWatch({ control, name: "discount_percent" });
  const flashQuantity = useWatch({ control, name: "flash_quantity" });
  const limitPerUser = useWatch({ control, name: "limit_per_user" });
  const allowCod = useWatch({ control, name: "allow_cod" });

  const defaults = useMemo<FlashSaleItemDefaults>(() => ({
    discount_percent: Number(discountPercent),
    flash_quantity: Number(flashQuantity),
    limit_per_user: Number(limitPerUser),
    allow_cod: Boolean(allowCod),
  }), [allowCod, discountPercent, flashQuantity, limitPerUser]);

  const defaultsValidation = flashSaleItemDefaultsSchema.safeParse(defaults);
  const defaultsErrors = defaultsValidation.success
    ? []
    : [...new Set(defaultsValidation.error.issues.map((issue) => issue.message))];
  const stockConflicts = selectedProducts
    .filter(({ product }) => defaults.flash_quantity > product.quantity)
    .map(({ product }) => product);

  const close = useCallback(() => {
    if (isSubmitting) return;
    reset(DEFAULT_VALUES);
    clear();
    setShowApplyConfirmation(false);
    onClose();
  }, [clear, isSubmitting, onClose, reset]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (showApplyConfirmation) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [close, isOpen, showApplyConfirmation]);

  const getItemErrors = useCallback(({ product, values }: (typeof selectedProducts)[number]) => {
    const result: string[] = [];
    if (!Number.isInteger(values.discount_percent) || values.discount_percent < 1 || values.discount_percent > 99) {
      result.push("Giảm giá phải là số nguyên từ 1% đến 99%.");
    }
    if (!Number.isInteger(values.flash_quantity) || values.flash_quantity < 1) {
      result.push("Quota phải là số nguyên lớn hơn 0.");
    } else if (values.flash_quantity > product.quantity) {
      result.push(`Quota vượt tồn kho hiện tại (${product.quantity}).`);
    }
    if (!Number.isInteger(values.limit_per_user) || values.limit_per_user < 1) {
      result.push("Giới hạn mỗi khách phải là số nguyên lớn hơn 0.");
    }
    return result;
  }, []);

  const hasItemErrors = selectedProducts.some((item) => getItemErrors(item).length > 0);

  const confirmApplyDefaults = () => {
    if (!defaultsValidation.success || stockConflicts.length > 0) return;
    applyDefaults(defaults);
    setShowApplyConfirmation(false);
  };

  const submit = async (values: FlashSaleItemDefaults) => {
    if (selectedProducts.length === 0 || hasItemErrors) return;
    const payload = selectedProducts.map(({ product, values: itemValues }) => ({
      ...values,
      product_id: product.product_id,
      ...itemValues,
    }));
    await onConfirm(payload);
    reset(DEFAULT_VALUES);
    clear();
    setShowApplyConfirmation(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-flash-sale-items-title"
        className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-2xl sm:rounded-3xl"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-surface-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div>
            <h2 id="add-flash-sale-items-title" className="text-base font-bold text-text-main sm:text-lg">Thêm sản phẩm vào Flash Sale</h2>
            <p className="mt-0.5 text-xs text-text-muted">Chọn sản phẩm, kiểm tra tồn kho và thiết lập ưu đãi.</p>
          </div>
          <button ref={closeButtonRef} type="button" onClick={close} disabled={isSubmitting} aria-label="Đóng" className="grid min-h-10 min-w-10 place-items-center rounded-lg text-text-muted transition hover:bg-surface-hover hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit(submit)} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
            <ProductPicker
              products={products}
              selectedIds={new Set(selectedIds)}
              unavailableProductIds={unavailableProductIds}
          scheduleConflicts={scheduleConflicts}
              disabled={isSubmitting}
              onToggle={(product) => toggleProduct(product, defaults)}
            />

            <fieldset disabled={isSubmitting} className="space-y-3 rounded-2xl border border-surface-border p-3.5 sm:p-4">
              <legend className="px-1 text-sm font-semibold text-text-main">Thiết lập mặc định khi chọn sản phẩm</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="text-xs font-semibold text-text-sub">
                  Giảm giá (%)
                  <input type="number" min={1} max={99} step={1} {...register("discount_percent", { valueAsNumber: true })} className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-surface-bg px-3 text-sm font-normal text-text-main outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20" aria-invalid={Boolean(errors.discount_percent)} aria-describedby={errors.discount_percent ? "flash-default-discount-error" : undefined} />
                  {errors.discount_percent && <span id="flash-default-discount-error" className="mt-1 block font-normal text-status-error">{errors.discount_percent.message}</span>}
                </label>
                <label className="text-xs font-semibold text-text-sub">
                  Quota mỗi sản phẩm
                  <input type="number" min={1} step={1} {...register("flash_quantity", { valueAsNumber: true })} className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-surface-bg px-3 text-sm font-normal text-text-main outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20" aria-invalid={Boolean(errors.flash_quantity)} aria-describedby={errors.flash_quantity ? "flash-default-quantity-error" : undefined} />
                  {errors.flash_quantity && <span id="flash-default-quantity-error" className="mt-1 block font-normal text-status-error">{errors.flash_quantity.message}</span>}
                </label>
                <label className="text-xs font-semibold text-text-sub">
                  Giới hạn mỗi khách
                  <input type="number" min={1} step={1} {...register("limit_per_user", { valueAsNumber: true })} className="mt-1.5 min-h-11 w-full rounded-xl border border-surface-border bg-surface-bg px-3 text-sm font-normal text-text-main outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20" aria-invalid={Boolean(errors.limit_per_user)} aria-describedby={errors.limit_per_user ? "flash-default-limit-error" : undefined} />
                  {errors.limit_per_user && <span id="flash-default-limit-error" className="mt-1 block font-normal text-status-error">{errors.limit_per_user.message}</span>}
                </label>
              </div>
              <label className="flex min-h-11 items-center gap-2 text-sm text-text-main">
                <input type="checkbox" {...register("allow_cod")} className="h-4 w-4 rounded border-surface-border text-primary focus:ring-primary" />
                Cho phép thanh toán khi nhận hàng (COD)
              </label>
            </fieldset>

            <SelectedProductsEditor
              items={selectedProducts}
              disabled={isSubmitting}
              onApplyAll={() => setShowApplyConfirmation(true)}
              onChange={updateProduct}
              onRemove={removeProduct}
              getErrors={getItemErrors}
            />
            {selectedProducts.length === 0 && (
              <p role="status" className="text-xs text-text-muted">Chưa có sản phẩm nào được chọn.</p>
            )}
          </div>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-surface-border bg-surface-card px-4 py-3.5 sm:px-6">
            <p className="text-xs text-text-muted">Đã chọn {selectedProducts.length} sản phẩm</p>
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={close} disabled={isSubmitting} className="min-h-11 rounded-xl border border-surface-border px-4 py-2 text-sm font-medium text-text-main transition hover:bg-surface-hover disabled:opacity-50">Hủy</button>
              <button type="submit" disabled={isSubmitting || selectedProducts.length === 0 || hasItemErrors} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50">
                {isSubmitting ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Plus aria-hidden="true" className="h-4 w-4" />}
                {isSubmitting ? "Đang thêm..." : "Thêm sản phẩm"}
              </button>
            </div>
          </footer>
        </form>

        {showApplyConfirmation && (
          <ApplyFlashSaleDefaultsDialog
            defaults={defaults}
            affectedCount={selectedProducts.length}
            stockConflicts={stockConflicts}
            validationErrors={defaultsErrors}
            disabled={isSubmitting}
            onCancel={() => setShowApplyConfirmation(false)}
            onConfirm={confirmApplyDefaults}
          />
        )}
      </section>
    </div>
  );
};
