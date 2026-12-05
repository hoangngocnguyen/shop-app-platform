"use client";

import { Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useAdminOrderStore } from "../stores";
import { OrderDetailActions } from "./OrderDetailActions";
import { OrderDetailHistory } from "./OrderDetailHistory";
import { OrderDetailItems } from "./OrderDetailItems";
import { OrderDetailOverview } from "./OrderDetailOverview";

interface OrderDetailModalProps {
    isOpen: boolean;
    onClose: () => void;
    onOpenCancelModal: (orderId: string) => void;
}

export function OrderDetailModal({
    isOpen,
    onClose,
    onOpenCancelModal,
}: OrderDetailModalProps) {
    const order = useAdminOrderStore((state) => state.selectedOrder);
    const isDetailLoading = useAdminOrderStore((state) => state.isDetailLoading);
    const isActionLoading = useAdminOrderStore((state) => state.isActionLoading);
    const confirmOrders = useAdminOrderStore((state) => state.confirmOrders);
    const startShippingOrders = useAdminOrderStore(
        (state) => state.startShippingOrders
    );
    const completeDeliveryOrders = useAdminOrderStore(
        (state) => state.completeDeliveryOrders
    );

    const handleQuickAction = async (
        action: "confirm" | "shipping" | "delivered"
    ) => {
        if (!order) return;

        const actions = {
            confirm: confirmOrders,
            shipping: startShippingOrders,
            delivered: completeDeliveryOrders,
        };
        await actions[action]([order.order_id]);
        onClose();
    };

    if (!isOpen) return null;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={order ? `Chi tiết đơn hàng #${order.order_id}` : "Chi tiết đơn hàng"}
            maxWidth="2xl"
        >
            {isDetailLoading || !order ? (
                <div className="flex flex-col items-center justify-center py-16 text-text-sub">
                    <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm">Đang tải toàn bộ thông tin đơn hàng...</p>
                </div>
            ) : (
                <div className="max-h-[75vh] space-y-6 overflow-y-auto pr-1">
                    <OrderDetailOverview order={order} />
                    <OrderDetailItems order={order} />
                    <OrderDetailHistory order={order} />
                    <OrderDetailActions
                        order={order}
                        isActionLoading={isActionLoading}
                        onClose={onClose}
                        onOpenCancelModal={onOpenCancelModal}
                        onQuickAction={handleQuickAction}
                    />
                </div>
            )}
        </Modal>
    );
}
