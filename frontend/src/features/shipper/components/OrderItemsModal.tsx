'use client';

import Image from 'next/image';
import { AlertTriangle, FileText, MapPin, Package, Phone, X } from 'lucide-react';
import { formatPrice } from '@/lib/formatPrice';
import { ShipperOrder } from '../types';
import { formatShipperDateTime } from '../utils';
import { CodCollectionBadge } from './CodCollectionBadge';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrderItemsModalProps {
  order: ShipperOrder | null;
  onClose: () => void;
}

export function OrderItemsModal({ order, onClose }: OrderItemsModalProps) {
  if (!order) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const totalCount =
    order.total_items ?? items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const orderDateTime = formatShipperDateTime(order.created_at);
  const shippingDateTime = formatShipperDateTime(order.shipping_at);
  const deliveredDateTime = formatShipperDateTime(order.delivered_at);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-items-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-surface-border bg-surface-card shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-surface-border bg-white px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 id="order-items-modal-title" className="text-xs font-semibold text-text-muted">
              Chi tiết đơn hàng
            </h3>
            <p className="mt-1 break-words text-xl font-black tracking-tight text-text-main sm:text-2xl">
              #{order.order_code}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <OrderStatusBadge
                status={order.status}
                failedCount={order.failed_delivery_count ?? 0}
              />
              <span className="text-xs font-medium text-text-sub">
                {totalCount > 0 ? `${totalCount} sản phẩm` : `${items.length} mặt hàng`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết kiện hàng"
            className="shrink-0 rounded-xl border border-surface-border p-2 text-text-muted transition hover:bg-surface-hover hover:text-text-main"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <CodCollectionBadge order={order} />

          {(orderDateTime || shippingDateTime || deliveredDateTime) && (
            <dl className="divide-y divide-surface-border/70 rounded-xl bg-surface-bg/70 px-3 text-xs">
              {orderDateTime && (
                <div className="flex items-center gap-3 py-1.5">
                  <dt className="w-16 shrink-0 text-[11px] font-medium text-text-muted">Ngày tạo</dt>
                  <dd className="whitespace-nowrap text-xs font-medium text-text-main">
                    {orderDateTime}
                  </dd>
                </div>
              )}
              {shippingDateTime && (
                <div className="flex items-center gap-3 py-1.5">
                  <dt className="w-16 shrink-0 text-[11px] font-medium text-text-muted">Nhận đơn</dt>
                  <dd className="whitespace-nowrap text-xs font-medium text-text-main">
                    {shippingDateTime}
                  </dd>
                </div>
              )}
              {deliveredDateTime && (
                <div className="flex items-center gap-3 py-1.5">
                  <dt className="w-16 shrink-0 text-[11px] font-medium text-text-muted">Đã giao</dt>
                  <dd className="whitespace-nowrap text-xs font-medium text-text-main">
                    {deliveredDateTime}
                  </dd>
                </div>
              )}
            </dl>
          )}

          <div className="rounded-2xl border border-surface-border bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                  <MapPin aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-text-muted">Người nhận</p>
                  <p className="mt-0.5 font-semibold text-text-main">{order.recipient_name}</p>
                  <p className="mt-0.5 text-xs text-text-sub">{order.recipient_phone}</p>
                </div>
              </div>
              <a
                href={`tel:${order.recipient_phone}`}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-surface-border bg-white px-3 text-xs font-semibold text-text-main transition hover:border-primary/40 hover:text-primary"
              >
                <Phone aria-hidden="true" className="size-3.5 text-primary" />
                Gọi
              </a>
            </div>
            <div className="mt-3 border-t border-surface-border pt-3 pl-12">
              <p className="text-[11px] font-medium text-text-muted">Địa chỉ giao hàng</p>
              <p className="mt-0.5 text-sm leading-5 text-text-main">{order.shipping_address}</p>
            </div>
          </div>

          {order.customer_note && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
              <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-blue-600" />
              <div>
                <p className="font-semibold">Ghi chú của khách hàng</p>
                <p className="mt-0.5 leading-relaxed">{order.customer_note}</p>
              </div>
            </div>
          )}

          {order.delivery_note && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Ghi chú giao hàng gần nhất</p>
                <p className="mt-0.5 leading-relaxed">{order.delivery_note}</p>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-sm font-bold text-text-main">Sản phẩm trong đơn</h4>
              <span className="rounded-full bg-surface-bg px-2.5 py-1 text-xs font-semibold text-text-sub">
                {totalCount} sản phẩm
              </span>
            </div>
            {items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-surface-border bg-surface-bg p-5 text-center text-sm text-text-sub">
                Không có dữ liệu chi tiết sản phẩm cho đơn hàng này.
              </div>
            ) : (
              <ul className="divide-y divide-surface-border rounded-2xl border border-surface-border bg-white px-3">
                {items.map((item) => (
                  <li
                    key={`${order.id}-${item.product_id}`}
                    className="flex items-center gap-3 py-3"
                  >
                    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-bg">
                      {item.product_image ? (
                        <Image
                          src={item.product_image}
                          alt={item.product_name}
                          width={48}
                          height={48}
                          unoptimized
                          className="size-full object-cover"
                        />
                      ) : (
                        <Package aria-hidden="true" className="size-5 text-text-muted" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold text-text-main">
                        {item.product_name}
                      </p>
                      <p className="mt-0.5 text-xs text-text-sub">
                        Đơn giá: {formatPrice(item.price)}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-lg bg-primary-light px-2.5 py-1 text-xs font-bold text-primary">
                      × {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="border-t border-surface-border bg-white px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
