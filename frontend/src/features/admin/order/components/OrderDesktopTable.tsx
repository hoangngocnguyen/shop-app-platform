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

export interface OrderDesktopTableProps {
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

export const OrderDesktopTable: React.FC<OrderDesktopTableProps> = ({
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
    <div className="hidden overflow-x-auto lg:block">
      <table className="w-full min-w-[1060px] table-fixed divide-y divide-surface-border text-left text-sm">
        <colgroup>
          <col className="w-11" />
          <col className="w-48" />
          <col className="w-44" />
          <col className="w-60" />
          <col className="w-28" />
          <col className="w-32" />
          <col className="w-36" />
          <col className="w-36" />
          <col className="w-14" />
        </colgroup>

        <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
          <tr>
            <th scope="col" className="px-4 py-3.5">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={onSelectAll}
                disabled={isLoading || orders.length === 0}
                aria-label="Chọn tất cả đơn hàng trang này"
                className="size-4 cursor-pointer rounded accent-primary"
              />
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">
              Mã đơn
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">
              Khách hàng
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">
              Sản phẩm
            </th>
            <th scope="col" className="whitespace-nowrap px-3 py-3.5">
              Ngày đặt
            </th>
            <th
              scope="col"
              className="whitespace-nowrap px-4 py-3.5 text-right"
            >
              Tổng tiền
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">
              Thanh toán
            </th>
            <th scope="col" className="whitespace-nowrap px-4 py-3.5">
              Trạng thái
            </th>
            <th
              scope="col"
              className="whitespace-nowrap px-3 py-3.5 text-right"
            >
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-surface-border">
          {isLoading &&
            Array.from({ length: 5 }).map((_, index) => (
              <tr key={`skeleton-${index}`}>
                <td className="px-4 py-3.5">
                  <Skeleton className="size-4 rounded" />
                </td>
                <td className="px-4 py-3.5">
                  <Skeleton className="h-4 w-36 rounded" />
                </td>
                <td className="space-y-1.5 px-4 py-3.5">
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="h-3 w-24 rounded" />
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="size-10 shrink-0 rounded-xl" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-3.5 w-32 rounded" />
                      <Skeleton className="h-3 w-20 rounded" />
                    </div>
                  </div>
                </td>
                <td className="space-y-1 px-3 py-3.5">
                  <Skeleton className="h-3.5 w-20 rounded" />
                  <Skeleton className="h-3 w-12 rounded" />
                </td>
                <td className="px-4 py-3.5">
                  <Skeleton className="ml-auto h-4 w-20 rounded" />
                </td>
                <td className="px-4 py-3.5">
                  <Skeleton className="h-5 w-20 rounded-md" />
                </td>
                <td className="px-4 py-3.5">
                  <Skeleton className="h-5 w-24 rounded-md" />
                </td>
                <td className="px-3 py-3.5">
                  <Skeleton className="ml-auto size-8 rounded-lg" />
                </td>
              </tr>
            ))}

          {!isLoading &&
            orders.map((order, index) => {
              const isSelected = selectedOrderIds.includes(order.order_id);
              const firstItem = order.items[0];
              const extraItemsCount = firstItem
                ? order.total_items - firstItem.quantity
                : 0;
              const fullAddress = [
                order.shipping_address_line,
                order.shipping_ward_name,
                order.shipping_province_name,
              ]
                .filter(Boolean)
                .join(", ");
              const { date, time } = formatDateParts(
                order.created_at || order.order_date,
              );
              const productsTooltip = order.items
                .map((i) => `${i.product_name} (×${i.quantity})`)
                .join("\n");
              const openUpward =
                orders.length > 3 && index >= orders.length - 2;

              return (
                <tr
                  key={order.order_id}
                  className={`transition-colors ${
                    isSelected
                      ? "bg-primary-light/25"
                      : "hover:bg-surface-hover/60"
                  }`}
                >
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onToggleSelect(order.order_id)}
                      aria-label={`Chọn đơn ${order.order_id}`}
                      className="size-4 cursor-pointer rounded accent-primary"
                    />
                  </td>

                  {/* Mã đơn */}
                  <td className="overflow-hidden px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => onViewDetail(order.order_id)}
                      title={`#${order.order_id}`}
                      className="block w-full cursor-pointer truncate text-left font-mono text-xs font-bold text-primary hover:underline"
                    >
                      #{order.order_id}
                    </button>
                    <span className="mt-0.5 block text-[11px] text-text-muted">
                      {order.total_items} sản phẩm
                    </span>
                  </td>

                  {/* Khách hàng */}
                  <td className="overflow-hidden px-4 py-3.5">
                    <p
                      title={order.shipping_recipient_name}
                      className="truncate text-sm font-semibold text-text-main"
                    >
                      {order.shipping_recipient_name}
                    </p>
                    <p
                      title={fullAddress}
                      className="mt-0.5 truncate text-[11px] text-text-muted"
                    >
                      {[order.shipping_phone, order.shipping_province_name]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </td>

                  {/* Sản phẩm */}
                  <td className="overflow-hidden px-4 py-3.5">
                    {firstItem ? (
                      <div
                        title={productsTooltip}
                        className="flex items-center gap-2.5"
                      >
                        <div className="relative size-10 shrink-0 overflow-hidden rounded-xl border border-surface-border bg-white p-0.5">
                          {firstItem.product_image ? (
                            <Image
                              src={firstItem.product_image}
                              alt={firstItem.product_name}
                              fill
                              sizes="40px"
                              className="object-contain"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center text-text-muted">
                              <Package className="size-4 opacity-40" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-text-main sm:text-sm">
                            {firstItem.product_name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-text-muted">
                            {formatMoney(firstItem.price)} ×{" "}
                            {firstItem.quantity}
                            {extraItemsCount > 0 && (
                              <span className="ml-1 font-semibold text-primary">
                                (+{extraItemsCount})
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-text-muted">—</span>
                    )}
                  </td>

                  {/* Ngày đặt */}
                  <td className="whitespace-nowrap px-3 py-3.5">
                    <span className="block text-xs font-medium text-text-main">
                      {date}
                    </span>
                    {time && (
                      <span className="mt-0.5 block text-[11px] text-text-muted">
                        {time}
                      </span>
                    )}
                  </td>

                  {/* Tổng tiền */}
                  <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold text-price">
                    {formatMoney(order.total_amount ?? order.total)}
                  </td>

                  {/* Thanh toán */}
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span className="block text-[11px] font-medium text-text-sub">
                      {getPaymentMethodLabel(order.payment_method)}
                    </span>
                    <span
                      className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${getPaymentStatusClass(
                        order.payment_status,
                      )}`}
                    >
                      {getPaymentStatusLabel(order.payment_status)}
                    </span>
                  </td>

                  {/* Trạng thái */}
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span
                      className={`inline-flex rounded-md px-2.5 py-0.5 text-xs font-semibold ${getOrderStatusClass(
                        order.status,
                      )}`}
                    >
                      {getStatusLabel(order.status)}
                    </span>
                  </td>

                  {/* Thao tác */}
                  <td className="whitespace-nowrap px-3 py-3.5 text-right">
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
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
};