'use client';

import { MapPin, PackageSearch, Phone, RefreshCw, Search, Truck, WalletCards } from 'lucide-react';
import { SHIPPER_PAGE_SIZE, useShipperStore } from '../stores';
import { OrderStatusBadge } from './OrderStatusBadge';

export function AvailableOrdersTab() {
  const {
    orders,
    search,
    page,
    total,
    loading,
    error,
    submittingId,
    setPage,
    setSearch,
    fetchOrders,
    pickupOrder,
  } = useShipperStore();
  const totalPages = Math.ceil(total / SHIPPER_PAGE_SIZE);

  const handlePickup = async (id: string) => {
    try {
      await pickupOrder(id);
      alert('Nhận đơn thành công! Đơn đã chuyển sang mục Đơn của tôi.');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Không thể nhận đơn');
      void fetchOrders();
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchOrders();
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
          />
          <span className="sr-only">Tìm đơn hàng</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã đơn, tên khách hoặc địa chỉ..."
            className="h-12 w-full rounded-xl border border-surface-border bg-surface-bg pl-10 pr-4 text-sm text-text-main outline-none transition placeholder:text-text-muted focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Search aria-hidden="true" className="size-4" />
          Tìm đơn
        </button>
      </form>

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
        <div aria-label="Đang tải danh sách đơn chờ giao" className="grid gap-3">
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
            <PackageSearch aria-hidden="true" className="size-7" />
          </span>
          <h3 className="mt-4 font-semibold text-text-main">
            {search.trim() ? 'Chưa tìm thấy đơn phù hợp' : 'Chưa có đơn chờ giao'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-text-sub">
            {search.trim()
              ? 'Thử tìm bằng mã đơn, tên khách hàng hoặc một địa chỉ khác.'
              : 'Đơn đã được xác nhận hoặc chuyển sang trạng thái đang giao sẽ xuất hiện tại đây nếu chưa có shipper nhận. Đơn đã có shipper sẽ không còn trong danh sách này.'}
          </p>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Làm mới danh sách
          </button>
        </div>
      ) : !loading && orders.length > 0 ? (
        <div className="grid gap-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="group rounded-2xl border border-surface-border bg-white p-4 transition hover:border-primary/25 hover:shadow-brand-sm sm:p-5"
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
                  <div className="flex items-center gap-2 border-t border-surface-border pt-3 text-sm">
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
                    <span className="text-text-muted">·</span>
                    <span className="font-bold text-primary">
                      {Number(order.total_amount).toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submittingId === order.id}
                  onClick={() => handlePickup(order.id)}
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Truck aria-hidden="true" className="size-4" />
                  {submittingId === order.id ? 'Đang xử lý...' : 'Nhận giao đơn'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {total > SHIPPER_PAGE_SIZE && (
        <nav
          aria-label="Phân trang danh sách đơn chờ giao"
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
    </div>
  );
}
