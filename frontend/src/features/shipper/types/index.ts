export type ShipperOrderStatus =
  | 'PROCESSING'
  | 'SHIPPING'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'RETURNED'
  | 'CANCELLED';

export type ShipperTab = 'available' | 'my';

export type DeliveryFailReasonCode =
  | 'CUSTOMER_UNREACHABLE'
  | 'RESCHEDULE_REQUESTED'
  | 'INVALID_ADDRESS_OR_PHONE'
  | 'CUSTOMER_REFUSED';

export interface DeliveryFailReasonOption {
  value: DeliveryFailReasonCode;
  label: string;
  helper: string;
}

export const DELIVERY_FAIL_REASONS: DeliveryFailReasonOption[] = [
  {
    value: 'CUSTOMER_UNREACHABLE',
    label: 'Khách không nghe máy / Thuê bao',
    helper: 'Đã gọi nhiều lần nhưng khách không bắt máy hoặc tắt máy',
  },
  {
    value: 'RESCHEDULE_REQUESTED',
    label: 'Khách hẹn giao lại vào thời gian khác',
    helper: 'Khách bận hoặc nhờ giao lại vào khung giờ / ngày khác',
  },
  {
    value: 'INVALID_ADDRESS_OR_PHONE',
    label: 'Sai địa chỉ hoặc sai số điện thoại',
    helper: 'Không tìm thấy địa chỉ giao hàng hoặc SĐT không chính xác',
  },
  {
    value: 'CUSTOMER_REFUSED',
    label: 'Khách từ chối nhận hàng',
    helper: 'Khách trực tiếp báo không nhận đơn hàng này',
  },
];

export interface ShipperOrderItem {
  product_id: number;
  product_name: string;
  product_image?: string | null;
  quantity: number;
  price: number | string;
}

export interface ShipperOrder {
  id: string;
  order_code: string;
  status: ShipperOrderStatus;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  total_amount: number | string;
  payment_method: string;
  payment_status?: string | null;
  shipper_id?: string | null;
  shipping_at?: string | null;
  delivered_at?: string | null;
  delivery_proof_url?: string | null;
  failed_delivery_count: number;
  delivery_note?: string | null;
  customer_note?: string | null;
  items: ShipperOrderItem[];
  total_items: number;
  created_at: string;
}

export interface PaginatedShipperOrders {
  items: ShipperOrder[];
  total: number;
  page: number;
  limit: number;
}

export interface ShipperStats {
  shipping_count: number;
  delivered_today_count: number;
  cod_collected_today: number | string;
}

export interface ReportDeliveryFailurePayload {
  reason_code: DeliveryFailReasonCode;
  note?: string;
  proofImage?: File | null;
}
