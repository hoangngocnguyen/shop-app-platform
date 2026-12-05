import {
    CheckCircle2,
    PackageCheck,
    Truck,
    XCircle,
} from "lucide-react";
import type { AdminOrderDetail } from "../types";
import { ORDER_STATUS } from "@/features/orders/types";

type QuickAction = "confirm" | "shipping" | "delivered";

interface OrderDetailActionsProps {
    order: AdminOrderDetail;
    isActionLoading: boolean;
    onClose: () => void;
    onOpenCancelModal: (orderId: string) => void;
    onQuickAction: (action: QuickAction) => Promise<void>;
}

export function OrderDetailActions({
    order,
    isActionLoading,
    onClose,
    onOpenCancelModal,
    onQuickAction,
}: OrderDetailActionsProps) {
    const canCancel =
        order.status !== ORDER_STATUS.DELIVERED &&
        order.status !== ORDER_STATUS.COMPLETED &&
        order.status !== ORDER_STATUS.CANCELLED;

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-4">
            <div>
                {canCancel && (
                    <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() => {
                            onOpenCancelModal(order.order_id);
                            onClose();
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-status-error/30 px-3.5 py-2 text-xs font-bold text-status-error transition-colors hover:bg-status-error-bg disabled:opacity-50"
                    >
                        <XCircle className="h-4 w-4" />
                        <span>Hủy đơn này</span>
                    </button>
                )}
            </div>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={onClose}
                    className="cursor-pointer rounded-xl border border-surface-border px-4 py-2 text-xs font-semibold text-text-sub transition-colors hover:bg-surface-hover sm:text-sm"
                >
                    Đóng
                </button>
                {order.status === ORDER_STATUS.PENDING && (
                    <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() => onQuickAction("confirm")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-status-info px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-status-info/90 disabled:opacity-50 sm:text-sm"
                    >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Xác nhận xử lý</span>
                    </button>
                )}
                {order.status === ORDER_STATUS.PROCESSING && (
                    <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() => onQuickAction("shipping")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-primary-hover disabled:opacity-50 sm:text-sm"
                    >
                        <Truck className="h-4 w-4" />
                        <span>Bắt đầu giao</span>
                    </button>
                )}
                {order.status === ORDER_STATUS.SHIPPING && (
                    <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() => onQuickAction("delivered")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-status-success px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-status-success/90 disabled:opacity-50 sm:text-sm"
                    >
                        <PackageCheck className="h-4 w-4" />
                        <span>Đã giao thành công</span>
                    </button>
                )}
            </div>
        </div>
    );
}
