import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/features/orders/types";

export interface ShipperOrder {
  order_id: string;
  status: OrderStatus;
  shipping_recipient_name: string;
  shipping_phone: string;
  shipping_address: string;
  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  amount_to_collect: number;
  created_at: string;
  shipping_at?: string | null;
  delivered_at?: string | null;
}

export interface ShipperOrdersPage {
  items: ShipperOrder[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export type ShipperOrderStatus = "SHIPPING" | "DELIVERED";
