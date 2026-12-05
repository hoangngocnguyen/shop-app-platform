import {
    Calendar,
    MapPin,
    Phone,
    ShieldAlert,
    Truck,
    User,
} from "lucide-react";
import type { AdminOrderDetail } from "../types";
import { ORDER_STATUS } from "@/features/orders/types";
import {
    getOrderStatusClass,
    getPaymentStatusClass,
    getPaymentStatusLabel,
    getStatusLabel,
} from "@/features/orders/utils/orderStatus";
import { formatAdminOrderDate } from "./orderDetailUtils";

interface OrderDetailOverviewProps {
    order: AdminOrderDetail;
}

export function OrderDetailOverview({ order }: OrderDetailOverviewProps) {
    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface-bg p-4">
                <div>
                    <span className="text-xs text-text-muted">Ngày đặt đơn</span>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-text-main sm:text-sm">
                        <Calendar className="h-3.5 w-3.5 text-text-muted" />
                        <span>{formatAdminOrderDate(order.created_at)}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${getOrderStatusClass(order.status)}`}
                    >
                        {getStatusLabel(order.status)}
                    </span>
                    <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${getPaymentStatusClass(order.payment_status)}`}
                    >
                        {getPaymentStatusLabel(order.payment_status)}
                    </span>
                </div>
            </div>

            {order.status === ORDER_STATUS.CANCELLED && (
                <div className="space-y-1 rounded-2xl border border-status-error/30 bg-status-error-bg/60 p-4 text-status-error">
                    <div className="flex items-center gap-2 text-sm font-bold">
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        <span>Đơn hàng đã bị hủy</span>
                    </div>
                    <p className="text-xs text-text-sub">
                        <strong className="text-text-main">Lý do:</strong>{" "}
                        {order.cancel_reason || "Không có lý do cụ thể"}
                    </p>
                    <p className="text-xs text-text-sub">
                        <strong className="text-text-main">Người hủy:</strong>{" "}
                        {order.cancelled_by_type || "Hệ thống"} •{" "}
                        {formatAdminOrderDate(order.cancelled_at)}
                    </p>
                </div>
            )}

            <section className="space-y-3 rounded-2xl border border-surface-border bg-surface-card p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Thông tin nhận hàng
                </h4>
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 sm:text-sm">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-text-muted">
                            <User className="h-3.5 w-3.5" />
                            <span>Người nhận:</span>
                        </div>
                        <p className="font-semibold text-text-main">
                            {order.shipping_recipient_name}
                        </p>
                    </div>
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-text-muted">
                            <Phone className="h-3.5 w-3.5" />
                            <span>Số điện thoại:</span>
                        </div>
                        <p className="font-semibold text-text-main">
                            {order.shipping_phone}
                        </p>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                        <div className="flex items-center gap-1.5 text-text-muted">
                            <MapPin className="h-3.5 w-3.5" />
                            <span>Địa chỉ giao hàng:</span>
                        </div>
                        <p className="font-medium text-text-main">
                            {order.shipping_address_line}, {order.shipping_ward_name},{" "}
                            {order.shipping_province_name}
                        </p>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                        <div className="flex items-center gap-1.5 text-text-muted">
                            <Truck className="h-3.5 w-3.5" />
                            <span>Shipper phụ trách:</span>
                        </div>
                        <p className="font-medium text-text-main">
                            {order.shipper_name || "Chưa có shipper nhận đơn"}
                            {order.shipping_at
                                ? ` • Nhận đơn lúc ${formatAdminOrderDate(order.shipping_at)}`
                                : ""}
                        </p>
                    </div>
                    {order.note && (
                        <div className="space-y-1 rounded-xl border border-surface-border bg-surface-bg p-2.5 sm:col-span-2">
                            <span className="text-[11px] font-semibold text-text-muted">
                                Ghi chú từ khách hàng:
                            </span>
                            <p className="text-xs italic text-text-main">
                                &ldquo;{order.note}&rdquo;
                            </p>
                        </div>
                    )}
                </div>
            </section>
        </>
    );
}
