"use client";

import Image from "next/image";
import Link from "next/link";
import { CalendarClock, Check, MapPin, Package2, Truck, XCircle } from "lucide-react";
import { ORDER_STATUS, type OrderDetailResponse } from "@/features/orders/types";
import {
    formatDateTime,
    formatMoney,
    getPaymentStatusClass,
    getPaymentStatusLabel,
    getStatusLabel,
} from "@/features/orders/utils/orderStatus";
import { OrderItemReviewAction } from "@/features/reviews/components/OrderItemReviewAction";

interface OrderHistoryExpandPanelProps {
    order: OrderDetailResponse | null;
    loading?: boolean;
}

const PROGRESS_STEPS = [
    { key: "PENDING", label: "Chờ xử lý" },
    { key: "PROCESSING", label: "Đang xử lý" },
    { key: "SHIPPING", label: "Đang giao" },
    { key: "DELIVERED", label: "Đã giao" },
    { key: "COMPLETED", label: "Hoàn thành" },
] as const;

export function OrderHistoryExpandPanel({
    order,
    loading = false,
}: OrderHistoryExpandPanelProps) {
    if (loading) {
        return (
            <div className="animate-pulse space-y-4" aria-label="Đang tải chi tiết đơn hàng">
                <div className="h-16 rounded-xl bg-surface-hover" />
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="h-28 rounded-xl bg-surface-hover" />
                    <div className="h-28 rounded-xl bg-surface-hover" />
                </div>
                <div className="h-36 rounded-xl bg-surface-hover" />
            </div>
        );
    }

    if (!order) return null;

    const isCancelled = order.status === ORDER_STATUS.CANCELLED;
    const currentStep = PROGRESS_STEPS.findIndex((s) => s.key === order.status);
    const fullAddress = [
        order.shipping_address_line,
        order.shipping_ward_name,
        order.shipping_province_name,
    ]
        .filter(Boolean)
        .join(", ");

    const paymentMethodLabel =
        order.payment_method === "VNPAY"
            ? "VNPAY"
            : order.payment_method === "COD"
              ? "COD (Nhận hàng trả tiền)"
              : order.payment_method;

    const paymentTextColorClass = getPaymentStatusClass(order.payment_status)
        .split(" ")
        .filter((cls) => cls.startsWith("text-"))
        .join(" ");

    return (
        <div className="space-y-5 text-sm">
            {/* Tiến độ đơn hàng (ẩn khi đã hủy) */}
            {!isCancelled && currentStep >= 0 && (
                <section className="rounded-xl border border-surface-border bg-surface-bg/40 px-3 py-3.5 sm:px-4">
                    <div className="grid grid-cols-5 gap-1">
                        {PROGRESS_STEPS.map((step, index) => {
                            const done = index < currentStep;
                            const active = index === currentStep;
                            return (
                                <div key={step.key} className="text-center">
                                    <div
                                        className={[
                                            "mx-auto mb-1.5 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors",
                                            done || active
                                                ? "bg-primary text-primary-contrast"
                                                : "bg-surface-hover text-text-muted",
                                        ].join(" ")}
                                    >
                                        {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                                    </div>
                                    <span
                                        className={`block text-[11px] leading-tight ${
                                            active ? "font-semibold text-primary" : "text-text-sub"
                                        }`}
                                    >
                                        {step.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Lý do hủy */}
            {isCancelled && order.cancel_reason && (
                <div className="flex items-start gap-2.5 rounded-xl border border-status-error/25 bg-status-error-bg px-3.5 py-3 text-xs sm:text-sm text-status-error">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                        <p className="font-semibold">Đơn hàng đã bị hủy</p>
                        <p className="mt-0.5 text-status-error/90">{order.cancel_reason}</p>
                    </div>
                </div>
            )}

            {/* Địa chỉ + Thông tin đơn */}
            <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-xl border border-surface-border p-3.5 sm:p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-main">
                        <MapPin className="h-3.5 w-3.5 text-primary" />
                        Địa chỉ nhận hàng
                    </h3>
                    <p className="text-sm font-semibold text-text-main">
                        {order.shipping_recipient_name}
                        {order.shipping_phone && (
                            <span className="font-normal text-text-sub">
                                {" "}
                                · {order.shipping_phone}
                            </span>
                        )}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-text-sub sm:text-[13px]">
                        {fullAddress}
                    </p>
                    {order.note && (
                        <p className="mt-2 rounded-lg bg-surface-bg px-2.5 py-1.5 text-xs text-text-sub">
                            <span className="font-medium text-text-main">Ghi chú:</span>{" "}
                            {order.note}
                        </p>
                    )}
                </section>

                <section className="rounded-xl border border-surface-border p-3.5 sm:p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-main">
                        <Truck className="h-3.5 w-3.5 text-primary" />
                        Thông tin đơn hàng
                    </h3>
                    <dl className="divide-y divide-surface-border/60 text-xs sm:text-[13px]">
                        <div className="flex items-center justify-between gap-3 py-1.5 first:pt-0">
                            <dt className="shrink-0 text-text-sub">Trạng thái</dt>
                            <dd className="text-right font-semibold text-text-main">
                                {getStatusLabel(order.status)}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-1.5">
                            <dt className="shrink-0 text-text-sub">Phương thức</dt>
                            <dd className="text-right font-medium text-text-main">
                                {paymentMethodLabel}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-1.5">
                            <dt className="shrink-0 text-text-sub">Thanh toán</dt>
                            <dd className={`text-right font-semibold ${paymentTextColorClass}`}>
                                {getPaymentStatusLabel(order.payment_status)}
                            </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-1.5 last:pb-0">
                            <dt className="shrink-0 text-text-sub">Ngày đặt</dt>
                            <dd className="text-right font-medium text-text-main">
                                {formatDateTime(order.created_at)}
                            </dd>
                        </div>
                        {order.estimated_delivery_date && (
                            <div className="flex items-center justify-between gap-3 py-1.5 last:pb-0">
                                <dt className="shrink-0 text-text-sub">Dự kiến giao</dt>
                                <dd className="text-right font-medium text-text-main">
                                    {formatDateTime(order.estimated_delivery_date)}
                                </dd>
                            </div>
                        )}
                    </dl>
                </section>
            </div>

            {/* Danh sách sản phẩm */}
            <section className="rounded-xl border border-surface-border p-3.5 sm:p-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-main">
                    <Package2 className="h-3.5 w-3.5 text-primary" />
                    Sản phẩm ({order.order_details.length})
                </h3>
                <ul className="divide-y divide-surface-border/60">
                    {order.order_details.map((item) => (
                        <li
                            key={`${order.order_id}-${item.product_id}`}
                            className="flex items-start gap-3 py-3 first:pt-1 last:pb-0"
                        >
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-surface-bg sm:h-14 sm:w-14">
                                {item.product_image ? (
                                    <Image
                                        src={item.product_image}
                                        alt={item.product_name}
                                        width={56}
                                        height={56}
                                        unoptimized
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <Package2 className="h-5 w-5 text-text-muted" />
                                )}
                            </div>

                            <div className="min-w-0 flex-1">
                                <Link
                                    href={`/products/${item.product_id}`}
                                    className="line-clamp-2 text-xs font-semibold text-text-main hover:text-primary hover:underline sm:text-sm"
                                >
                                    {item.product_name}
                                </Link>
                                <p className="mt-0.5 text-xs text-text-sub">
                                    SL: <span className="font-medium text-text-main">{item.quantity}</span>
                                    <span className="mx-1.5 text-text-disabled">·</span>
                                    Đơn giá: {formatMoney(item.price)}
                                </p>
                                {item.order_detail_id && (
                                    <div className="mt-1.5">
                                        <OrderItemReviewAction
                                            orderItemId={item.order_detail_id}
                                            orderStatus={order.status}
                                            productName={item.product_name}
                                            initialReview={item.review}
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="shrink-0 text-right text-xs font-bold text-price sm:text-sm">
                                {formatMoney(item.total_price)}
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            {/* Nhật ký trạng thái */}
            {order.order_logs?.length > 0 && (
                <section className="rounded-xl border border-surface-border p-3.5 sm:p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-text-main">
                        <CalendarClock className="h-3.5 w-3.5 text-primary" />
                        Nhật ký trạng thái
                    </h3>
                    <ul className="divide-y divide-surface-border/60 text-xs sm:text-[13px]">
                        {order.order_logs.map((log, index) => {
                            const isPaymentSuccess = log.note?.includes("Thanh toán thành công");
                            const isPaymentFailed =
                                log.note?.includes("Thanh toán") &&
                                log.note?.includes("không thành công");
                            const displayLabel = isPaymentSuccess
                                ? "Thanh toán thành công"
                                : isPaymentFailed
                                  ? "Thanh toán thất bại"
                                  : getStatusLabel(log.status);

                            return (
                                <li
                                    key={`${log.timestamp}-${index}`}
                                    className="py-2 first:pt-0 last:pb-0"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span
                                            className={`font-semibold ${
                                                isPaymentSuccess
                                                    ? "text-status-success"
                                                    : isPaymentFailed
                                                      ? "text-status-error"
                                                      : "text-text-main"
                                            }`}
                                        >
                                            {displayLabel}
                                        </span>
                                        <span className="shrink-0 text-[11px] text-text-muted">
                                            {formatDateTime(log.timestamp)}
                                        </span>
                                    </div>
                                    {log.note && (
                                        <p className="mt-0.5 text-xs text-text-sub">
                                            {log.status === ORDER_STATUS.CANCELLED
                                                ? order.cancel_reason
                                                : log.note}
                                        </p>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
        </div>
    );
}