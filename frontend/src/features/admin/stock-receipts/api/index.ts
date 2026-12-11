import api from "@/lib/axios/client";
import type {
    PaginatedStockReceiptResponse,
    StockReceiptCreate,
    StockReceiptCreateStatus,
    StockReceiptDetailResponse,
    StockReceiptItemInput,
    StockReceiptItemResponse,
    StockReceiptPatch,
    StockReceiptQueryParams,
    StockReceiptStatus,
    StockReceiptSummaryResponse,
    StockReceiptUpdate,
} from "../types";

export type {
    PaginatedStockReceiptResponse,
    StockReceiptCreate,
    StockReceiptCreateStatus,
    StockReceiptDetailResponse,
    StockReceiptItemInput,
    StockReceiptItemResponse,
    StockReceiptPatch,
    StockReceiptQueryParams,
    StockReceiptStatus,
    StockReceiptSummaryResponse,
    StockReceiptUpdate,
};

export const adminStockReceiptApi = {
    /**
     * Lấy danh sách phiếu nhập kho có phân trang, tìm kiếm và lọc theo trạng thái/ngày.
     * GET /admin/stock-receipts
     */
    getStockReceipts: async (
        params?: StockReceiptQueryParams
    ): Promise<PaginatedStockReceiptResponse> => {
        const queryParams: Record<string, string | number> = {};
        if (params?.page) queryParams.page = params.page;
        if (params?.page_size) queryParams.page_size = params.page_size;
        if (params?.search && params.search.trim()) {
            queryParams.search = params.search.trim();
        }
        if (params?.status) queryParams.status = params.status;
        if (params?.from_date) queryParams.from_date = params.from_date;
        if (params?.to_date) queryParams.to_date = params.to_date;

        const response = await api.get<PaginatedStockReceiptResponse>(
            "/admin/stock-receipts",
            { params: queryParams }
        );
        return response.data;
    },

    /**
     * Tạo mới phiếu nhập kho (DRAFT hoặc chốt ngay COMPLETED).
     * POST /admin/stock-receipts
     */
    createStockReceipt: async (
        payload: StockReceiptCreate
    ): Promise<StockReceiptDetailResponse> => {
        const response = await api.post<StockReceiptDetailResponse>(
            "/admin/stock-receipts",
            payload
        );
        return response.data;
    },

    /**
     * Xem chi tiết một phiếu nhập kho kèm danh sách sản phẩm trong lô.
     * GET /admin/stock-receipts/{receipt_id}
     */
    getStockReceiptDetail: async (
        receiptId: number
    ): Promise<StockReceiptDetailResponse> => {
        const response = await api.get<StockReceiptDetailResponse>(
            `/admin/stock-receipts/${receiptId}`
        );
        return response.data;
    },

    /**
     * Cập nhật từng phần phiếu nhập kho nháp (PATCH).
     * PATCH /admin/stock-receipts/{receipt_id}
     */
    patchStockReceipt: async (
        receiptId: number,
        payload: StockReceiptPatch
    ): Promise<StockReceiptDetailResponse> => {
        const response = await api.patch<StockReceiptDetailResponse>(
            `/admin/stock-receipts/${receiptId}`,
            payload
        );
        return response.data;
    },

    /**
     * Xác nhận hoàn thành phiếu nhập kho (DRAFT -> COMPLETED) và cộng tồn kho.
     * POST /admin/stock-receipts/{receipt_id}/complete
     */
    completeStockReceipt: async (
        receiptId: number
    ): Promise<StockReceiptDetailResponse> => {
        const response = await api.post<StockReceiptDetailResponse>(
            `/admin/stock-receipts/${receiptId}/complete`
        );
        return response.data;
    },

    /**
     * Hủy phiếu nhập kho ở trạng thái nháp (DRAFT -> CANCELLED).
     * POST /admin/stock-receipts/{receipt_id}/cancel
     */
    cancelStockReceipt: async (
        receiptId: number
    ): Promise<StockReceiptDetailResponse> => {
        const response = await api.post<StockReceiptDetailResponse>(
            `/admin/stock-receipts/${receiptId}/cancel`
        );
        return response.data;
    },

    /**
     * Xóa phiếu nhập kho nháp hoặc đã hủy (DRAFT | CANCELLED).
     * DELETE /admin/stock-receipts/{receipt_id}
     */
    deleteStockReceipt: async (receiptId: number): Promise<void> => {
        await api.delete(`/admin/stock-receipts/${receiptId}`);
    },
};
