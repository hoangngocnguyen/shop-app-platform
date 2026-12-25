"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Loader2, PackageSearch, ShoppingBag } from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { orderApi } from "@/features/orders/api";
import { OrderHistoryCard } from "@/features/orders/components/OrderHistoryCard";
import { OrderDetailModal } from "@/features/orders/components/OrderDetailModal";
import { CancelOrderModal } from "@/features/orders/components/CancelOrderModal";
import { OrderHistoryTabs } from "@/features/orders/components/OrderHistoryTabs";
import { LoadMoreButton } from "@/features/orders/components/LoadMoreButton";
import { useOrderHistory } from "@/features/orders/hooks/useOrderHistory";
import type { CustomerCancelReason, OrderDetailResponse, OrderStatus } from "@/features/orders/types";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { paymentApi } from "@/features/payment/api";
import SepayQrModal from "@/features/payment/sepay/components/SepayQrModal";
import type { SepayQrData } from "@/features/payment/types";
import { USER_PAGE_TITLES } from "@/constants/routes";

export default function UserOrdersPage() {
    const {
        activeStatus,
        setActiveStatus,
        orders,
        totalItems,
        statusCounts,
        isLoading,
        isLoadingMore,
        hasMore,
        error,
        loadMore,
        refresh,
    } = useOrderHistory();

    const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
    const [selectedOrder, setSelectedOrder] = useState<OrderDetailResponse | null>(null);
    const [isDetailLoading, setIsDetailLoading] = useState(false);
    const [isCompleting, setIsCompleting] = useState<string | null>(null);
    const [isCancelling, setIsCancelling] = useState<string | null>(null);
    const [isPaying, setIsPaying] = useState<string | null>(null);

    // --- Cancel modal state ---
    const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
    const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);

    // --- SePay QR modal state ---
    const [sepayOrderId, setSepayOrderId] = useState("");
    const [sepayQrData, setSepayQrData] = useState<SepayQrData | null>(null);
    const [isSepayModalOpen, setIsSepayModalOpen] = useState(false);

    useEffect(() => {
        if (!selectedOrderId) {
            return;
        }

        let isMounted = true;
        const fetchDetail = async () => {
            setIsDetailLoading(true);
            try {
                const detail = await orderApi.getOrderDetail(selectedOrderId);
                if (isMounted) {
                    setSelectedOrder(detail);
                }
            } catch (err) {
                console.error(err);
                if (isMounted) {
                    setSelectedOrder(null);
                }
            } finally {
                if (isMounted) {
                    setIsDetailLoading(false);
                }
            }
        };

        void fetchDetail();

        return () => {
            isMounted = false;
        };
    }, [selectedOrderId]);

    const handleToggleOrder = useCallback((orderId: string) => {
        setSelectedOrderId((prev) => {
            const nextValue = prev === orderId ? null : orderId;
            if (!nextValue) {
                setSelectedOrder(null);
            }
            return nextValue;
        });
    }, []);

    const handlePayOrder = useCallback(async (orderId: string) => {
        setIsPaying(orderId);
        try {
            const result = await paymentApi.createPayment({ order_id: orderId });
            if (result?.qr_data) {
                setSepayOrderId(orderId);
                setSepayQrData(result.qr_data);
                setIsSepayModalOpen(true);
                return;
            }
            if (!result?.payment_url) {
                toast.error("Không thể tạo liên kết thanh toán. Vui lòng thử lại.");
                return;
            }
            window.location.href = result.payment_url;
        } catch (err) {
            toast.error(parseErrorMessage(err, "Có lỗi xảy ra khi tạo liên kết thanh toán."));
        } finally {
            setIsPaying(null);
        }
    }, []);

    const handleCompleteOrder = useCallback(
        async (orderId: string) => {
            setIsCompleting(orderId);
            try {
                const result = await orderApi.completeOrder(orderId);
                toast.success(result.message || "Xác nhận nhận hàng thành công");
                setSelectedOrder((prev) =>
                    prev?.order_id === orderId ? { ...prev, status: result.status } : prev
                );
                refresh();
            } catch (err) {
                toast.error(parseErrorMessage(err, "Không thể xác nhận đã nhận hàng."));
            } finally {
                setIsCompleting(null);
            }
        },
        [refresh]
    );

    const handleCancelOrder = useCallback((orderId: string) => {
        setCancelOrderId(orderId);
        setIsCancelModalOpen(true);
    }, []);

    const handleConfirmCancel = useCallback(
        async (orderId: string, reasonCode: CustomerCancelReason, customReason?: string) => {
            setIsCancelling(orderId);
            try {
                await orderApi.cancelOrder(orderId, {
                    reason_code: reasonCode,
                    custom_reason: customReason ?? null,
                });
                toast.success("Đã hủy đơn hàng thành công.");
                setIsCancelModalOpen(false);
                setCancelOrderId(null);
                setSelectedOrderId((prev) => (prev === orderId ? null : prev));
                refresh();
            } catch (err) {
                toast.error(parseErrorMessage(err, "Không thể hủy đơn hàng."));
            } finally {
                setIsCancelling(null);
            }
        },
        [refresh]
    );

    const handleCloseCancelModal = useCallback(() => {
        if (isCancelling) return;
        setIsCancelModalOpen(false);
        setCancelOrderId(null);
    }, [isCancelling]);

    const emptyMessages: Partial<Record<OrderStatus | "ALL", string>> = {
        PENDING: "Bạn không có đơn hàng nào đang chờ xử lý.",
        PROCESSING: "Bạn không có đơn hàng nào đang trong quá trình chuẩn bị.",
        SHIPPING: "Không có đơn hàng nào đang được giao tới bạn.",
        DELIVERED: "Chưa có đơn hàng nào đã giao gần đây.",
    };

    return (
        <main className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:space-y-5 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3">
                <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
                    {USER_PAGE_TITLES.ORDERS}
                </h1>

                <div className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 text-xs font-medium text-text-sub">
                    <ShoppingBag className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{totalItems} đơn hàng</span>
                </div>
            </div>

            {/* Sticky Status Tabs */}
            <div className="sticky top-16 z-20 -mx-4 overflow-hidden rounded-none border-y border-surface-border bg-surface-card/95 backdrop-blur-xs sm:mx-0 sm:rounded-xl sm:border">
                <OrderHistoryTabs
                    activeStatus={activeStatus}
                    onChange={(status) => setActiveStatus(status)}
                    counts={statusCounts}
                />
            </div>

            {/* Error Banner */}
            {error && (
                <div className="flex items-center gap-2.5 rounded-lg border border-status-error/25 bg-status-error-bg p-3.5 text-xs sm:text-sm text-status-error">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* List state */}
            {isLoading && orders.length === 0 ? (
                <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-surface-border bg-surface-card p-8">
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm text-text-sub">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        <span>Đang tải lịch sử đơn hàng...</span>
                    </div>
                </div>
            ) : orders.length === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-surface-border bg-surface-card p-8 text-center">
                    <PackageSearch className="mb-2.5 h-9 w-9 text-text-muted" />
                    <h2 className="text-base font-semibold text-text-main">Chưa có đơn hàng nào</h2>
                    <p className="mt-1 max-w-sm text-xs sm:text-sm text-text-sub">
                        {emptyMessages[activeStatus] ??
                            "Các đơn hàng của bạn sẽ xuất hiện ở đây để bạn theo dõi và quản lý."}
                    </p>
                </div>
            ) : (
                <div className="space-y-3.5">
                    {orders.map((order) => (
                        <OrderHistoryCard
                            key={order.order_id}
                            order={order}
                            expanded={selectedOrderId === order.order_id}
                            onToggle={handleToggleOrder}
                            onComplete={handleCompleteOrder}
                            onCancel={handleCancelOrder}
                            onPay={handlePayOrder}
                            isCompleting={isCompleting === order.order_id}
                            isCancelling={isCancelling === order.order_id}
                            isPaying={isPaying === order.order_id}
                        />
                    ))}

                    <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onLoadMore={loadMore} />
                </div>
            )}

            <OrderDetailModal
                isOpen={Boolean(selectedOrderId)}
                onClose={() => setSelectedOrderId(null)}
                order={selectedOrder}
                loading={isDetailLoading}
                onPay={handlePayOrder}
                isPaying={isPaying === selectedOrder?.order_id}
                onCancel={handleCancelOrder}
                onComplete={handleCompleteOrder}
                isCancelling={isCancelling === selectedOrder?.order_id}
                isCompleting={isCompleting === selectedOrder?.order_id}
            />

            <CancelOrderModal
                isOpen={isCancelModalOpen}
                orderId={cancelOrderId}
                onClose={handleCloseCancelModal}
                onConfirm={handleConfirmCancel}
                isSubmitting={isCancelling === cancelOrderId}
            />

            <SepayQrModal
                isOpen={isSepayModalOpen}
                orderId={sepayOrderId}
                qrData={sepayQrData}
                onClose={() => setIsSepayModalOpen(false)}
                onRefreshQr={async () => {
                    if (!sepayOrderId) return;
                    const payment = await paymentApi.createPayment({ order_id: sepayOrderId });
                    if (payment?.qr_data) {
                        setSepayQrData(payment.qr_data);
                    }
                }}
                onPaymentSuccess={(updatedOrder) => {
                    setSelectedOrder(updatedOrder);
                    setIsSepayModalOpen(false);
                    refresh();
                }}
            />
        </main>
    );
}