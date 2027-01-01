export interface AdminDeliveryOrder {
  order_id: string;
  status: "PROCESSING" | "SHIPPING" | "DELIVERED";
  shipping_province_code?: string | null;
  shipping_province_name?: string | null;
  shipping_ward_code?: string | null;
  shipping_ward_name?: string | null;
  shipper_id?: string | null;
  shipper_name?: string | null;
  total_amount: number;
  shipping_at?: string | null;
  created_at: string;
}

export interface AdminDeliveryShipper {
  userId: string;
  name?: string | null;
  phone?: string | null;
  role: string;
  status: "ACTIVE" | "BLOCKED";
  areas?: Array<{
    province_code: string;
    province_name?: string | null;
    ward_code: string;
    ward_name?: string | null;
  }>;
  active_shipping_count?: number;
}

export interface PendingAreaRequest {
  id: number;
  shipper_id: string;
  province_code: string;
  province_name?: string | null;
  ward_code: string;
  ward_name?: string | null;
  status: string;
  requested_at: string;
}
