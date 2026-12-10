"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Loader2,
  MessageSquareText,
  Star,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { OrderDetailModal } from "@/features/orders/components/OrderDetailModal";
import { orderApi } from "@/features/orders/api";
import type { OrderDetailResponse } from "@/features/orders/types";
import { reviewApi } from "@/features/reviews/api";
import {
  MyOrderItemReviewState,
  type MyOrderItemReview,
  type MyOrderItemReviewsResponse,
  type ReviewResponse,
} from "@/features/reviews/types";
import { OrderReviewGroupCard } from "@/features/reviews/components/OrderReviewGroupCard";
import {
  ReviewImageViewerModal,
  type ReviewImageViewerState,
} from "@/features/reviews/components/ReviewImageViewerModal";
import { toast } from "@/common/stores/useToastStore";

const PAGE_SIZE = 10;

export default function UserReviewsPage() {
  const [state, setState] = useState<MyOrderItemReviewState>(
    MyOrderItemReviewState.PENDING
  );
  const [result, setResult] = useState<MyOrderItemReviewsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [imageViewer, setImageViewer] = useState<ReviewImageViewerState | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderDetailResponse | null>(null);
  const [isOrderDetailLoading, setIsOrderDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    reviewApi
      .getMyOrderItems({
        state,
        page: 1,
        page_size: PAGE_SIZE,
      })
      .then((response) => {
        if (cancelled) return;
        setResult(response);
        setPage(1);
        setError(null);
      })
      .catch((cause) => {
        if (cancelled) return;
        setError(parseErrorMessage(cause, "Không thể tải danh sách đánh giá."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [state, reloadTick]);

  // Gom nhóm các sản phẩm có cùng mã đơn hàng theo thứ tự xuất hiện
  const groupedOrders = useMemo(() => {
    if (!result?.items.length) return [];
    const map = new Map<string, MyOrderItemReview[]>();
    for (const item of result.items) {
      const existing = map.get(item.order_id);
      if (existing) existing.push(item);
      else map.set(item.order_id, [item]);
    }
    return Array.from(map.entries()).map(([orderId, items]) => ({
      orderId,
      items,
    }));
  }, [result]);

  const handleTabChange = (nextState: MyOrderItemReviewState) => {
    if (nextState === state) return;
    setIsLoading(true);
    setError(null);
    setState(nextState);
  };

  const handleReload = useCallback(() => {
    setIsLoading(true);
    setError(null);
    setReloadTick((tick) => tick + 1);
  }, []);

  // Cập nhật tại chỗ khi tạo / sửa / xóa đánh giá để không làm reset phân trang
  const handleItemReviewUpdated = useCallback(
    (orderItemId: number, updatedReview: ReviewResponse | null) => {
      setResult((current) => {
        if (!current) return current;

        const isPendingTab = current.state === MyOrderItemReviewState.PENDING;

        if (isPendingTab && updatedReview) {
          // Vừa đánh giá xong ở tab Chưa đánh giá -> gỡ khỏi list hiện tại & cập nhật badge
          return {
            ...current,
            items: current.items.filter((i) => i.order_item_id !== orderItemId),
            pending_count: Math.max(0, current.pending_count - 1),
            reviewed_count: current.reviewed_count + 1,
            my_review_count: current.my_review_count + 1,
          };
        }

        if (!isPendingTab && !updatedReview) {
          // Vừa xóa đánh giá ở tab Đã đánh giá -> gỡ khỏi list hiện tại & cập nhật badge
          return {
            ...current,
            items: current.items.filter((i) => i.order_item_id !== orderItemId),
            pending_count: current.pending_count + 1,
            reviewed_count: Math.max(0, current.reviewed_count - 1),
            my_review_count: Math.max(0, current.my_review_count - 1),
          };
        }

        if (!isPendingTab && updatedReview) {
          // Sửa đánh giá ở tab Đã đánh giá -> cập nhật nội dung tại chỗ
          return {
            ...current,
            items: current.items.map((i) =>
              i.order_item_id === orderItemId ? { ...i, review: updatedReview } : i
            ),
          };
        }

        return current;
      });
    },
    []
  );

  const handleViewOrder = async (orderId: string) => {
    setSelectedOrderId(orderId);
    setSelectedOrder(null);
    setIsOrderDetailLoading(true);
    try {
      const detail = await orderApi.getOrderDetail(orderId);
      setSelectedOrder(detail);
    } catch (cause) {
      setSelectedOrderId(null);
      toast.error(parseErrorMessage(cause, "Không thể tải chi tiết đơn hàng."));
    } finally {
      setIsOrderDetailLoading(false);
    }
  };

  const handleLoadMore = async () => {
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const response = await reviewApi.getMyOrderItems({
        state,
        page: nextPage,
        page_size: PAGE_SIZE,
      });
      setResult((current) =>
        current && current.state === state
          ? { ...response, items: [...current.items, ...response.items] }
          : response
      );
      setPage(nextPage);
    } catch (cause) {
      toast.error(parseErrorMessage(cause, "Không thể tải thêm đánh giá."));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const pendingCount = result?.pending_count ?? 0;
  const reviewedCount = result?.reviewed_count ?? 0;
  const isReviewedTab = state === MyOrderItemReviewState.REVIEWED;

  return (
    <main className="min-h-screen bg-surface-bg px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Header & Tabs */}
        <div className="space-y-4">
          <Link
            href={ROUTES.USER.ORDERS}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-text-sub transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Đơn hàng của tôi
          </Link>

          <div className="flex flex-col justify-between gap-4 border-b border-surface-border pb-4 sm:flex-row sm:items-center">
            <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
              Đánh giá sản phẩm
            </h1>

            <div
              className="inline-flex w-fit rounded-xl border border-surface-border bg-surface-card p-1"
              role="group"
              aria-label="Lọc theo trạng thái đánh giá"
            >
              <button
                type="button"
                aria-pressed={!isReviewedTab}
                onClick={() => handleTabChange(MyOrderItemReviewState.PENDING)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all ${
                  !isReviewedTab
                    ? "bg-primary text-primary-contrast shadow-xs"
                    : "text-text-sub hover:text-text-main"
                }`}
              >
                Chưa đánh giá
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs ${
                    !isReviewedTab
                      ? "bg-white/20 text-primary-contrast"
                      : "bg-surface-bg text-text-sub"
                  }`}
                >
                  {pendingCount}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={isReviewedTab}
                onClick={() => handleTabChange(MyOrderItemReviewState.REVIEWED)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all ${
                  isReviewedTab
                    ? "bg-primary text-primary-contrast shadow-xs"
                    : "text-text-sub hover:text-text-main"
                }`}
              >
                Đã đánh giá
                <span
                  className={`rounded-full px-1.5 py-0.5 text-xs ${
                    isReviewedTab
                      ? "bg-white/20 text-primary-contrast"
                      : "bg-surface-bg text-text-sub"
                  }`}
                >
                  {reviewedCount}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Thông báo lỗi */}
        {error && !result && (
          <div
            className="flex items-center gap-3 rounded-xl border border-status-error/25 bg-status-error-bg px-4 py-3 text-sm text-status-error"
            role="alert"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1">{error}</span>
            <button
              type="button"
              onClick={handleReload}
              className="font-semibold underline underline-offset-2"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Danh sách đơn & sản phẩm */}
        {isLoading && !result ? (
          <div className="flex min-h-52 items-center justify-center rounded-xl border border-surface-border bg-surface-card text-sm text-text-sub">
            <Loader2
              className="mr-2 h-4 w-4 animate-spin text-primary"
              aria-hidden="true"
            />
            Đang tải...
          </div>
        ) : groupedOrders.length ? (
          <div className="space-y-4" aria-live="polite">
            {groupedOrders.map(({ orderId, items }) => (
              <OrderReviewGroupCard
                key={orderId}
                orderId={orderId}
                items={items}
                isLoadingOrder={
                  isOrderDetailLoading && selectedOrderId === orderId
                }
                onViewOrder={(id) => void handleViewOrder(id)}
                onOpenImageViewer={(images, index) =>
                  setImageViewer({ images, index })
                }
                onItemReviewUpdated={handleItemReviewUpdated}
              />
            ))}

            {result && page < result.total_pages && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={isLoadingMore}
                  onClick={() => void handleLoadMore()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-4 text-sm font-medium text-text-main transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
                >
                  {isLoadingMore ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                  Xem thêm
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-surface-border bg-surface-card px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary">
              {isReviewedTab ? (
                <MessageSquareText className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Star className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-text-main">
              {isReviewedTab
                ? "Bạn chưa có đánh giá nào"
                : "Không còn sản phẩm chờ đánh giá"}
            </p>
            {!isReviewedTab && (
              <Link
                href={ROUTES.USER.ORDERS}
                className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-contrast transition-colors hover:bg-primary-hover"
              >
                Quay lại đơn hàng
              </Link>
            )}
          </div>
        )}
      </div>

      <ReviewImageViewerModal
        viewer={imageViewer}
        onClose={() => setImageViewer(null)}
        onChangeIndex={(nextIndex) =>
          setImageViewer((current) =>
            current ? { ...current, index: nextIndex } : null
          )
        }
      />

      <OrderDetailModal
        isOpen={Boolean(selectedOrderId)}
        onClose={() => {
          setSelectedOrderId(null);
          setSelectedOrder(null);
        }}
        order={selectedOrder}
        loading={isOrderDetailLoading}
      />
    </main>
  );
}