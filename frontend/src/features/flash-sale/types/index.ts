import type { FlashSaleSlotStatus } from "../enums";

export { FlashSaleSlotStatus } from "../enums";

export interface FlashSaleItemResponse {
  flash_sale_item_id: number;
  slot_id: number;
  product_id: number;
  product_name: string;
  product_image: string | null;
  original_price: number | string;
  flash_price: number | string;
  discount_percent: number | null;
  flash_quantity: number;
  flash_sold: number;
  remaining_quantity: number;
  limit_per_user: number;
  allow_cod: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface FlashSaleSlotResponse {
  slot_id: number;
  campaign_id: number;
  title: string | null;
  start_at: string;
  end_at: string;
  is_active: boolean;
  status: FlashSaleSlotStatus;
  has_orders?: boolean;
  items: FlashSaleItemResponse[];
}

export interface FlashSaleCampaignResponse {
  campaign_id: number;
  name: string;
  slug: string;
  description: string | null;
  banner_url: string | null;
  banner_public_id: string | null;
  start_at: string;
  end_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FlashSaleCampaignDetailResponse extends FlashSaleCampaignResponse {
  has_orders: boolean;
  slots: FlashSaleSlotResponse[];
}

export interface ActiveFlashSaleResponse {
  server_time: string;
  active_slots: FlashSaleSlotResponse[];
  upcoming_slots: FlashSaleSlotResponse[];
}

export interface ProductFlashSaleInfo {
  flash_sale_item_id: number;
  slot_id: number;
  status: FlashSaleSlotStatus;
  start_at: string;
  end_at: string;
  flash_price: number | string;
  discount_percent: number | null;
  flash_quantity: number;
  flash_sold: number;
  remaining_quantity: number;
  limit_per_user: number;
  allow_cod: boolean;
  payment_timeout_minutes: number;
  user_purchased_count: number;
}

export interface PaginatedFlashSaleCampaigns {
  items: FlashSaleCampaignResponse[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface PaginatedFlashSaleItems {
  items: FlashSaleItemResponse[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface FlashSaleSlotCreatePayload {
  title?: string | null;
  start_at: string;
  end_at: string;
  is_active?: boolean;
}

export interface FlashSaleSlotUpdatePayload {
  title?: string | null;
  start_at?: string;
  end_at?: string;
  is_active?: boolean;
}

export interface FlashSaleSlotItemsActiveResult {
  total: number;
  changed: number;
  already_in_target: number;
}

export interface FlashSaleCampaignClonePayload {
  name: string;
  description?: string | null;
  start_at: string;
  end_at: string;
  slots: Array<{
    title?: string | null;
    start_at: string;
    end_at: string;
    items: FlashSaleItemCreatePayload[];
  }>;
}

export interface FlashSaleItemCreatePayload {
  product_id: number;
  flash_price?: number | string | null;
  discount_percent?: number | null;
  flash_quantity: number;
  limit_per_user?: number;
  allow_cod?: boolean;
  sort_order?: number;
  is_active?: boolean;
}

export interface FlashSaleItemUpdatePayload {
  flash_price?: number | string | null;
  discount_percent?: number | null;
  flash_quantity?: number;
  limit_per_user?: number;
  allow_cod?: boolean;
  sort_order?: number;
  is_active?: boolean;
}
