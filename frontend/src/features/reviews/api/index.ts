import api from "@/lib/axios/client";

type UploadProgressCallback = (percent: number) => void;
import type {
  CreateReviewPayload,
  OrderReviewsResponse,
  MyOrderItemReviewState,
  MyOrderItemReviewsResponse,
  ProductReviewListResponse,
  ReviewEligibilityResponse,
  ReviewQueryParams,
  ReviewResponse,
  UpdateReviewPayload,
  UpdateReviewStatusPayload,
} from "../types";

export const reviewApi = {
  getMyOrderItems: async (params: { state: MyOrderItemReviewState; page?: number; page_size?: number }): Promise<MyOrderItemReviewsResponse> => {
    const response = await api.get<MyOrderItemReviewsResponse>("/reviews/my-order-items", { params });
    return response.data;
  },
  /**
   * Tạo đánh giá mới cho một OrderItem đã hoàn thành.
   * POST /api/v1/reviews (multipart/form-data)
   */
  createReview: async (
    payload: CreateReviewPayload,
    onUploadProgress?: UploadProgressCallback
  ): Promise<ReviewResponse> => {
    const formData = new FormData();
    formData.append("order_item_id", String(payload.order_item_id));
    formData.append("rating", String(payload.rating));
    if (payload.comment && payload.comment.trim()) {
      formData.append("comment", payload.comment.trim());
    }
    if (payload.images && payload.images.length > 0) {
      payload.images.forEach((file) => {
        formData.append("images", file);
      });
    }

    const response = await api.post<ReviewResponse>("/reviews", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (event.total) {
          onUploadProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      },
    });
    return response.data;
  },

  /**
   * Lấy danh sách đánh giá của sản phẩm (lọc & phân trang).
   * GET /api/v1/products/{product_id}/reviews
   */
  getProductReviews: async (
    productId: number,
    params: ReviewQueryParams = {}
  ): Promise<ProductReviewListResponse> => {
    const response = await api.get<ProductReviewListResponse>(
      `/products/${productId}/reviews`,
      { params }
    );
    return response.data;
  },

  /**
   * Kiểm tra và lấy chi tiết đánh giá của một OrderItem.
   * GET /api/v1/order-items/{order_item_id}/review
   */
  getOrderItemReview: async (
    orderItemId: number
  ): Promise<ReviewResponse | null> => {
    const response = await api.get<ReviewResponse | null>(
      `/order-items/${orderItemId}/review`
    );
    return response.data ?? null;
  },

  /**
   * Cập nhật đánh giá (chỉ cho phép tối đa 1 lần).
   * PATCH /api/v1/reviews/{review_id} (multipart/form-data)
   */
  updateReview: async (
    reviewId: number,
    payload: UpdateReviewPayload,
    onUploadProgress?: UploadProgressCallback
  ): Promise<ReviewResponse> => {
    const formData = new FormData();
    if (payload.rating !== undefined) {
      formData.append("rating", String(payload.rating));
    }
    if (payload.comment !== undefined) {
      formData.append("comment", payload.comment ?? "");
    }
    if (payload.keep_image_urls && payload.keep_image_urls.length > 0) {
      payload.keep_image_urls.forEach((url) => {
        formData.append("keep_image_urls", url);
      });
    }
    if (payload.new_images && payload.new_images.length > 0) {
      payload.new_images.forEach((file) => {
        formData.append("new_images", file);
      });
    }

    const response = await api.patch<ReviewResponse>(
      `/reviews/${reviewId}`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (event.total) {
            onUploadProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
          }
        },
      }
    );
    return response.data;
  },

  /**
   * Admin / Staff ẩn hoặc hiện đánh giá.
   * PATCH /api/v1/reviews/{review_id}/status
   */
  updateReviewStatus: async (
    reviewId: number,
    payload: UpdateReviewStatusPayload
  ): Promise<ReviewResponse> => {
    const response = await api.patch<ReviewResponse>(
      `/reviews/${reviewId}/status`,
      payload
    );
    return response.data;
  },

  /**
   * Xóa đánh giá (User tự xóa hoặc Admin/Staff xóa vi phạm).
   * DELETE /api/v1/reviews/{review_id}
   */
  deleteReview: async (reviewId: number): Promise<void> => {
    await api.delete(`/reviews/${reviewId}`);
  },

  /**
   * Admin / Staff xem đánh giá gắn với từng sản phẩm trong đơn hàng.
   * GET /api/v1/admin/orders/{order_id}/reviews
   */
  getAdminOrderReviews: async (
    orderId: string
  ): Promise<OrderReviewsResponse> => {
    const response = await api.get<OrderReviewsResponse>(
      `/admin/orders/${encodeURIComponent(orderId)}/reviews`
    );
    return response.data;
  },

  /**
   * Kiểm tra người dùng hiện tại có OrderItem đã hoàn thành nhưng chưa đánh giá cho sản phẩm không.
   * GET /api/v1/products/{product_id}/review-eligibility
   */
  getProductReviewEligibility: async (
    productId: number
  ): Promise<ReviewEligibilityResponse> => {
    const response = await api.get<ReviewEligibilityResponse>(
      `/products/${productId}/review-eligibility`
    );
    return response.data;
  },
};
