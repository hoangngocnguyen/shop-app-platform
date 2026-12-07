'use client';

import { PackageSearch, RefreshCw, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SHIPPER_PAGE_SIZE, useShipperStore } from '../stores';
import { ShipperOrder } from '../types';
import { extractRouteKeyword } from '../utils';
import { AvailableOrderCard } from './AvailableOrderCard';
import { OrderItemsModal } from './OrderItemsModal';
import { OrderErrorBanner, OrderListSkeleton } from './OrderListStates';
import { ShipperPagination } from './ShipperPagination';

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
  const [inspectingOrder, setInspectingOrder] = useState<ShipperOrder | null>(null);

  const routeTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of orders) {
      const tag = extractRouteKeyword(order.shipping_address);
      if (tag) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).slice(0, 6);
  }, [orders]);

  const handlePickup = async (id: string) => {
    try {
      await pickupOrder(id);
    } catch {
      // Lỗi đã được hiển thị qua toast và cập nhật danh sách trong store
    }
  };

  const applyRouteFilter = (keyword: string) => {
    setSearch(keyword);
    setTimeout(() => {
      void useShipperStore.getState().fetchOrders();
    }, 0);
  };

  return (
    <div className="space-y-4">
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
          <span className="sr-only">Tìm đơn hàng theo tuyến</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã đơn, SĐT, tên khách, phường/quận/địa chỉ..."
            className="h-11 w-full rounded-xl border border-surface-border bg-white pl-10 pr-10 text-sm text-text-main outline-none transition placeholder:text-text-muted focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
          {search && (
            <button
              type="button"
              onClick={() => applyRouteFilter('')}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-main"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </label>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
          >
            <Search aria-hidden="true" className="size-4" />
            Tìm đơn
          </button>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            disabled={loading}
            aria-label="Làm mới danh sách"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-surface-border bg-white text-text-sub transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </form>

      {routeTags.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="shrink-0 text-xs font-semibold text-text-muted">Khu vực:</span>
          {search && (
            <button
              type="button"
              onClick={() => applyRouteFilter('')}
              className="shrink-0 rounded-full border border-surface-border bg-white px-3 py-1.5 text-xs font-semibold text-text-sub transition hover:border-primary/40 hover:text-primary"
            >
              Tất cả khu vực
            </button>
          )}
          {routeTags.map(([tag, count]) => {
            const active = search.trim().toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                onClick={() => applyRouteFilter(active ? '' : tag)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-primary/20 bg-primary-light text-primary'
                    : 'border-surface-border bg-white text-text-sub hover:border-primary/40 hover:bg-primary-light hover:text-primary'
                }`}
              >
                {tag} ({count})
              </button>
            );
          })}
        </div>
      )}

      <OrderErrorBanner error={error} loading={loading} onRetry={() => void fetchOrders()} />

      {!loading && total > 0 && (
        <p className="text-xs font-medium text-text-muted">
          {total} đơn chờ giao
        </p>
      )}

      {loading ? (
        <OrderListSkeleton label="Đang tải danh sách đơn chờ giao" />
      ) : orders.length === 0 && !error ? (
        <div className="rounded-2xl border border-surface-border bg-white px-5 py-12 text-center shadow-xs sm:py-16">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary-light text-primary">
            <PackageSearch aria-hidden="true" className="size-6" />
          </span>
          <h3 className="mt-4 text-base font-bold text-text-main">
            {search.trim() ? 'Chưa tìm thấy đơn phù hợp' : 'Chưa có đơn chờ giao'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-text-sub">
            {search.trim()
              ? 'Thử tìm bằng mã đơn, số điện thoại hoặc tên phường/quận khác.'
              : 'Đơn đang chờ lấy hàng (PROCESSING) chưa có shipper nhận sẽ hiển thị tại đây.'}
          </p>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary-light px-4 text-sm font-semibold text-primary transition hover:bg-primary/15"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Làm mới danh sách
          </button>
        </div>
      ) : !loading && orders.length > 0 ? (
        <div className="grid gap-3.5">
          {orders.map((order) => (
            <AvailableOrderCard
              key={order.id}
              order={order}
              isSubmitting={submittingId === order.id}
              isAnySubmitting={Boolean(submittingId)}
              onInspect={setInspectingOrder}
              onPickup={(orderId) => void handlePickup(orderId)}
            />
          ))}
        </div>
      ) : null}

      <ShipperPagination
        page={page}
        pageSize={SHIPPER_PAGE_SIZE}
        total={total}
        loading={loading}
        ariaLabel="Phân trang danh sách đơn chờ giao"
        onPageChange={setPage}
      />

      <OrderItemsModal
        order={inspectingOrder}
        onClose={() => setInspectingOrder(null)}
      />
    </div>
  );
}
