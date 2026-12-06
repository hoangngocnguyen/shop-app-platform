'use client';

import Image from 'next/image';
import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileText,
  MapPin,
  Package,
  Phone,
  XCircle,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { ShipperOrder } from '../types';
import { formatShipperDateTime } from '../utils';
import { CodCollectionBadge } from './CodCollectionBadge';
import { OrderStatusBadge } from './OrderStatusBadge';

interface MyDeliveryCardProps {
  order: ShipperOrder;
  isAnySubmitting: boolean;
  onInspect: (order: ShipperOrder) => void;
  onDeliver: (order: ShipperOrder) => void;
  onFail: (order: ShipperOrder) => void;
}

export function MyDeliveryCard({
  order,
  isAnySubmitting,
  onInspect,
  onDeliver,
  onFail,
}: MyDeliveryCardProps) {
  const items = Array.isArray(order.items) ? order.items : [];
  const totalItems =
    order.total_items ?? items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const failedCount = order.failed_delivery_count ?? 0;
  const itemCountLabel = totalItems > 0 ? `${totalItems} sản phẩm` : `${items.length} món`;
  const shippingDateTime = formatShipperDateTime(order.shipping_at);
  const deliveredDateTime = formatShipperDateTime(order.delivered_at);
  const [isProofOpen, setIsProofOpen] = useState(false);

  return (
    <>
      <article className="space-y-4 overflow-hidden rounded-2xl border border-surface-border bg-white p-4 shadow-xs transition hover:border-primary/25 hover:shadow-brand-sm sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
              Mã đơn hàng
            </p>
            <h3 className="mt-1 break-words text-xl font-black tracking-tight text-text-main sm:text-2xl">
              #{order.order_code}
            </h3>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <OrderStatusBadge status={order.status} failedCount={failedCount} />
            {shippingDateTime && (
              <span className="text-xs text-text-muted">Nhận giao: {shippingDateTime}</span>
            )}
          </div>
        </header>

        <CodCollectionBadge order={order} />

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="flex min-w-0 items-start gap-3 rounded-xl bg-surface-bg/80 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-xs">
              <Phone aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-muted">Người nhận</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-text-main">
                {order.recipient_name}
              </p>
              <p className="mt-1 text-sm text-text-sub">
                {order.recipient_phone}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-3 rounded-xl bg-surface-bg/80 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-xs">
              <MapPin aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-muted">Địa chỉ giao hàng</p>
              <p className="mt-0.5 text-sm leading-5 text-text-main">{order.shipping_address}</p>
            </div>
          </div>
        </div>

        {order.customer_note && (
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200/70 bg-blue-50/70 px-3.5 py-3 text-xs leading-5 text-blue-900">
            <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-blue-600" />
            <p>
              <strong>Khách nhắn:</strong> {order.customer_note}
            </p>
          </div>
        )}

        {order.delivery_note && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3.5 py-3 text-xs leading-5 text-amber-900">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <p>
              <strong>Ghi chú giao hàng:</strong> {order.delivery_note}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 border-t border-surface-border pt-3.5">
          <a
            href={`tel:${order.recipient_phone}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-surface-border bg-white px-2 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light/50 hover:text-primary sm:text-sm"
          >
            <Phone aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span>Gọi khách</span>
          </a>
          <button
            type="button"
            onClick={() => onInspect(order)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-surface-border bg-white px-2 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light/50 hover:text-primary sm:text-sm"
          >
            <Package aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="truncate">Kiện ({itemCountLabel})</span>
          </button>
        </div>

        {order.delivery_proof_url && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-3">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
              {deliveredDateTime
                ? `Đã giao lúc ${deliveredDateTime}`
                : 'Đã có ảnh minh chứng giao hàng'}
            </span>
            <button
              type="button"
              onClick={() => setIsProofOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Xem ảnh POD
              <Eye aria-hidden="true" className="size-3.5" />
            </button>
          </div>
        )}

        {order.status === 'SHIPPING' && (
          <div className="grid grid-cols-1 gap-2 border-t border-surface-border pt-3.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={isAnySubmitting}
              onClick={() => onFail(order)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <XCircle aria-hidden="true" className="size-4" />
              Báo giao thất bại
            </button>
            <button
              type="button"
              disabled={isAnySubmitting}
              onClick={() => onDeliver(order)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 aria-hidden="true" className="size-4" />
              Giao thành công
            </button>
          </div>
        )}
      </article>
      {order.delivery_proof_url && (
        <Modal
          isOpen={isProofOpen}
          onClose={() => setIsProofOpen(false)}
          title={`Ảnh minh chứng giao hàng · #${order.order_code}`}
          maxWidth="3xl"
        >
          <div className="relative flex h-[min(65vh,640px)] w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-950">
            <Image
              src={order.delivery_proof_url}
              alt={`Ảnh minh chứng giao hàng của đơn #${order.order_code}`}
              fill
              unoptimized
              sizes="(max-width: 768px) 100vw, 1024px"
              className="object-contain"
            />
          </div>
        </Modal>
      )}
    </>
  );
}
