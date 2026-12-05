export type ShipperOrderStatus = 'PROCESSING' | 'SHIPPING' | 'DELIVERED';
export type ShipperTab = 'available' | 'my';

export interface ShipperOrder {
  id: string;
  order_code: string;
  status: ShipperOrderStatus;
  recipient_name: string;
  recipient_phone: string;
  shipping_address: string;
  total_amount: number;
  payment_method: string;
  payment_status?: string | null;
  shipper_id?: string | null;
  shipping_at?: string | null;
  delivered_at?: string | null;
  delivery_proof_url?: string | null;
  created_at: string;
}

export interface PaginatedShipperOrders {
  items: ShipperOrder[];
  total: number;
  page: number;
  limit: number;
}
