"use client";

import { CalendarDays, CheckCircle2, MapPinned, Phone, Truck } from "lucide-react";
import {
  formatDateTime,
  formatMoney,
  getOrderStatusClass,
  getPaymentStatusClass,
  getPaymentStatusLabel,
  getStatusLabel,
} from "@/features/orders/utils/orderStatus";
import type { ShipperOrder } from "../types";

interface ShipperOrderCardProps {
  order: ShipperOrder;
  tab: "available" | "mine";
  isBusy: boolean;
  onPickup: (order: ShipperOrder) => void;
  onDeliver: (order: ShipperOrder) => void;
}

export function ShipperOrderCard({
  order,
  tab,
  isBusy,
  onPickup,
  onDeliver,
}: ShipperOrderCardProps) {
  const isCod = order.payment_method === "COD";
  const methodLabel = isCod
    ? "Thu hộ COD"
    : order.payment_method === "VNPAY"
      ? "Thanh toán VNPay"
      : "Chuyển khoản";
  const paymentNote = isCod
    ? order.amount_to_collect > 0
      ? formatMoney(order.amount_to_collect)
      : order.payment_status === "PAID"
        ? "Đã thu tiền"
        : "Chưa thu tiền"
    : "Khách thanh toán trước khi giao";

  return (
    <article className="relative space-y-4 overflow-hidden rounded-2xl border border-surface-border bg-surface-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg sm:p-5">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-teal-400 to-cyan-400" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">Mã đơn hàng</p>
          <h2 className="mt-1 font-mono text-base font-black text-text-main">#{order.order_id}</h2>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${getOrderStatusClass(order.status)}`}>
          {getStatusLabel(order.status)}
        </span>
      </div>

      <div className="grid gap-3 text-sm sm:grid-cols-2">
        <p className="font-semibold text-text-main">{order.shipping_recipient_name}</p>
        <a
          className="inline-flex w-fit items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-800"
          href={`tel:${order.shipping_phone}`}
          aria-label={`Gọi ${order.shipping_recipient_name}`}
        >
          <Phone className="size-4" aria-hidden />
          {order.shipping_phone}
        </a>
        <p className="flex items-start gap-2 rounded-xl bg-surface-bg p-3 text-text-sub sm:col-span-2">
          <MapPinned className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {order.shipping_address}
        </p>
        <p className="flex items-center gap-2 text-text-sub">
          <CalendarDays className="size-4 text-text-muted" aria-hidden />
          {formatDateTime(order.created_at)}
        </p>
        <div className="rounded-xl bg-gradient-to-r from-primary-light to-cyan-50 px-4 py-2.5 sm:text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">Tổng đơn</p>
          <p className="text-base font-black text-primary">{formatMoney(order.total_amount)}</p>
        </div>
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${
        isCod && order.amount_to_collect > 0
          ? "border-amber-200 bg-amber-50"
          : "border-surface-border bg-surface-bg"
      }`}>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{methodLabel}</p>
          <p className={`mt-0.5 text-sm font-black ${
            isCod && order.amount_to_collect > 0 ? "text-amber-700" : "text-text-main"
          }`}>
            {paymentNote}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${getPaymentStatusClass(order.payment_status)}`}>
          {getPaymentStatusLabel(order.payment_status)}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-3">
        <div className="text-xs text-text-muted">
          {order.shipping_at && (
            <p>
              <span className="font-semibold text-text-sub">Nhận giao:</span> {formatDateTime(order.shipping_at)}
            </p>
          )}
          {order.delivered_at && (
            <p>
              <span className="font-semibold text-text-sub">Đã giao:</span> {formatDateTime(order.delivered_at)}
            </p>
          )}
        </div>
        {tab === "available" ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onPickup(order)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-primary to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-primary/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Truck className="size-4" aria-hidden />
            {isBusy ? "Đang nhận..." : "Nhận đơn"}
          </button>
        ) : order.status === "SHIPPING" ? (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onDeliver(order)}
            className="rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-500/20 transition hover:-translate-y-0.5 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
          >
            <CheckCircle2 className="mr-1 inline size-4" aria-hidden />
            {isBusy ? "Đang cập nhật..." : "Xác nhận đã giao"}
          </button>
        ) : null}
      </div>
    </article>
  );
}
