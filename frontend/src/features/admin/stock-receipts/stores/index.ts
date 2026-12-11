import { create } from "zustand";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { adminStockReceiptApi } from "../api";
import type {
    PaginatedStockReceiptResponse,
    StockReceiptCreate,
    StockReceiptDetailResponse,
    StockReceiptPatch,
    StockReceiptQueryParams,
    StockReceiptSummaryResponse,
} from "../types";

interface StockReceiptState {
    // State
    stockReceipts: PaginatedStockReceiptResponse | null;
    selectedReceipt: StockReceiptDetailResponse | null;
    lastQuery: StockReceiptQueryParams;
    isLoading: boolean;
    isSubmitting: boolean;
    error: string | null;

    // Setters
    setStockReceipts: (stockReceipts: PaginatedStockReceiptResponse | null) => void;
    setSelectedReceipt: (receipt: StockReceiptDetailResponse | null) => void;
    setIsLoading: (isLoading: boolean) => void;
    setIsSubmitting: (isSubmitting: boolean) => void;
    setError: (error: string | null) => void;

    // Async Actions
    fetchStockReceipts: (
        params?: StockReceiptQueryParams
    ) => Promise<PaginatedStockReceiptResponse | null>;
    fetchStockReceiptDetail: (
        receiptId: number
    ) => Promise<StockReceiptDetailResponse | null>;
    createStockReceipt: (
        payload: StockReceiptCreate
    ) => Promise<StockReceiptDetailResponse | null>;
    patchStockReceipt: (
        receiptId: number,
        payload: StockReceiptPatch
    ) => Promise<StockReceiptDetailResponse | null>;
    completeStockReceipt: (
        receiptId: number
    ) => Promise<StockReceiptDetailResponse | null>;
    cancelStockReceipt: (
        receiptId: number
    ) => Promise<StockReceiptDetailResponse | null>;
    deleteStockReceipt: (receiptId: number) => Promise<boolean>;

    // Reset
    reset: () => void;
}

const initialState = {
    stockReceipts: null,
    selectedReceipt: null,
    lastQuery: { page: 1, page_size: 10 } as StockReceiptQueryParams,
    isLoading: false,
    isSubmitting: false,
    error: null,
};

function toSummary(detail: StockReceiptDetailResponse): StockReceiptSummaryResponse {
    return {
        receipt_id: detail.receipt_id,
        receipt_code: detail.receipt_code,
        supplier_name: detail.supplier_name,
        status: detail.status,
        total_items: detail.total_items,
        total_quantity: detail.total_quantity,
        total_amount: detail.total_amount,
        imported_at: detail.imported_at,
        created_at: detail.created_at,
        updated_at: detail.updated_at,
    };
}

export const useStockReceiptStore = create<StockReceiptState>((set, get) => {
    const runReceiptMutation = async (
        operation: () => Promise<StockReceiptDetailResponse>,
        fallbackError: string,
        options?: { prependToList?: boolean }
    ): Promise<StockReceiptDetailResponse | null> => {
        set({ isSubmitting: true, error: null });
        try {
            const detail = await operation();
            const summary = toSummary(detail);
            const currentList = get().stockReceipts;

            let nextList = currentList;
            if (currentList) {
                const exists = currentList.items.some(
                    (item) => item.receipt_id === detail.receipt_id
                );
                if (exists) {
                    nextList = {
                        ...currentList,
                        items: currentList.items.map((item) =>
                            item.receipt_id === detail.receipt_id ? summary : item
                        ),
                    };
                } else if (options?.prependToList) {
                    nextList = {
                        ...currentList,
                        total: currentList.total + 1,
                        items: [summary, ...currentList.items].slice(
                            0,
                            currentList.page_size
                        ),
                    };
                }
            }

            set({
                selectedReceipt: detail,
                stockReceipts: nextList,
                isSubmitting: false,
            });
            return detail;
        } catch (err: unknown) {
            const errorMessage = parseErrorMessage(err, fallbackError);
            set({ error: errorMessage, isSubmitting: false });
            return null;
        }
    };

    return {
        ...initialState,

        setStockReceipts: (stockReceipts) => set({ stockReceipts }),
        setSelectedReceipt: (selectedReceipt) => set({ selectedReceipt }),
        setIsLoading: (isLoading) => set({ isLoading }),
        setIsSubmitting: (isSubmitting) => set({ isSubmitting }),
        setError: (error) => set({ error }),

        fetchStockReceipts: async (params) => {
            const mergedParams = params ?? get().lastQuery;
            set({ isLoading: true, error: null, lastQuery: mergedParams });
            try {
                const stockReceipts =
                    await adminStockReceiptApi.getStockReceipts(mergedParams);
                set({ stockReceipts, isLoading: false });
                return stockReceipts;
            } catch (err: unknown) {
                const errorMessage = parseErrorMessage(
                    err,
                    "Không thể lấy danh sách phiếu nhập kho"
                );
                set({ error: errorMessage, isLoading: false });
                return null;
            }
        },

        fetchStockReceiptDetail: async (receiptId) => {
            set({ isLoading: true, error: null });
            try {
                const detail =
                    await adminStockReceiptApi.getStockReceiptDetail(receiptId);
                set({ selectedReceipt: detail, isLoading: false });
                return detail;
            } catch (err: unknown) {
                const errorMessage = parseErrorMessage(
                    err,
                    "Không thể lấy chi tiết phiếu nhập kho"
                );
                set({ error: errorMessage, isLoading: false });
                return null;
            }
        },

        createStockReceipt: async (payload) =>
            runReceiptMutation(
                () => adminStockReceiptApi.createStockReceipt(payload),
                "Không thể tạo phiếu nhập kho",
                { prependToList: true }
            ),

        patchStockReceipt: async (receiptId, payload) =>
            runReceiptMutation(
                () => adminStockReceiptApi.patchStockReceipt(receiptId, payload),
                "Không thể cập nhật phiếu nhập kho"
            ),

        completeStockReceipt: async (receiptId) =>
            runReceiptMutation(
                () => adminStockReceiptApi.completeStockReceipt(receiptId),
                "Không thể hoàn thành phiếu nhập kho"
            ),

        cancelStockReceipt: async (receiptId) =>
            runReceiptMutation(
                () => adminStockReceiptApi.cancelStockReceipt(receiptId),
                "Không thể hủy phiếu nhập kho"
            ),

        deleteStockReceipt: async (receiptId) => {
            set({ isSubmitting: true, error: null });
            try {
                await adminStockReceiptApi.deleteStockReceipt(receiptId);
                const currentList = get().stockReceipts;
                const currentSelected = get().selectedReceipt;

                set({
                    stockReceipts: currentList
                        ? {
                              ...currentList,
                              total: Math.max(0, currentList.total - 1),
                              items: currentList.items.filter(
                                  (item) => item.receipt_id !== receiptId
                              ),
                          }
                        : null,
                    selectedReceipt:
                        currentSelected?.receipt_id === receiptId
                            ? null
                            : currentSelected,
                    isSubmitting: false,
                });
                return true;
            } catch (err: unknown) {
                const errorMessage = parseErrorMessage(
                    err,
                    "Không thể xóa phiếu nhập kho"
                );
                set({ error: errorMessage, isSubmitting: false });
                return false;
            }
        },

        reset: () => set({ ...initialState }),
    };
});
