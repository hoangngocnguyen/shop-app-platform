import { useEffect, useState } from "react";
import { adminProductApi } from "@/features/admin/product/api";
import type { ProductResponse } from "@/features/admin/product/types";
import { useDebounce } from "@/hooks/useDebounce";
import type {
  StockReceiptCreate,
  StockReceiptCreateStatus,
  StockReceiptDetailResponse,
  StockReceiptPatch,
} from "../types";

export interface DraftReceiptItem {
  product_id: number;
  product_name: string;
  image_src?: string | null;
  current_quantity?: number;
  quantity: number | "";
  import_price: number;
}

interface UseStockReceiptFormParams {
  receiptToEdit?: StockReceiptDetailResponse | null;
  onCreate: (payload: StockReceiptCreate) => Promise<void>;
  onPatch: (receiptId: number, payload: StockReceiptPatch) => Promise<void>;
}

export function useStockReceiptForm({
  receiptToEdit,
  onCreate,
  onPatch,
}: UseStockReceiptFormParams) {
  const isEditMode = Boolean(receiptToEdit);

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

  // Search state
  const [productSearch, setProductSearch] = useState("");
  const debouncedSearch = useDebounce(productSearch, 300);
  const [searchResults, setSearchResults] = useState<ProductResponse[]>([]);
  const [isSearching, setIsSearching] = useState(false);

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
            ? { ...i, quantity: (Number(i.quantity) || 0) + 1 }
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

  const handleQuantityChange = (productId: number, rawValue: string) => {
    if (rawValue === "") {
      setItems((prev) =>
        prev.map((item) =>
          item.product_id === productId ? { ...item, quantity: "" } : item
        )
      );
      return;
    }

    const digitsOnly = rawValue.replace(/\D/g, "");
    if (digitsOnly === "") {
      setItems((prev) =>
        prev.map((item) =>
          item.product_id === productId ? { ...item, quantity: "" } : item
        )
      );
      return;
    }

    const parsed = parseInt(digitsOnly, 10);
    setItems((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, quantity: parsed } : item
      )
    );
  };

  const handleQuantityBlur = (productId: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.product_id !== productId) return item;
        if (item.quantity === "" || item.quantity < 1) {
          return { ...item, quantity: 1 };
        }
        return item;
      })
    );
  };

  const handleImportPriceChange = (productId: number, price: number) => {
    setItems((prev) =>
      prev.map((item) =>
        item.product_id === productId ? { ...item, import_price: price } : item
      )
    );
  };

  const removeItem = (productId: number) => {
    setItems((prev) => prev.filter((item) => item.product_id !== productId));
  };

  const totalItems = items.length;
  const totalQuantity = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );
  const totalAmount = items.reduce(
    (sum, item) =>
      sum + (Number(item.quantity) || 0) * (Number(item.import_price) || 0),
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
      const qty = item.quantity === "" ? NaN : item.quantity;
      if (!Number.isInteger(qty) || qty <= 0) {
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
      quantity: Number(item.quantity),
      import_price: item.import_price,
    }));
  };

  const submitCreate = async (targetStatus: StockReceiptCreateStatus) => {
    setFormError(null);
    const validItems = validateAndBuildItems();
    if (!validItems) return;

    await onCreate({
      receipt_code: null,
      supplier_name: supplierName.trim(),
      status: targetStatus,
      note: note.trim() || null,
      items: validItems,
    });
  };

  const submitPatch = async () => {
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

  const prependSearchResult = (product: ProductResponse) => {
    setSearchResults((prev) => [product, ...prev]);
  };

  return {
    isEditMode,
    supplierName,
    setSupplierName,
    note,
    setNote,
    items,
    formError,
    productSearch,
    setProductSearch,
    searchResults,
    isSearching,
    totalItems,
    totalQuantity,
    totalAmount,
    addProductToReceipt,
    handleQuantityChange,
    handleQuantityBlur,
    handleImportPriceChange,
    removeItem,
    submitCreate,
    submitPatch,
    prependSearchResult,
  };
}