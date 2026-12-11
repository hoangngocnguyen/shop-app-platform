import type { FlashSaleFallbackReason } from "@/features/flash-sale/types";
import type { ReviewResponse } from "@/features/reviews/types";

export type CheckoutType = "BUY_NOW" | "CART";

export const ORDER_STATUS = {
    PENDING: "PENDING",
    PROCESSING: "PROCESSING",
    SHIPPING: "SHIPPING",
    DELIVERED: "DELIVERED",
    COMPLETED: "COMPLETED",
    CANCELLED: "CANCELLED",
    RETURNED: "RETURNED",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
    [ORDER_STATUS.PENDING]: "Đang chờ xử lý",
    [ORDER_STATUS.PROCESSING]: "Đang xử lý",
    [ORDER_STATUS.SHIPPING]: "Đang giao hàng",
    [ORDER_STATUS.DELIVERED]: "Đã giao hàng",
    [ORDER_STATUS.COMPLETED]: "Hoàn thành",
    [ORDER_STATUS.CANCELLED]: "Đã hủy",
    [ORDER_STATUS.RETURNED]: "Đã trả hàng",
};

export const PAYMENT_METHOD = {
    BANK_TRANSFER: "BANK_TRANSFER",
    VNPAY: "VNPAY",
    COD: "COD",
} as const;
export type PaymentMethod = (typeof PAYMENT_METHOD)[keyof typeof PAYMENT_METHOD];

export const PAYMENT_STATUS = {
    PENDING: "PENDING",
    PAID: "PAID",
    FAILED: "FAILED",
    REFUNDED: "REFUNDED",
} as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
    [PAYMENT_STATUS.PENDING]: "Chờ thanh toán",
    [PAYMENT_STATUS.PAID]: "Đã thanh toán",
    [PAYMENT_STATUS.FAILED]: "Thanh toán thất bại",
    [PAYMENT_STATUS.REFUNDED]: "Đã hoàn tiền",
};

export type CancelledByType = "CUSTOMER" | "SHOP_OWNER" | "SYSTEM" | "ADMIN";

export type CustomerCancelReason =
    | "CHANGE_OF_MIND"
    | "CHANGE_SHIPPING_ADDRESS"
    | "FOUND_BETTER_PRICE"
    | "CHANGE_PAYMENT_METHOD"
    | "OTHER";

export type AdminCancelReason =
    | "OUT_OF_STOCK"
    | "WRONG_PRICE_OR_INFO"
    | "CUSTOMER_REQUESTED"
    | "SUSPICIOUS_ORDER"
    | "OTHER";

export type SystemCancelReason = "PAYMENT_TIMEOUT" | "CONFIRMATION_TIMEOUT";
export type Money = number | string;

export interface CancellationReasonOption<TValue extends string = string> {
    value: TValue;
    label: string;
    requires_custom_reason: boolean;
}
export interface CancellationReasonCatalog<TValue extends string = string> {
    items: CancellationReasonOption<TValue>[];
}
export type CustomerCancellationReasonCatalog = CancellationReasonCatalog<CustomerCancelReason>;
export type AdminCancellationReasonCatalog = CancellationReasonCatalog<AdminCancelReason>;

export interface BuyNowItem { product_id: number; quantity: number }
export interface CheckoutPreviewRequest {
    checkout_type: CheckoutType;
    buy_now_item?: BuyNowItem | null;
    cart_item_ids?: number[] | null;
}
export interface CheckoutItemResponse {
    order_detail_id?: number | null;
    product_id: number;
    product_name: string;
    product_image: string | null;
    price: Money;
    quantity: number;
    total_price: Money;
    is_flash_sale?: boolean;
    flash_sale_item_id?: number | null;
    allow_cod?: boolean;
    fallback_reason?: FlashSaleFallbackReason | null;
    review?: ReviewResponse | null;
}
export interface CheckoutPreviewResponse {
    checkout_type: CheckoutType | null;
    cart_item_ids: number[];
    items: CheckoutItemResponse[];
    subtotal: Money;
    allow_cod?: boolean;
}

export interface OrderItemPreviewRequest { product_id: number; quantity: number; price: Money }
export interface CreateOrderRequest {
    items: OrderItemPreviewRequest[];
    expected_subtotal: Money;
    checkout_type?: CheckoutType;
    cart_item_ids?: number[] | null;
    address_id: number;
    payment_method: PaymentMethod;
    note?: string | null;
}
export interface CancelOrderRequest { reason_code: CustomerCancelReason; custom_reason?: string | null }
export interface AdminCancelOrderRequest { reason_code: AdminCancelReason; custom_reason?: string | null }
export interface SystemCancelOrderRequest { reason_code: SystemCancelReason; note?: string | null }

export interface OrderCreateResponse {
    order_id: string;
    payment_method: PaymentMethod;
    total: Money;
    status: OrderStatus;
}
export interface OrderItemSummaryResponse {
    order_detail_id?: number | null;
    product_id: number;
    product_name: string;
    product_image: string | null;
    original_price: Money | null;
    price: Money;
    quantity: number;
    total_price: Money;
}
export interface OrderSummaryResponse {
    order_id: string;
    status: OrderStatus;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    total_amount: Money;
    total_items: number;
    unreviewed_count: number;
    created_at: string;
    cancel_reason: string | null;
    cancelled_by_type: CancelledByType | null;
    cancelled_at: string | null;
    items: OrderItemSummaryResponse[];
}
export interface PaginatedOrders {
    items: OrderSummaryResponse[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}
export interface OrderListResponse extends PaginatedOrders {
    status_counts?: Partial<Record<OrderStatus | "ALL", number>>;
}
export interface OrderLogResponse { status: OrderStatus | string; note: string | null; timestamp: string }
export interface OrderDetailResponse {
    order_id: string;
    user_id: string;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    status: OrderStatus;
    address_id: number | null;
    shipping_recipient_name: string;
    shipping_phone: string;
    shipping_province_name: string;
    shipping_ward_name: string;
    shipping_address_line: string;
    note: string | null;
    order_details: CheckoutItemResponse[];
    order_logs: OrderLogResponse[];
    subtotal: Money;
    shipping_fee: Money;
    total_amount: Money;
    created_at: string;
    estimated_delivery_date: string | null;
    delivered_at: string | null;
    cancel_reason: string | null;
    cancelled_by_type: CancelledByType | null;
    cancelled_by_id: string | null;
    cancelled_at: string | null;
}
export interface OrderActionResponse {
    order_id: string;
    status: OrderStatus;
    message: string;
    cancel_reason: string | null;
    cancelled_by_type: CancelledByType | null;
    cancelled_at: string | null;
}
export interface OrderListParams {
    orderStatus?: OrderStatus;
    search?: string;
    page?: number;
    page_size?: number;
    limit?: number;
}
