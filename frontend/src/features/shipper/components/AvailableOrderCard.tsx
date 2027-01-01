'use client';

import { AlertTriangle, MapPin, Package, Phone, Truck } from 'lucide-react';
import { ShipperOrder } from '../types';
import { CodCollectionBadge } from './CodCollectionBadge';
import { OrderStatusBadge } from './OrderStatusBadge';

interface AvailableOrderCardProps {
  order: ShipperOrder;
  isSubmitting: boolean;
  isAnySubmitting: boolean;
  onInspect: (order: ShipperOrder) => void;
  onPickup?: (orderId: string) => void;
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
    <article className="overflow-hidden rounded-xl border border-surface-border bg-white shadow-xs transition hover:border-primary/25 hover:shadow-brand-sm">
      <div className="grid gap-3 p-3.5 sm:p-4 lg:grid-cols-[1.15fr_1.2fr_1fr] lg:gap-4">
        <div className="space-y-2.5 lg:border-r lg:border-surface-border lg:pr-4">
          <header className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                Mã đơn hàng
              </p>
              {totalItems > 0 && (
                <span className="rounded-md bg-surface-bg px-2 py-0.5 text-[11px] font-semibold leading-none text-text-sub">
                  {totalItems} SP
                </span>
              )}
            </div>

            <h3 className="break-all text-lg font-black tracking-tight text-text-main sm:text-xl">
              #{order.order_code}
            </h3>

            <div className="flex flex-wrap items-center gap-1.5 [&_span]:text-[11px] [&_span]:leading-none">
              <span className="inline-flex origin-left scale-90 items-center">
                <OrderStatusBadge status={order.status} failedCount={failedCount} />
              </span>
            </div>
          </header>

          <div className="[&>div]:rounded-lg [&>div]:px-2.5 [&>div]:py-1.5 [&>div]:text-xs">
            <CodCollectionBadge order={order} compact />
          </div>

          {failedCount > 0 && order.delivery_note && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs leading-5 text-amber-900">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <p>
                <strong>Lưu ý giao lại:</strong> {order.delivery_note}
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 lg:content-start">
          <div className="flex min-w-0 items-start gap-2.5 rounded-lg bg-surface-bg/80 p-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-xs">
              <Phone aria-hidden="true" className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-muted">Người nhận</p>
              <p className="mt-0.5 truncate text-sm font-semibold text-text-main">
                {order.recipient_name}
              </p>
              <a
                href={`tel:${order.recipient_phone}`}
                className="mt-1 inline-block text-sm font-medium text-primary underline-offset-2 hover:underline"
              >
                {order.recipient_phone}
              </a>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-2.5 rounded-lg bg-surface-bg/80 p-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-xs">
              <MapPin aria-hidden="true" className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-text-muted">Địa chỉ giao hàng</p>
              <p className="mt-0.5 text-sm leading-5 text-text-main">{order.shipping_address}</p>
            </div>
          </div>
        </div>

        <div className="border-t border-surface-border pt-3 lg:border-t-0 lg:pt-0">
          {items.length > 0 ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-text-sub">
                  <Package aria-hidden="true" className="size-4 text-primary" />
                  Sản phẩm trong đơn
                </span>
                <button
                  type="button"
                  onClick={() => onInspect(order)}
                  className="shrink-0 text-xs font-semibold text-primary hover:underline"
                >
                  Chi tiết ({items.length})
                </button>
              </div>
              <ul className="mt-2.5 space-y-2 text-sm text-text-main">
                {previewItems.map((item) => (
                  <li
                    key={`${order.id}-preview-${item.product_id}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="truncate">{item.product_name}</span>
                    <span className="shrink-0 rounded-lg bg-primary-light px-2 py-1 text-xs font-bold text-primary">
                      × {item.quantity}
                    </span>
                  </li>
                ))}
                {remainingCount > 0 && (
                  <li className="text-xs font-medium text-text-muted">
                    Còn {remainingCount} sản phẩm khác
                  </li>
                )}
              </ul>
            </>
          ) : (
            <p className="text-xs text-text-muted">Không có thông tin sản phẩm.</p>
          )}
        </div>
      </div>

      <footer className="flex flex-col-reverse gap-2 border-t border-surface-border bg-surface-bg/60 p-4 sm:flex-row sm:justify-end sm:px-5">
        <button
          type="button"
          onClick={() => onInspect(order)}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-surface-border bg-white px-3 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:text-primary"
        >
          <Package aria-hidden="true" className="size-4" />
          Xem chi tiết
        </button>
        {onPickup && (
          <button
            type="button"
            disabled={isAnySubmitting}
            onClick={() => onPickup(order.id)}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-bold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Truck aria-hidden="true" className="size-4" />
            {isSubmitting ? 'Đang nhận đơn...' : 'Nhận đơn'}
          </button>
        )}
      </footer>
    </article>
  );
}