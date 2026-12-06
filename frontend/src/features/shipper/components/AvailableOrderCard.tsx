'use client';

import { AlertTriangle, MapPin, Navigation, Package, Phone, Truck } from 'lucide-react';
import { ShipperOrder } from '../types';
import { buildGoogleMapsUrl } from '../utils';
import { CodCollectionBadge } from './CodCollectionBadge';
import { OrderStatusBadge } from './OrderStatusBadge';

interface AvailableOrderCardProps {
  order: ShipperOrder;
  isSubmitting: boolean;
  isAnySubmitting: boolean;
  onInspect: (order: ShipperOrder) => void;
  onPickup: (orderId: string) => void;
}

export function AvailableOrderCard({
  order,
  isSubmitting,
  isAnySubmitting,
  onInspect,
  onPickup,
}: AvailableOrderCardProps) {
  const items = Array.isArray(order.items) ? order.items : [];
  const totalItems =
    order.total_items ?? items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const failedCount = order.failed_delivery_count ?? 0;
  const previewItems = items.slice(0, 2);
  const remainingCount = Math.max(0, items.length - previewItems.length);

  return (
    <article className="rounded-2xl border border-surface-border bg-white p-4 shadow-xs transition hover:border-primary/30 hover:shadow-brand-sm sm:p-5">
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-text-main">#{order.order_code}</span>
            <OrderStatusBadge status={order.status} failedCount={failedCount} />
          </div>
          {totalItems > 0 && (
            <span className="rounded-lg bg-surface-bg px-2.5 py-1 text-xs font-semibold text-text-sub">
              {totalItems} sản phẩm
            </span>
          )}
        </div>

        <CodCollectionBadge order={order} compact />

        {failedCount > 0 && order.delivery_note && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <span>
              <strong>Lưu ý giao lại:</strong> {order.delivery_note}
            </span>
          </div>
        )}

        <div className="grid gap-2.5 text-sm sm:grid-cols-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="font-semibold text-text-main">{order.recipient_name}</p>
              <a
                href={`tel:${order.recipient_phone}`}
                className="mt-0.5 inline-block text-text-sub underline-offset-2 hover:text-primary hover:underline"
              >
                {order.recipient_phone}
              </a>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-2.5">
            <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="leading-5 text-text-sub">{order.shipping_address}</p>
              <a
                href={buildGoogleMapsUrl(order.shipping_address)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Navigation aria-hidden="true" className="size-3" />
                Xem vị trí trên Google Maps
              </a>
            </div>
          </div>
        </div>

        {items.length > 0 && (
          <div className="rounded-xl border border-surface-border/70 bg-surface-bg/70 p-3">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-text-sub">
              <span className="inline-flex items-center gap-1.5">
                <Package aria-hidden="true" className="size-3.5 text-primary" />
                Kiểm đếm kiện hàng
              </span>
              <button
                type="button"
                onClick={() => onInspect(order)}
                className="font-semibold text-primary hover:underline"
              >
                Xem tất cả ({items.length})
              </button>
            </div>
            <ul className="mt-2 space-y-1 text-xs text-text-main">
              {previewItems.map((item) => (
                <li
                  key={`${order.id}-preview-${item.product_id}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate">{item.product_name}</span>
                  <span className="shrink-0 font-bold text-primary">× {item.quantity}</span>
                </li>
              ))}
              {remainingCount > 0 && (
                <li className="text-[11px] font-medium text-text-muted">
                  + {remainingCount} mặt hàng khác...
                </li>
              )}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={() => onInspect(order)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-surface-border bg-white px-4 text-sm font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light/50 hover:text-primary"
          >
            <Package aria-hidden="true" className="size-4" />
            Chi tiết kiện hàng
          </button>
          <button
            type="button"
            disabled={isAnySubmitting}
            onClick={() => onPickup(order.id)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-50 sm:h-11"
          >
            <Truck aria-hidden="true" className="size-4" />
            {isSubmitting ? 'Đang nhận đơn...' : 'Nhận đơn'}
          </button>
        </div>
      </div>
    </article>
  );
}
