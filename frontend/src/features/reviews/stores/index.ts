import { create } from "zustand";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { reviewApi } from "../api";
import type {
  CreateReviewPayload,
  OrderReviewsResponse,
  ProductReviewListResponse,
  ReviewEligibilityResponse,
  ReviewQueryParams,
  ReviewResponse,
  ReviewStatus,
  UpdateReviewPayload,
} from "../types";

interface ReviewState {
  productReviews: ProductReviewListResponse | null;
  reviewEligibility: ReviewEligibilityResponse | null;
  orderItemReviews: Record<number, ReviewResponse | null>;
  adminOrderReviews: OrderReviewsResponse | null;
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;

  fetchProductReviews: (
    productId: number,
    params?: ReviewQueryParams
  ) => Promise<ProductReviewListResponse | null>;
  fetchReviewEligibility: (
    productId: number
  ) => Promise<ReviewEligibilityResponse | null>;
  fetchOrderItemReview: (
    orderItemId: number
  ) => Promise<ReviewResponse | null>;
  fetchAdminOrderReviews: (
    orderId: string
  ) => Promise<OrderReviewsResponse | null>;
  createReview: (
    payload: CreateReviewPayload,
    onUploadProgress?: (percent: number) => void
  ) => Promise<ReviewResponse | null>;
  updateReview: (
    reviewId: number,
    payload: UpdateReviewPayload,
    onUploadProgress?: (percent: number) => void
  ) => Promise<ReviewResponse | null>;
  updateReviewStatus: (
    reviewId: number,
    status: ReviewStatus
  ) => Promise<ReviewResponse | null>;
  deleteReview: (reviewId: number, orderItemId?: number) => Promise<boolean>;
  clearError: () => void;
  reset: () => void;
}

export const useReviewStore = create<ReviewState>((set) => ({
  productReviews: null,
  reviewEligibility: null,
  orderItemReviews: {},
  adminOrderReviews: null,
  isLoading: false,
  isSubmitting: false,
  error: null,

  fetchProductReviews: async (productId, params = {}) => {
    set({ isLoading: true, error: null });
    try {
      const data = await reviewApi.getProductReviews(productId, params);
      set({ productReviews: data, isLoading: false });
      return data;
    } catch (err: unknown) {
      const message = parseErrorMessage(
        err,
        "Không thể tải danh sách đánh giá"
      );
      set({ error: message, isLoading: false });
      return null;
    }
  },

  fetchReviewEligibility: async (productId) => {
    try {
      const data = await reviewApi.getProductReviewEligibility(productId);
      set({ reviewEligibility: data });
      return data;
    } catch {
      set({ reviewEligibility: { can_review: false, order_item_id: null } });
      return null;
    }
  },

  fetchOrderItemReview: async (orderItemId) => {
    try {
      const data = await reviewApi.getOrderItemReview(orderItemId);
      set((state) => ({
        orderItemReviews: {
          ...state.orderItemReviews,
          [orderItemId]: data,
        },
      }));
      return data;
    } catch (err: unknown) {
      const message = parseErrorMessage(
        err,
        "Không thể kiểm tra đánh giá sản phẩm"
      );
      set({ error: message });
      return null;
    }
  },

  fetchAdminOrderReviews: async (orderId) => {
    set({ isLoading: true, error: null });
    try {
      const data = await reviewApi.getAdminOrderReviews(orderId);
      set({ adminOrderReviews: data, isLoading: false });
      return data;
    } catch (err: unknown) {
      const message = parseErrorMessage(
        err,
        "Không thể tải đánh giá của đơn hàng"
      );
      set({ error: message, isLoading: false });
      return null;
    }
  },

  createReview: async (payload, onUploadProgress) => {
    set({ isSubmitting: true, error: null });
    try {
      const created = await reviewApi.createReview(payload, onUploadProgress);
      set((state) => ({
        orderItemReviews: {
          ...state.orderItemReviews,
          [payload.order_item_id]: created,
        },
        isSubmitting: false,
      }));
      return created;
    } catch (err: unknown) {
      const message = parseErrorMessage(err, "Không thể gửi đánh giá");
      set({ error: message, isSubmitting: false });
      throw new Error(message);
    }
  },

  updateReview: async (reviewId, payload, onUploadProgress) => {
    set({ isSubmitting: true, error: null });
    try {
      const updated = await reviewApi.updateReview(reviewId, payload, onUploadProgress);
      set((state) => ({
        orderItemReviews: {
          ...state.orderItemReviews,
          [updated.order_item_id]: updated,
        },
        isSubmitting: false,
      }));
      return updated;
    } catch (err: unknown) {
      const message = parseErrorMessage(err, "Không thể cập nhật đánh giá");
      set({ error: message, isSubmitting: false });
      throw new Error(message);
    }
  },

  updateReviewStatus: async (reviewId, status) => {
    set({ isSubmitting: true, error: null });
    try {
      const updated = await reviewApi.updateReviewStatus(reviewId, { status });
      set((state) => ({
        productReviews: state.productReviews
          ? {
              ...state.productReviews,
              items: state.productReviews.items.map((item) =>
                item.review_id === reviewId
                  ? { ...item, status: updated.status }
                  : item
              ),
            }
          : null,
        adminOrderReviews: state.adminOrderReviews
          ? {
              ...state.adminOrderReviews,
              items: state.adminOrderReviews.items.map((item) =>
                item.review?.review_id === reviewId
                  ? { ...item, review: updated }
                  : item
              ),
            }
          : null,
        isSubmitting: false,
      }));
      return updated;
    } catch (err: unknown) {
      const message = parseErrorMessage(
        err,
        "Không thể cập nhật trạng thái đánh giá"
      );
      set({ error: message, isSubmitting: false });
      return null;
    }
  },

  deleteReview: async (reviewId, orderItemId) => {
    set({ isSubmitting: true, error: null });
    try {
      await reviewApi.deleteReview(reviewId);
      set((state) => {
        const nextOrderItemReviews = { ...state.orderItemReviews };
        if (orderItemId !== undefined) {
          nextOrderItemReviews[orderItemId] = null;
        }
        return {
          orderItemReviews: nextOrderItemReviews,
          productReviews: state.productReviews
            ? {
                ...state.productReviews,
                items: state.productReviews.items.filter(
                  (item) => item.review_id !== reviewId
                ),
                total_elements: Math.max(
                  0,
                  state.productReviews.total_elements - 1
                ),
              }
            : null,
          adminOrderReviews: state.adminOrderReviews
            ? {
                ...state.adminOrderReviews,
                items: state.adminOrderReviews.items.map((item) =>
                  item.review?.review_id === reviewId
                    ? { ...item, review: null }
                    : item
                ),
              }
            : null,
          isSubmitting: false,
        };
      });
      return true;
    } catch (err: unknown) {
      const message = parseErrorMessage(err, "Không thể xóa đánh giá");
      set({ error: message, isSubmitting: false });
      return false;
    }
  },

  clearError: () => set({ error: null }),

  reset: () =>
    set({
      productReviews: null,
      orderItemReviews: {},
      adminOrderReviews: null,
      isLoading: false,
      isSubmitting: false,
      error: null,
    }),
}));
