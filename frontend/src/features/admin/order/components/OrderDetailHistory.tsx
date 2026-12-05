import { getOrderStatusClass, getStatusLabel } from "@/features/orders/utils/orderStatus";
import type { AdminOrderDetail } from "../types";
import { formatAdminOrderDate } from "./orderDetailUtils";

interface OrderDetailHistoryProps {
    order: AdminOrderDetail;
}

export function OrderDetailHistory({ order }: OrderDetailHistoryProps) {
    if (!order.order_logs?.length) return null;

    return (
        <section className="space-y-3 rounded-2xl border border-surface-border bg-surface-card p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Nhật ký trạng thái ({order.order_logs.length})
            </h4>
            <div className="relative ml-2 space-y-4 border-l-2 border-surface-border pl-6">
                {order.order_logs.map((log, index) => (
                    <div key={`log-${index}`} className="relative text-xs">
                        <div className="absolute -left-[31px] top-0.5 h-3.5 w-3.5 rounded-full border-2 border-primary bg-surface-card" />
                        <div className="flex items-center gap-2">
                            <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${getOrderStatusClass(log.status)}`}
                            >
                                {getStatusLabel(log.status)}
                            </span>
                            <span className="text-[11px] text-text-muted">
                                {formatAdminOrderDate(log.timestamp)}
                            </span>
                        </div>
                        {log.note && (
                            <p className="mt-1 text-text-sub">{log.note}</p>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}
