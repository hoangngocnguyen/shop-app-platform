export type ReviewStatus = "VISIBLE" | "HIDDEN";
export enum MyOrderItemReviewState {
  PENDING = "PENDING",
  REVIEWED = "REVIEWED",
}

export interface ReviewQueryParams {
  rating?: number;
  has_images?: boolean;
  status?: ReviewStatus;
  page?: number;
  page_size?: number;
}

export interface CreateReviewPayload {
  order_item_id: number;
  rating: number;
  comment?: string | null;
  images?: File[];
}

export interface UpdateReviewPayload {
  rating?: number;
  comment?: string | null;
  keep_image_urls?: string[];
  new_images?: File[];
}

export interface UpdateReviewStatusPayload {
  status: ReviewStatus;
}

export interface ReviewResponse {
  review_id: number;
  order_item_id: number;
  product_id: number;
  user_id: string;
  rating: number;
  comment?: string | null;
  images?: string[] | null;
  status: ReviewStatus;
  edit_count: number;
  created_at: string;
}

export interface ReviewItemResponse {
  review_id: number;
  reviewer_name: string;
  reviewer_avatar?: string | null;
  variant_name?: string | null;
  rating: number;
  comment?: string | null;
  images?: string[] | null;
  created_at: string;

  // Quyền thao tác của chính chủ đánh giá
  is_owner?: boolean;
  can_edit?: boolean;

  // Các trường quản trị chỉ trả về cho ADMIN / STAFF
  user_id?: string | null;
  order_id?: string | null;
  order_item_id?: number | null;
  status?: ReviewStatus | null;
}

export interface RatingBreakdownItem {
  rating: number;
  count: number;
  percentage: number;
}

export interface ProductReviewListResponse {
  product_id: number;
  total_reviews: number;
  average_rating: number;
  rating_breakdown: RatingBreakdownItem[];
  page: number;
  page_size: number;
  total_elements: number;
  total_pages: number;
  items: ReviewItemResponse[];
}

export interface OrderItemReviewDetail {
  order_item_id: number;
  product_id: number;
  product_name?: string | null;
  quantity: number;
  price: string | number;
  review?: ReviewResponse | null;
}

export interface OrderReviewsResponse {
  order_id: string;
  order_status: string;
  user_id: string;
  items: OrderItemReviewDetail[];
}

export interface ReviewEligibilityResponse {
  can_review: boolean;
  order_item_id?: number | null;
}

export interface MyOrderItemReview {
  order_item_id: number;
  order_id: string;
  order_status: string;
  product_id: number;
  product_name: string;
  product_image: string | null;
  quantity: number;
  unit_price: string | number;
  review: ReviewResponse | null;
}

export interface MyOrderItemReviewsResponse {
  items: MyOrderItemReview[];
  state: MyOrderItemReviewState;
  page: number;
  page_size: number;
  total_elements: number;
  total_pages: number;
  pending_count: number;
  reviewed_count: number;
  my_review_count: number;
}
