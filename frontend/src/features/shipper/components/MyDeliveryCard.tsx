'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  MapPin,
  Navigation,
  Package,
  Phone,
  XCircle,
} from 'lucide-react';
import { ShipperOrder } from '../types';
import { buildGoogleMapsUrl } from '../utils';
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
  const itemCountLabel = totalItems > 0 ? `${totalItems} SP` : `${items.length} món`;

  return (
    <article className="rounded-2xl border border-surface-border bg-white p-4 shadow-xs transition hover:border-primary/30 hover:shadow-brand-sm sm:p-5">
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-text-main">#{order.order_code}</span>
            <OrderStatusBadge status={order.status} failedCount={failedCount} />
          </div>
          {order.shipping_at && (
            <span className="text-xs text-text-muted">
              Nhận lúc{' '}
              {new Date(order.shipping_at).toLocaleString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: '2-digit',
              })}
            </span>
          )}
        </div>

        <CodCollectionBadge order={order} />

        <div className="grid gap-2.5 text-sm sm:grid-cols-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="font-semibold text-text-main">{order.recipient_name}</p>
              <p className="mt-0.5 text-text-sub">{order.recipient_phone}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-2.5">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <p className="leading-5 text-text-sub">{order.shipping_address}</p>
          </div>
        </div>

        {order.customer_note && (
          <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
            <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-blue-600" />
            <span>
              <strong>Khách nhắn:</strong> {order.customer_note}
            </span>
          </div>
        )}

        {order.delivery_note && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <span>
              <strong>Ghi chú giao hàng:</strong> {order.delivery_note}
            </span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-0.5">
          <a
            href={`tel:${order.recipient_phone}`}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-bg px-2 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light hover:text-primary sm:text-sm"
          >
            <Phone aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span>Gọi khách</span>
          </a>
          <a
            href={buildGoogleMapsUrl(order.shipping_address)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-bg px-2 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light hover:text-primary sm:text-sm"
          >
            <Navigation aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span>Bản đồ</span>
          </a>
          <button
            type="button"
            onClick={() => onInspect(order)}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-bg px-2 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light hover:text-primary sm:text-sm"
          >
            <Package aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="truncate">Kiện ({itemCountLabel})</span>
          </button>
        </div>

        {order.delivery_proof_url && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-emerald-800">
              {order.delivered_at
                ? `Đã giao lúc ${new Date(order.delivered_at).toLocaleString('vi-VN')}`
                : 'Đã có ảnh minh chứng giao hàng'}
            </span>
            <a
              href={order.delivery_proof_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-emerald-700 underline-offset-2 hover:underline"
            >
              Xem ảnh POD
              <ExternalLink aria-hidden="true" className="size-3.5" />
            </a>
          </div>
        )}

        {order.status === 'SHIPPING' && (
          <div className="grid grid-cols-1 gap-2 border-t border-surface-border pt-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={isAnySubmitting}
              onClick={() => onFail(order)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <XCircle aria-hidden="true" className="size-4" />
              Báo giao thất bại
            </button>
            <button
              type="button"
              disabled={isAnySubmitting}
              onClick={() => onDeliver(order)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 aria-hidden="true" className="size-4" />
              Giao thành công
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
