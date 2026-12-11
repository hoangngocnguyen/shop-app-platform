/**
 * Trạng thái vòng đời của phiếu nhập kho
 */
export type StockReceiptStatus = "DRAFT" | "COMPLETED" | "CANCELLED";

/**
 * Trạng thái cho phép khi tạo mới phiếu nhập kho
 */
export type StockReceiptCreateStatus = "DRAFT" | "COMPLETED";

// ==============================================================================
// 1. REQUEST TYPES (INPUT DTOs)
// ==============================================================================

/**
 * Dòng sản phẩm đầu vào khi tạo hoặc cập nhật phiếu nhập kho
 */
export interface StockReceiptItemInput {
    product_id: number;
    quantity: number;
    import_price: number;
}

/**
 * Payload tạo mới phiếu nhập kho (POST /api/v1/admin/stock-receipts)
 */
export interface StockReceiptCreate {
    receipt_code?: string | null;
    supplier_name: string;
    status?: StockReceiptCreateStatus;
    note?: string | null;
    items: StockReceiptItemInput[];
}

/**
 * Payload cập nhật toàn bộ phiếu nhập kho nháp (PUT /api/v1/admin/stock-receipts/{receipt_id})
 */
export interface StockReceiptUpdate {
    supplier_name: string;
    note?: string | null;
    items: StockReceiptItemInput[];
}

/**
 * Payload cập nhật từng phần phiếu nhập kho nháp (PATCH /api/v1/admin/stock-receipts/{receipt_id})
 */
export interface StockReceiptPatch {
    supplier_name?: string | null;
    note?: string | null;
    items?: StockReceiptItemInput[] | null;
}

/**
 * Tham số query lọc và phân trang danh sách phiếu nhập kho (GET /api/v1/admin/stock-receipts)
 */
export interface StockReceiptQueryParams {
    page?: number;
    page_size?: number;
    search?: string | null;
    status?: StockReceiptStatus | null;
    from_date?: string | null;
    to_date?: string | null;
}

// ==============================================================================
// 2. RESPONSE TYPES (OUTPUT DTOs)
// ==============================================================================

/**
 * Chi tiết từng dòng sản phẩm trong phiếu nhập kho
 */
export interface StockReceiptItemResponse {
    item_id: number;
    product_id: number;
    product_name: string;
    image_src?: string | null;
    quantity: number;
    import_price: number;
    subtotal: number;
}

/**
 * Thông tin tóm tắt phiếu nhập kho (hiển thị trên bảng danh sách)
 */
export interface StockReceiptSummaryResponse {
    receipt_id: number;
    receipt_code: string;
    supplier_name: string;
    status: StockReceiptStatus;
    total_items: number;
    total_quantity: number;
    total_amount: number;
    imported_at?: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Thông tin chi tiết đầy đủ của một phiếu nhập kho kèm danh sách sản phẩm
 */
export interface StockReceiptDetailResponse extends StockReceiptSummaryResponse {
    note?: string | null;
    items: StockReceiptItemResponse[];
}

/**
 * Cấu trúc trả về phân trang chuẩn từ Backend cho danh sách phiếu nhập kho
 */
export interface PaginatedStockReceiptResponse {
    items: StockReceiptSummaryResponse[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}
