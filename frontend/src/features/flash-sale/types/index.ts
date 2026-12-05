import type { FlashSaleSlotStatus } from "../enums";

export { FlashSaleSlotStatus } from "../enums";

export interface FlashSaleItemResponse {
  flash_sale_item_id: number;
  slot_id: number;
  product_id: number;
  product_name: string;
  product_image: string | null;
  original_price: number | string;
  sale_price?: number | string | null;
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
  eligible?: boolean;
  fallback_reason?: FlashSaleFallbackReason | null;
}

export const FLASH_SALE_FALLBACK_REASON = {
  USER_LIMIT_REACHED: "Bạn đã sử dụng hết lượt mua Flash Sale cho sản phẩm này.",
  EXCEEDS_USER_LIMIT: "Số lượng vượt quá giới hạn mua Flash Sale của bạn.",
  EXCEEDS_QUOTA: "Flash Sale không còn đủ suất cho số lượng này.",
  OUT_OF_STOCK: "Sản phẩm hiện đã hết hàng.",
  INACTIVE_SLOT: "Flash Sale hiện không hoạt động.",
} as const;

export type FlashSaleFallbackReason =
  (typeof FLASH_SALE_FALLBACK_REASON)[keyof typeof FLASH_SALE_FALLBACK_REASON];

export interface FlashSaleProductCandidate {
  product_id: number;
  product_name: string;
  price: number | string;
  sale_price: number | string | null;
  quantity: number;
  image_src: string | null;
  available_to_add: boolean;
  schedule_conflicts: Array<{
    product_id: number;
    campaign_id: number;
    campaign_name: string;
    slot_id: number;
    slot_title: string | null;
    start_at: string;
    end_at: string;
    flash_price: number | string;
  }>;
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
