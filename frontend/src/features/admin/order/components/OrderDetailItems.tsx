import Image from "next/image";
import { Package } from "lucide-react";
import type { AdminOrderDetail } from "../types";
import { formatMoney } from "@/features/orders/utils/orderStatus";

interface OrderDetailItemsProps {
    order: AdminOrderDetail;
}

function getPaymentMethodLabel(method: AdminOrderDetail["payment_method"]) {
    if (method === "BANK_TRANSFER") return "Chuyển khoản VietQR";
    if (method === "VNPAY") return "Cổng VNPAY";
    return "Thanh toán khi nhận hàng (COD)";
}

export function OrderDetailItems({ order }: OrderDetailItemsProps) {
    return (
        <section className="space-y-3 rounded-2xl border border-surface-border bg-surface-card p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Danh sách sản phẩm ({order.order_details.length})
            </h4>
            <div className="divide-y divide-surface-border">
                {order.order_details.map((item, index) => (
                    <div
                        key={`detail-item-${index}`}
                        className="flex items-center justify-between gap-3 py-3"
                    >
                        <div className="flex items-center gap-3">
                            <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-surface-border bg-surface-bg">
                                {item.product_image ? (
                                    <Image
                                        src={item.product_image}
                                        alt={item.product_name}
                                        fill
                                        sizes="48px"
                                        className="object-cover"
                                    />
                                ) : (
                                    <Package className="h-6 w-6 text-text-muted" />
                                )}
                            </div>
                            <div>
                                <p className="line-clamp-1 text-xs font-semibold text-text-main sm:text-sm">
                                    {item.product_name}
                                </p>
                                <p className="mt-0.5 text-xs text-text-muted">
                                    Đơn giá: {formatMoney(item.price)} • Số lượng:{" "}
                                    {item.quantity}
                                </p>
                            </div>
                        </div>
                        <div className="shrink-0 text-right">
                            <span className="text-xs font-extrabold text-text-main sm:text-sm">
                                {formatMoney(item.total_price)}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            <div className="space-y-1.5 border-t border-surface-border pt-3 text-xs sm:text-sm">
                <div className="flex justify-between text-text-sub">
                    <span>Tiền hàng:</span>
                    <span>{formatMoney(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-text-sub">
                    <span>Phí vận chuyển:</span>
                    <span>{formatMoney(order.shipping_fee)}</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-surface-border pt-2 text-base font-extrabold text-rose-600 dark:text-rose-400">
                    <span>Tổng thanh toán:</span>
                    <span>{formatMoney(order.total_amount)}</span>
                </div>
                <div className="text-right text-[11px] text-text-muted">
                    Phương thức:{" "}
                    <strong>{getPaymentMethodLabel(order.payment_method)}</strong>
                </div>
            </div>
        </section>
    );
}
