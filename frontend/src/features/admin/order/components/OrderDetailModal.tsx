"use client";

import React from "react";
import Image from "next/image";
import {
  CheckCircle2,
  Loader2,
  Package,
  PackageCheck,
  ShieldAlert,
  Truck,
  XCircle,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { useAdminOrderStore } from "../stores";
import { ORDER_STATUS } from "@/features/orders/types";
import { AdminOrderReviewsPanel } from "@/features/reviews/components/AdminOrderReviewsPanel";
import {
  formatMoney,
  getOrderStatusClass,
  getPaymentStatusClass,
  getPaymentStatusLabel,
  getStatusLabel,
} from "@/features/orders/utils/orderStatus";

interface OrderDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCancelModal: (orderId: string) => void;
}

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  BANK_TRANSFER: "Chuyển khoản VietQR",
  VNPAY: "Cổng VNPAY",
  COD: "Thanh toán khi nhận hàng (COD)",
};

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  isOpen,
  onClose,
  onOpenCancelModal,
}) => {
  const {
    selectedOrder: order,
    isDetailLoading,
    confirmOrders,
    startShippingOrders,
    completeDeliveryOrders,
    isActionLoading,
  } = useAdminOrderStore();

  if (!isOpen) return null;

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return "Chưa cập nhật";
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(dateStr));
    } catch {
      return dateStr;
    }
  };

  const handleQuickAction = async (
    action: "confirm" | "shipping" | "delivered",
  ) => {
    if (!order) return;
    if (action === "confirm") {
      await confirmOrders([order.order_id]);
    } else if (action === "shipping") {
      await startShippingOrders([order.order_id]);
    } else if (action === "delivered") {
      await completeDeliveryOrders([order.order_id]);
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={order ? `Chi tiết đơn hàng #${order.order_id}` : "Chi tiết đơn hàng"}
      maxWidth="2xl"
    >
      {isDetailLoading || !order ? (
        <div className="flex flex-col items-center justify-center py-16 text-text-sub">
          <Loader2
            className="mb-3 size-7 animate-spin text-primary"
            aria-hidden="true"
          />
          <p className="text-sm">Đang tải thông tin đơn hàng...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 1. Tóm tắt thời gian & trạng thái */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-surface-border bg-surface-bg/70 px-4 py-3">
            <div>
              <span className="block text-[11px] font-medium text-text-muted">
                Thời gian đặt đơn
              </span>
              <span className="mt-0.5 block text-xs font-semibold text-text-main sm:text-sm">
                {formatDate(order.created_at)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${getOrderStatusClass(
                  order.status,
                )}`}
              >
                {getStatusLabel(order.status)}
              </span>
              <span
                className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${getPaymentStatusClass(
                  order.payment_status,
                )}`}
              >
                {getPaymentStatusLabel(order.payment_status)}
              </span>
            </div>
          </div>

          {/* 2. Thông tin hủy đơn (nếu có) */}
          {order.status === ORDER_STATUS.CANCELLED && (
            <div className="flex items-start gap-3 rounded-xl border border-status-error/25 bg-status-error-bg px-4 py-3">
              <ShieldAlert
                className="mt-0.5 size-4 shrink-0 text-status-error"
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-1 text-xs">
                <p className="font-semibold text-status-error">
                  Đơn hàng đã bị hủy
                </p>
                <p className="text-text-main">
                  <span className="text-text-sub">Lý do: </span>
                  {order.cancel_reason || "Không có lý do cụ thể"}
                </p>
                <p className="text-text-muted">
                  Bởi {order.cancelled_by_type || "Hệ thống"} ·{" "}
                  {formatDate(order.cancelled_at)}
                </p>
              </div>
            </div>
          )}

          {/* 3. Thông tin nhận hàng */}
          <div className="space-y-3 rounded-xl border border-surface-border bg-surface-card p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-sub">
              Thông tin nhận hàng
            </h4>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 sm:text-sm">
              <div>
                <span className="block text-xs text-text-muted">Người nhận</span>
                <p className="mt-0.5 font-semibold text-text-main">
                  {order.shipping_recipient_name}
                </p>
              </div>

              <div>
                <span className="block text-xs text-text-muted">
                  Số điện thoại
                </span>
                <p className="mt-0.5 font-semibold text-text-main">
                  {order.shipping_phone}
                </p>
              </div>

              <div className="sm:col-span-2">
                <span className="block text-xs text-text-muted">
                  Địa chỉ giao hàng
                </span>
                <p className="mt-0.5 font-medium text-text-main">
                  {[
                    order.shipping_address_line,
                    order.shipping_ward_name,
                    order.shipping_province_name,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              </div>

              {order.note && (
                <div className="rounded-xl border border-surface-border bg-surface-bg/70 px-3 py-2 sm:col-span-2">
                  <span className="block text-[11px] font-medium text-text-muted">
                    Ghi chú từ khách hàng
                  </span>
                  <p className="mt-0.5 text-xs text-text-main">
                    &ldquo;{order.note}&rdquo;
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 4. Danh sách sản phẩm & Tổng thanh toán */}
          <div className="space-y-3 rounded-xl border border-surface-border bg-surface-card p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-sub">
              Sản phẩm ({order.order_details.length})
            </h4>

            <div className="divide-y divide-surface-border">
              {order.order_details.map((item, idx) => (
                <div
                  key={`detail-item-${idx}`}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-surface-border bg-white p-1">
                      {item.product_image ? (
                        <Image
                          src={item.product_image}
                          alt={item.product_name}
                          fill
                          sizes="48px"
                          className="object-contain"
                        />
                      ) : (
                        <Package className="size-5 text-text-muted opacity-40" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="line-clamp-1 text-xs font-semibold text-text-main sm:text-sm">
                        {item.product_name}
                      </p>
                      <p className="mt-0.5 text-xs text-text-muted">
                        {formatMoney(item.price)} × {item.quantity}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 text-xs font-semibold text-text-main sm:text-sm">
                    {formatMoney(item.total_price)}
                  </span>
                </div>
              ))}
            </div>

            {/* Tổng kết thanh toán */}
            <div className="space-y-1.5 border-t border-surface-border pt-3 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-text-sub">
                <span>Tiền hàng</span>
                <span className="font-medium text-text-main">
                  {formatMoney(order.subtotal)}
                </span>
              </div>

              <div className="flex items-center justify-between text-text-sub">
                <span>Phí vận chuyển</span>
                <span className="font-medium text-text-main">
                  {formatMoney(order.shipping_fee)}
                </span>
              </div>

              <div className="flex items-baseline justify-between border-t border-surface-border pt-2.5">
                <div>
                  <span className="font-bold text-text-main">
                    Tổng thanh toán
                  </span>
                  <span className="mt-0.5 block text-[11px] font-normal text-text-muted">
                    {PAYMENT_METHOD_LABEL[order.payment_method] ??
                      order.payment_method}
                  </span>
                </div>
                <span className="text-base font-bold text-price sm:text-lg">
                  {formatMoney(order.total_amount)}
                </span>
              </div>
            </div>
          </div>

          {/* 5. Nhật ký trạng thái */}
          {order.order_logs && order.order_logs.length > 0 && (
            <div className="space-y-3 rounded-xl border border-surface-border bg-surface-card p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-text-sub">
                Nhật ký trạng thái ({order.order_logs.length})
              </h4>

              <div className="ml-2 space-y-3.5 border-l border-surface-border pl-5">
                {order.order_logs.map((log, index) => {
                  const isLatest = index === order.order_logs.length - 1;
                  return (
                    <div key={`log-${index}`} className="relative text-xs">
                      <span
                        className={`absolute -left-[24.5px] top-1 size-2.5 rounded-full ring-4 ring-surface-card ${
                          isLatest ? "bg-primary" : "bg-text-muted/40"
                        }`}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${getOrderStatusClass(
                            log.status,
                          )}`}
                        >
                          {getStatusLabel(log.status)}
                        </span>
                        <span className="text-[11px] text-text-muted">
                          {formatDate(log.timestamp)}
                        </span>
                      </div>
                      {log.note && (
                        <p className="mt-1 text-text-sub">{log.note}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. Đánh giá từ khách hàng */}
          <AdminOrderReviewsPanel
            orderId={order.order_id}
            orderStatus={order.status}
          />

          {/* 7. Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-surface-border pt-4">
            <div>
              {order.status !== ORDER_STATUS.DELIVERED &&
                order.status !== ORDER_STATUS.COMPLETED &&
                order.status !== ORDER_STATUS.CANCELLED && (
                  <button
                    type="button"
                    disabled={isActionLoading}
                    onClick={() => {
                      onOpenCancelModal(order.order_id);
                      onClose();
                    }}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-status-error/30 bg-status-error-bg/50 px-3.5 text-xs font-semibold text-status-error transition-colors hover:bg-status-error-bg disabled:opacity-50"
                  >
                    <XCircle className="size-4" aria-hidden="true" />
                    <span>Hủy đơn này</span>
                  </button>
                )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 cursor-pointer rounded-xl border border-surface-border bg-surface-bg px-4 text-xs font-semibold text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main sm:text-sm"
              >
                Đóng
              </button>

              {order.status === ORDER_STATUS.PENDING && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => handleQuickAction("confirm")}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-status-info px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:text-sm"
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>Xác nhận xử lý</span>
                </button>
              )}

              {order.status === ORDER_STATUS.PROCESSING && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => handleQuickAction("shipping")}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-contrast transition-colors hover:bg-primary-hover disabled:opacity-50 sm:text-sm"
                >
                  <Truck className="size-4" aria-hidden="true" />
                  <span>Bắt đầu giao</span>
                </button>
              )}

              {order.status === ORDER_STATUS.SHIPPING && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => handleQuickAction("delivered")}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-status-success px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:text-sm"
                >
                  <PackageCheck className="size-4" aria-hidden="true" />
                  <span>Đã giao thành công</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};