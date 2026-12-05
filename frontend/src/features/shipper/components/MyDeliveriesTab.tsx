'use client';

import { ArrowRight, CheckCircle2, MapPin, PackageOpen, Phone, WalletCards } from 'lucide-react';
import { useState } from 'react';
import { SHIPPER_PAGE_SIZE, useShipperStore } from '../stores';
import { ShipperOrder } from '../types';
import { ConfirmDeliveryModal } from './ConfirmDeliveryModal';
import { OrderStatusBadge } from './OrderStatusBadge';

export function MyDeliveriesTab() {
  const {
    orders,
    page,
    total,
    statusFilter,
    loading,
    error,
    submittingId,
    setPage,
    setActiveTab,
    setStatusFilter,
    fetchOrders,
    confirmDelivery,
  } = useShipperStore();
  const [selectedOrder, setSelectedOrder] = useState<ShipperOrder | null>(null);
  const totalPages = Math.ceil(total / SHIPPER_PAGE_SIZE);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" aria-label="Lọc đơn hàng">
        {[
          { value: '', label: 'Tất cả' },
          { value: 'SHIPPING', label: 'Đang giao' },
          { value: 'DELIVERED', label: 'Đã giao' },
        ].map((tab) => (
          <button
            type="button"
            key={tab.value}
            onClick={() => setStatusFilter(tab.value)}
            aria-pressed={statusFilter === tab.value}
            className={`rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand ${
              statusFilter === tab.value
                ? 'border-primary bg-primary text-primary-contrast shadow-brand-sm'
                : 'border-surface-border bg-white text-text-sub hover:border-primary/30 hover:bg-primary-light hover:text-primary'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-error/20 bg-status-error-bg px-4 py-3 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void fetchOrders()}
            disabled={loading}
            className="font-semibold underline underline-offset-2 disabled:opacity-50"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div aria-label="Đang tải đơn của bạn" className="grid gap-3">
          {[0, 1].map((item) => (
            <div key={item} className="animate-pulse rounded-2xl border border-surface-border p-5">
              <div className="h-4 w-36 rounded bg-surface-active" />
              <div className="mt-4 h-3 w-2/3 rounded bg-surface-hover" />
              <div className="mt-3 h-3 w-1/2 rounded bg-surface-hover" />
            </div>
          ))}
        </div>
      ) : orders.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface-bg px-5 py-12 text-center sm:py-16">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary-light text-primary">
            <PackageOpen aria-hidden="true" className="size-7" />
          </span>
          <h3 className="mt-4 font-semibold text-text-main">Chưa có đơn hàng trong mục này</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-text-sub">
            Các đơn bạn nhận sẽ được cập nhật tại đây để tiện theo dõi hành trình.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className="mt-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand"
          >
            Xem đơn chờ giao
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : !loading && orders.length > 0 ? (
        <div className="grid gap-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-surface-border bg-white p-4 transition hover:border-primary/25 hover:shadow-brand-sm sm:p-5"
            >
              <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-text-muted">Mã đơn</span>
                    <span className="font-bold text-text-main">#{order.order_code}</span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <div className="grid gap-3 text-sm sm:grid-cols-2">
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
                      <p className="leading-5 text-text-sub">{order.shipping_address}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 border-t border-surface-border pt-3 text-sm">
                    <WalletCards aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    <span className="text-text-sub">{order.payment_method}</span>
                    <span className="text-text-muted">·</span>
                    <span className="text-text-sub">
                      {order.payment_status === 'PAID'
                        ? 'Đã thanh toán'
                        : order.payment_method === 'COD'
                          ? 'Cần thu COD'
                          : 'Chưa thanh toán'}
                    </span>
                    <span className="font-bold text-primary">
                      {Number(order.total_amount).toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                  {order.delivery_proof_url && (
                    <a
                      href={order.delivery_proof_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-2 hover:underline"
                    >
                      <CheckCircle2 aria-hidden="true" className="size-4" />
                      Xem ảnh minh chứng đã giao
                    </a>
                  )}
                </div>
                {order.status === 'SHIPPING' && (
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand"
                  >
                    <CheckCircle2 aria-hidden="true" className="size-4" />
                    Xác nhận đã giao
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {total > SHIPPER_PAGE_SIZE && (
        <nav
          aria-label="Phân trang đơn giao của tôi"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-4"
        >
          <p className="text-sm text-text-sub">
            Trang {page} / {totalPages} · {total} đơn
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              disabled={loading || page <= 1}
              className="rounded-lg border border-surface-border px-3 py-2 text-sm font-semibold text-text-sub disabled:cursor-not-allowed disabled:opacity-50"
            >
              Trang trước
            </button>
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={loading || page >= totalPages}
              className="rounded-lg border border-surface-border px-3 py-2 text-sm font-semibold text-text-sub disabled:cursor-not-allowed disabled:opacity-50"
            >
              Trang sau
            </button>
          </div>
        </nav>
      )}

      {selectedOrder && (
        <ConfirmDeliveryModal
          key={selectedOrder.id}
          order={selectedOrder}
          submitting={Boolean(submittingId)}
          onClose={() => setSelectedOrder(null)}
          onConfirm={confirmDelivery}
        />
      )}
    </div>
  );
}
