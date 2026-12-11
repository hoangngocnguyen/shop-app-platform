"use client";

import React from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import { formatDateParts } from "@/common/utils";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  formatMoney,
  getOrderStatusClass,
  getPaymentStatusClass,
  getPaymentStatusLabel,
  getStatusLabel,
} from "@/features/orders/utils/orderStatus";
import type { AdminOrderSummary } from "../types";
import { getPaymentMethodLabel } from "../utils/orderFormat";
import { OrderRowActions } from "./OrderRowActions";

export interface OrderMobileListProps {
  orders: AdminOrderSummary[];
  isLoading: boolean;
  isActionLoading: boolean;
  selectedOrderIds: string[];
  isAllSelected: boolean;
  onSelectAll: () => void;
  onToggleSelect: (orderId: string) => void;
  onViewDetail: (orderId: string) => void;
  onConfirm: (orderId: string) => void;
  onStartShipping: (orderId: string) => void;
  onCompleteDelivery: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
}

export const OrderMobileList: React.FC<OrderMobileListProps> = ({
  orders,
  isLoading,
  isActionLoading,
  selectedOrderIds,
  isAllSelected,
  onSelectAll,
  onToggleSelect,
  onViewDetail,
  onConfirm,
  onStartShipping,
  onCompleteDelivery,
  onCancelOrder,
}) => {
  return (
    <div className="lg:hidden">
      {orders.length > 0 && (
        <div className="flex items-center justify-between border-b border-surface-border bg-surface-bg px-4 py-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-text-sub">
            <input
              type="checkbox"
              checked={isAllSelected}
              onChange={onSelectAll}
              disabled={isLoading}
              className="size-4 cursor-pointer rounded accent-primary"
            />
            <span>Chọn tất cả trang này ({orders.length})</span>
          </label>
        </div>
      )}

      <div className="divide-y divide-surface-border sm:grid sm:grid-cols-2 sm:gap-3 sm:divide-y-0 sm:bg-surface-bg/40 sm:p-3">
        {isLoading &&
          Array.from({ length: 4 }).map((_, index) => (
            <div
              key={`mob-skeleton-${index}`}
              className="space-y-3 bg-surface-card p-4 sm:rounded-xl sm:border sm:border-surface-border"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-36 rounded" />
                <Skeleton className="size-7 rounded-lg" />
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="size-12 shrink-0 rounded-xl" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-3/4 rounded" />
                  <Skeleton className="h-3 w-1/2 rounded" />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-surface-border/60 pt-2.5">
                <Skeleton className="h-5 w-28 rounded-md" />
                <Skeleton className="h-5 w-24 rounded" />
              </div>
            </div>
          ))}

        {!isLoading &&
          orders.map((order, index) => {
            const isSelected = selectedOrderIds.includes(order.order_id);
            const firstItem = order.items[0];
            const extraItemsCount = firstItem
              ? order.total_items - firstItem.quantity
              : 0;
            const { date, time } = formatDateParts(
              order.created_at || order.order_date,
            );
            const openUpward =
              orders.length > 3 && index >= orders.length - 2;

            return (
              <div
                key={`mob-${order.order_id}`}
                className={`flex flex-col justify-between gap-3 bg-surface-card p-3.5 transition-colors sm:rounded-xl sm:border sm:border-surface-border ${isSelected ? "bg-primary-light/20 sm:border-primary/40" : ""
                  }`}
              >
                {/* Hàng 1: Checkbox + Mã đơn + Nút 3 chấm */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(order.order_id)}
                      aria-label={`Chọn đơn ${order.order_id}`}
                      className="size-4 shrink-0 cursor-pointer rounded accent-primary"
                    />
                    <button
                      type="button"
                      onClick={() => onViewDetail(order.order_id)}
                      className="truncate font-mono text-xs font-bold text-primary hover:underline"
                    >
                      #{order.order_id}
                    </button>
                  </div>

                  <OrderRowActions
                    order={order}
                    openUpward={openUpward}
                    isActionLoading={isActionLoading}
                    onViewDetail={onViewDetail}
                    onConfirm={onConfirm}
                    onStartShipping={onStartShipping}
                    onCompleteDelivery={onCompleteDelivery}
                    onCancelOrder={onCancelOrder}
                  />
                </div>

                {/* Hàng 2: Ảnh + Thông tin sản phẩm & Khách hàng */}
                <div className="flex items-center gap-3">
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-white p-1">
                    {firstItem?.product_image ? (
                      <Image
                        src={firstItem.product_image}
                        alt={firstItem.product_name}
                        fill
                        sizes="48px"
                        className="object-contain"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-text-muted">
                        <Package className="size-5 opacity-40" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-main">
                      {firstItem?.product_name ?? "Không có sản phẩm"}
                      {extraItemsCount > 0 && (
                        <span className="ml-1 text-xs font-semibold text-primary">
                          (+{extraItemsCount})
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-text-sub">
                      {order.shipping_recipient_name} · {order.shipping_phone}
                    </p>
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      {date} {time && `· ${time}`} · {order.total_items} SP
                    </p>
                  </div>
                </div>

                {/* Hàng 3: Cụm trạng thái có nhãn rõ ràng | Giá + PT thanh toán bên phải */}
                <div className="flex items-end justify-between gap-2 border-t border-surface-border/60 pt-2.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <div className="space-y-0.5">
                      <span className="block text-[10px] font-medium text-text-muted">
                        Đơn hàng
                      </span>
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${getOrderStatusClass(
                          order.status,
                        )}`}
                      >
                        {getStatusLabel(order.status)}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <span className="block text-[10px] font-medium text-text-muted">
                        Thanh toán
                      </span>
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${getPaymentStatusClass(
                          order.payment_status,
                        )}`}
                      >
                        {getPaymentStatusLabel(order.payment_status)}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="block text-[10px] font-medium text-text-muted">
                      {getPaymentMethodLabel(order.payment_method)}
                    </span>
                    <span className="text-sm font-bold text-price">
                      {formatMoney(order.total_amount ?? order.total)}
                    </span>
                  </div>
                </div>

              </div>
            );
          })}
      </div>
    </div>
  );
};