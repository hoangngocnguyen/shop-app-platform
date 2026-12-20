"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
    Check,
    CheckCircle2,
    ClipboardList,
    Copy,
    CreditCard,
    Loader2,
    MapPin,
    Package,
    QrCode,
    Receipt,
    ShoppingBag,
} from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { useOrderStore } from "@/features/orders/stores";
import { paymentApi } from "@/features/payment/api";
import SepayQrModal from "@/features/payment/sepay/components/SepayQrModal";
import type { SepayQrData } from "@/features/payment/types";
import {
    ORDER_STATUS,
    ORDER_STATUS_LABELS,
    PAYMENT_METHOD,
    PAYMENT_STATUS,
    type OrderDetailResponse,
    type PaymentMethod,
} from "@/features/orders/types";

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
    [PAYMENT_METHOD.BANK_TRANSFER]: "Chuyển khoản VietQR (SePay)",
    [PAYMENT_METHOD.VNPAY]: "Cổng thanh toán VNPAY",
    [PAYMENT_METHOD.COD]: "Thanh toán khi nhận hàng (COD)",
};

const PAYMENT_STATUS_BADGES: Record<string, { label: string; className: string }> = {
    [PAYMENT_STATUS.PAID]: {
        label: "Đã thanh toán",
        className: "bg-status-success-bg text-status-success border-status-success/20",
    },
    [PAYMENT_STATUS.PENDING]: {
        label: "Chờ thanh toán",
        className: "bg-status-warning-bg text-status-warning border-status-warning/20",
    },
    [PAYMENT_STATUS.FAILED]: {
        label: "Thanh toán thất bại",
        className: "bg-status-error-bg text-status-error border-status-error/20",
    },
    [PAYMENT_STATUS.REFUNDED]: {
        label: "Đã hoàn tiền",
        className: "bg-surface-hover text-text-sub border-surface-border",
    },
};

const formatMoney = (value: number | string) => {
    const numericValue = typeof value === "number" ? value : Number(value ?? 0);
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(numericValue);
};

const formatDateTime = (iso?: string) => {
    if (!iso) return "—";
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return "—";
    return new Intl.DateTimeFormat("vi-VN", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(parsed);
};

const buildFallbackOrderDetail = (
    orderIdValue: string,
    createdOrderValue?: {
        order_id: string;
        payment_method: OrderDetailResponse["payment_method"];
        status: OrderDetailResponse["status"];
        total: number | string;
    }
): OrderDetailResponse => ({
    order_id: createdOrderValue?.order_id ?? orderIdValue,
    user_id: "",
    payment_method: createdOrderValue?.payment_method ?? PAYMENT_METHOD.COD,
    payment_status: PAYMENT_STATUS.PENDING,
    status: createdOrderValue?.status ?? ORDER_STATUS.PENDING,
    address_id: null,
    shipping_recipient_name: "",
    shipping_phone: "",
    shipping_province_name: "",
    shipping_ward_name: "",
    shipping_address_line: "",
    note: null,
    order_details: [],
    order_logs: [],
    subtotal: createdOrderValue?.total ?? 0,
    shipping_fee: 0,
    total_amount: createdOrderValue?.total ?? 0,
    created_at: new Date().toISOString(),
    estimated_delivery_date: null,
    delivered_at: null,
    cancel_reason: null,
    cancelled_by_type: null,
    cancelled_by_id: null,
    cancelled_at: null,
});

export default function OrderSuccessPage() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-[80vh] items-center justify-center bg-surface-bg px-4 text-xs sm:text-sm text-text-sub">
                    Đang tải kết quả đơn hàng...
                </div>
            }
        >
            <OrderSuccessContent />
        </Suspense>
    );
}

function OrderSuccessContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const orderId = searchParams.get("order_id") ?? "";
    const { selectedOrder, setSelectedOrder, fetchOrderById } = useOrderStore();
    const [detail, setDetail] = useState<OrderDetailResponse | null>(() =>
        selectedOrder?.order_id === orderId ? selectedOrder : null
    );
    const [isFetching, setIsFetching] = useState(true);
    const [isPaying, setIsPaying] = useState(false);
    const [isCopiedOrderId, setIsCopiedOrderId] = useState(false);
    const [sepayQrData, setSepayQrData] = useState<SepayQrData | null>(null);
    const [isQrModalOpen, setIsQrModalOpen] = useState(false);

    useEffect(() => {
        if (!orderId) {
            router.replace("/");
            return;
        }

        let isMounted = true;
        const loadOrder = async () => {
            setIsFetching(true);
            try {
                // Luôn gọi API lấy thông tin mới nhất từ Backend để đảm bảo payment_status & order_details chính xác
                const freshOrder = await fetchOrderById(orderId);
                if (!isMounted) return;

                const storeState = useOrderStore.getState();
                if (freshOrder) {
                    setDetail(freshOrder);
                    setSelectedOrder(freshOrder);
                } else if (storeState.selectedOrder?.order_id === orderId) {
                    setDetail(storeState.selectedOrder);
                } else if (storeState.createdOrder?.order_id === orderId) {
                    setDetail(buildFallbackOrderDetail(orderId, storeState.createdOrder));
                } else {
                    setDetail(buildFallbackOrderDetail(orderId));
                }
            } finally {
                if (isMounted) {
                    setIsFetching(false);
                }
            }
        };

        loadOrder();
        return () => {
            isMounted = false;
        };
    }, [orderId, router]);

    const renderState = detail ?? buildFallbackOrderDetail(orderId);

    const paymentMethodLabel = useMemo(() => {
        return PAYMENT_METHOD_LABELS[renderState.payment_method] ?? renderState.payment_method;
    }, [renderState.payment_method]);

    const paymentBadge = useMemo(() => {
        if (renderState.payment_method === PAYMENT_METHOD.COD && renderState.payment_status === PAYMENT_STATUS.PENDING) {
            return {
                label: "Thanh toán khi nhận hàng",
                className: "bg-primary-light text-primary border-primary/20",
            };
        }
        return (
            PAYMENT_STATUS_BADGES[renderState.payment_status] ?? {
                label: renderState.payment_status,
                className: "bg-surface-hover text-text-sub border-surface-border",
            }
        );
    }, [renderState.payment_method, renderState.payment_status]);

    const isPaid = renderState.payment_status === PAYMENT_STATUS.PAID;
    const canPayNow =
        (renderState.payment_method === PAYMENT_METHOD.VNPAY ||
            renderState.payment_method === PAYMENT_METHOD.BANK_TRANSFER) &&
        !isPaid &&
        renderState.status === ORDER_STATUS.PENDING;

    const handleCopyOrderId = async () => {
        try {
            await navigator.clipboard.writeText(renderState.order_id);
            setIsCopiedOrderId(true);
            toast.success("Đã sao chép mã đơn hàng");
            window.setTimeout(() => setIsCopiedOrderId(false), 1800);
        } catch {
            toast.error("Không thể sao chép mã đơn hàng");
        }
    };

    const handlePayNow = async () => {
        if (!orderId) return;
        setIsPaying(true);

        try {
            const payment = await paymentApi.createPayment({ order_id: orderId });
            if (payment?.qr_data) {
                setSepayQrData(payment.qr_data);
                setIsQrModalOpen(true);
                return;
            }
            if (!payment?.payment_url) {
                toast.error("Không thể khởi tạo thanh toán. Vui lòng thử lại.");
                return;
            }
            window.location.href = payment.payment_url;
        } catch {
            toast.error("Có lỗi xảy ra khi khởi tạo thanh toán.");
        } finally {
            setIsPaying(false);
        }
    };

    if (isFetching && !detail) {
        return (
            <main className="flex min-h-[80vh] items-center justify-center bg-surface-bg px-4">
                <div className="flex items-center gap-2.5 rounded-xl border border-surface-border bg-surface-card px-4 py-3 text-xs sm:text-sm font-medium text-text-sub shadow-xs">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Đang tải thông tin đơn hàng...
                </div>
            </main>
        );
    }

    const fullAddress = [
        renderState.shipping_address_line,
        renderState.shipping_ward_name,
        renderState.shipping_province_name,
    ]
        .filter(Boolean)
        .join(", ");

    return (
        <main className="min-h-[85vh] bg-surface-bg px-4 py-8 sm:px-6">
            <div className="mx-auto w-full max-w-2xl space-y-4">
                {/* Header xác nhận thành công */}
                <div className="rounded-2xl border border-surface-border bg-surface-card p-6 sm:p-7 shadow-xs">
                    <div className="flex flex-col items-center text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-status-success-bg text-status-success">
                            <CheckCircle2 className="h-8 w-8" />
                        </div>
                        <h1 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-text-main">
                            {isPaid ? "Đặt hàng & Thanh toán thành công" : "Đặt hàng thành công"}
                        </h1>
                        <p className="mt-1 text-xs sm:text-sm text-text-sub">
                            {isPaid
                                ? "Hệ thống đã ghi nhận thanh toán của bạn. Đơn hàng đang được chuẩn bị để giao."
                                : renderState.payment_method === PAYMENT_METHOD.COD
                                ? "Đơn hàng của bạn đã được tiếp nhận. Bạn sẽ thanh toán tiền mặt khi nhận hàng."
                                : "Đơn hàng của bạn đã được tạo. Vui lòng hoàn tất thanh toán để shop tiến hành xử lý."}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface-bg px-3 py-1.5 text-xs">
                                <span className="text-text-muted">Mã đơn:</span>
                                <span className="font-mono font-bold text-text-main">{renderState.order_id}</span>
                                <button
                                    type="button"
                                    onClick={handleCopyOrderId}
                                    aria-label="Sao chép mã đơn hàng"
                                    className="rounded p-0.5 text-primary hover:bg-primary-light transition-colors cursor-pointer"
                                >
                                    {isCopiedOrderId ? (
                                        <Check className="h-3.5 w-3.5" />
                                    ) : (
                                        <Copy className="h-3.5 w-3.5" />
                                    )}
                                </button>
                            </div>
                            <span
                                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${paymentBadge.className}`}
                            >
                                {paymentBadge.label}
                            </span>
                        </div>
                    </div>

                    {/* Thông tin tổng quan đơn */}
                    <div className="mt-6 grid gap-3 rounded-xl border border-surface-border bg-surface-bg/60 p-4 sm:grid-cols-2">
                        <div>
                            <p className="text-[11px] font-medium text-text-muted">Ngày đặt hàng</p>
                            <p className="mt-0.5 text-xs sm:text-sm font-medium text-text-main">
                                {formatDateTime(renderState.created_at)}
                            </p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium text-text-muted">Trạng thái đơn hàng</p>
                            <p className="mt-0.5 text-xs sm:text-sm font-semibold text-text-main">
                                {ORDER_STATUS_LABELS[renderState.status] ?? renderState.status}
                            </p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium text-text-muted">Phương thức thanh toán</p>
                            <p className="mt-0.5 text-xs sm:text-sm font-medium text-text-main">{paymentMethodLabel}</p>
                        </div>
                        <div>
                            <p className="text-[11px] font-medium text-text-muted">Tổng thanh toán</p>
                            <p className="mt-0.5 text-sm sm:text-base font-bold text-price">
                                {formatMoney(renderState.total_amount)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Thông tin giao hàng */}
                {(renderState.shipping_recipient_name || fullAddress) && (
                    <div className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-sm font-bold text-text-main">
                            <MapPin className="h-4 w-4 text-primary" />
                            <span>Thông tin nhận hàng</span>
                        </div>
                        <div className="mt-3 space-y-1 text-xs sm:text-sm">
                            <p className="font-semibold text-text-main">
                                {renderState.shipping_recipient_name}
                                {renderState.shipping_phone ? ` · ${renderState.shipping_phone}` : ""}
                            </p>
                            {fullAddress && <p className="text-text-sub">{fullAddress}</p>}
                            {renderState.note && (
                                <p className="pt-1 text-xs text-text-muted">
                                    Ghi chú: <span className="text-text-sub">{renderState.note}</span>
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Chi tiết sản phẩm & Tiền */}
                {renderState.order_details.length > 0 && (
                    <div className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-sm font-bold text-text-main">
                            <Receipt className="h-4 w-4 text-primary" />
                            <span>Chi tiết đơn hàng ({renderState.order_details.length} sản phẩm)</span>
                        </div>

                        <div className="mt-3 divide-y divide-surface-border">
                            {renderState.order_details.map((item) => (
                                <div key={item.product_id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-surface-bg">
                                        {item.product_image ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={item.product_image}
                                                alt={item.product_name}
                                                className="h-full w-full object-contain p-1"
                                            />
                                        ) : (
                                            <Package className="h-5 w-5 text-text-muted" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs sm:text-sm font-semibold text-text-main">
                                            {item.product_name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-text-muted">
                                            {formatMoney(item.price)} x {item.quantity}
                                        </p>
                                    </div>
                                    <p className="shrink-0 text-xs sm:text-sm font-bold text-text-main">
                                        {formatMoney(item.total_price)}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <div className="mt-4 space-y-1.5 border-t border-surface-border pt-3 text-xs sm:text-sm">
                            <div className="flex justify-between text-text-sub">
                                <span>Tạm tính</span>
                                <span>{formatMoney(renderState.subtotal)}</span>
                            </div>
                            <div className="flex justify-between text-text-sub">
                                <span>Phí vận chuyển</span>
                                <span>
                                    {Number(renderState.shipping_fee) <= 0
                                        ? "Miễn phí"
                                        : formatMoney(renderState.shipping_fee)}
                                </span>
                            </div>
                            <div className="flex justify-between pt-1 text-sm sm:text-base font-bold text-text-main">
                                <span>Tổng cộng</span>
                                <span className="text-price">{formatMoney(renderState.total_amount)}</span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Nút điều hướng */}
                <div className="rounded-2xl border border-surface-border bg-surface-card p-4 sm:p-5 shadow-xs space-y-2.5">
                    {canPayNow ? (
                        <button
                            type="button"
                            onClick={handlePayNow}
                            disabled={isPaying}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover px-4 py-2.5 text-sm font-semibold text-primary-contrast shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                            {isPaying ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    <span>Đang khởi tạo thanh toán...</span>
                                </>
                            ) : renderState.payment_method === PAYMENT_METHOD.BANK_TRANSFER ? (
                                <>
                                    <QrCode className="h-4 w-4" />
                                    <span>Quét mã QR thanh toán</span>
                                </>
                            ) : (
                                <>
                                    <CreditCard className="h-4 w-4" />
                                    <span>Thanh toán ngay</span>
                                </>
                            )}
                        </button>
                    ) : null}

                    <div className="grid gap-2.5 sm:grid-cols-2">
                        <Link
                            href="/user/orders"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface-card hover:bg-surface-hover px-4 py-2.5 text-sm font-medium text-text-main transition-colors"
                        >
                            <ClipboardList className="h-4 w-4" />
                            <span>Xem lịch sử đơn hàng</span>
                        </Link>

                        <Link
                            href="/"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface-card hover:bg-surface-hover px-4 py-2.5 text-sm font-medium text-text-main transition-colors"
                        >
                            <ShoppingBag className="h-4 w-4" />
                            <span>Tiếp tục mua sắm</span>
                        </Link>
                    </div>
                </div>
            </div>

            <SepayQrModal
                isOpen={isQrModalOpen}
                orderId={orderId}
                qrData={sepayQrData}
                onClose={() => setIsQrModalOpen(false)}
                onRefreshQr={async () => {
                    if (!orderId) return;
                    const payment = await paymentApi.createPayment({ order_id: orderId });
                    if (payment?.qr_data) {
                        setSepayQrData(payment.qr_data);
                    }
                }}
                onPaymentSuccess={(updatedOrder) => {
                    setDetail(updatedOrder);
                    setSelectedOrder(updatedOrder);
                    setIsQrModalOpen(false);
                }}
            />
        </main>
    );
}
