import { useCallback, useMemo, useState } from "react";
import type { ProductResponse } from "@/features/admin/product/types";
import type { FlashSaleItemDefaults } from "@/features/flash-sale/schemas/flash-sale-schema";

export interface FlashSaleItemDraft {
  product: ProductResponse;
  values: FlashSaleItemDefaults;
}

export function useFlashSaleItemDrafts(products: ProductResponse[]) {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [draftsByProductId, setDraftsByProductId] = useState<Record<number, FlashSaleItemDefaults>>({});
  const selectedProducts = useMemo(() => {
    const productsById = new Map(products.map((product) => [product.product_id, product]));
    return selectedIds.flatMap((id) => {
      const product = productsById.get(id);
      const values = draftsByProductId[id];
      return product && values ? [{ product, values }] : [];
    });
  }, [draftsByProductId, products, selectedIds]);

  const toggleProduct = (product: ProductResponse, defaults: FlashSaleItemDefaults) => {
    if (product.quantity < 1) return;
    setDraftsByProductId((current) => {
      if (current[product.product_id]) {
        const next = { ...current };
        delete next[product.product_id];
        return next;
      }
      return { ...current, [product.product_id]: defaults };
    });
    setSelectedIds((current) => current.includes(product.product_id)
      ? current.filter((id) => id !== product.product_id)
      : [...current, product.product_id]);
  };

  const updateProduct = (productId: number, values: Partial<FlashSaleItemDefaults>) => {
    setDraftsByProductId((current) => current[productId]
      ? { ...current, [productId]: { ...current[productId], ...values } }
      : current);
  };

  const removeProduct = (productId: number) => {
    setSelectedIds((current) => current.filter((id) => id !== productId));
    setDraftsByProductId((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
  };

  const applyDefaults = (defaults: FlashSaleItemDefaults) => {
    setDraftsByProductId(Object.fromEntries(selectedIds.map((id) => [id, defaults])));
  };

  const clear = useCallback(() => {
    setSelectedIds([]);
    setDraftsByProductId({});
  }, []);

  return { selectedIds, selectedProducts, toggleProduct, updateProduct, removeProduct, applyDefaults, clear };
}
