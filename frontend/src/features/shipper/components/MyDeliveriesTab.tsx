'use client';

import { ArrowRight, PackageOpen, RefreshCw, Search, X } from 'lucide-react';
import { useState } from 'react';
import { SHIPPER_PAGE_SIZE, useShipperStore } from '../stores';
import { ShipperOrder } from '../types';
import { ConfirmDeliveryModal } from './ConfirmDeliveryModal';
import { FailDeliveryModal } from './FailDeliveryModal';
import { MyDeliveryCard } from './MyDeliveryCard';
import { OrderItemsModal } from './OrderItemsModal';
import { OrderErrorBanner, OrderListSkeleton } from './OrderListStates';
import { ShipperPagination } from './ShipperPagination';

const STATUS_FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'SHIPPING', label: 'Đang giao' },
  { value: 'DELIVERED', label: 'Đã giao' },
  { value: 'RETURNED', label: 'Hoàn trả' },
];

export function MyDeliveriesTab() {
  const {
    orders,
    mySearch,
    page,
    total,
    statusFilter,
    loading,
    error,
    submittingId,
    setMySearch,
    setPage,
    setActiveTab,
    setStatusFilter,
    fetchOrders,
    confirmDelivery,
    reportDeliveryFailure,
  } = useShipperStore();

  const [deliveringOrder, setDeliveringOrder] = useState<ShipperOrder | null>(null);
  const [failingOrder, setFailingOrder] = useState<ShipperOrder | null>(null);
  const [inspectingOrder, setInspectingOrder] = useState<ShipperOrder | null>(null);

  const clearMySearch = () => {
    setMySearch('');
    setTimeout(() => {
      void useShipperStore.getState().fetchOrders();
    }, 0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-surface-border bg-surface-hover/70 p-1 scrollbar-none"
          aria-label="Lọc đơn hàng"
        >
          {STATUS_FILTERS.map((tab) => (
            <button
              type="button"
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              aria-pressed={statusFilter === tab.value}
              className={`h-9 shrink-0 rounded-lg px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand sm:text-sm ${
                statusFilter === tab.value
                  ? 'bg-white text-primary shadow-xs'
                  : 'text-text-sub hover:text-text-main'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchOrders();
          }}
          className="flex w-full gap-2 lg:max-w-sm"
        >
          <label className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            />
            <span className="sr-only">Tìm trong đơn của tôi</span>
            <input
              type="search"
              value={mySearch}
              onChange={(e) => setMySearch(e.target.value)}
              placeholder="Tìm mã đơn, SĐT, địa chỉ..."
              className="h-11 w-full rounded-xl border border-surface-border bg-white pl-9 pr-8 text-sm text-text-main outline-none transition placeholder:text-text-muted focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
            {mySearch && (
              <button
                type="button"
                onClick={clearMySearch}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-text-muted hover:text-text-main"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
            )}
          </label>
          <button
            type="button"
            onClick={() => void fetchOrders()}
            disabled={loading}
            aria-label="Làm mới đơn của tôi"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-surface-border bg-white text-text-sub transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            <RefreshCw aria-hidden="true" className={`size-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </div>

      <OrderErrorBanner error={error} loading={loading} onRetry={() => void fetchOrders()} />

      {!loading && total > 0 && (
        <p className="text-xs font-medium text-text-muted">
          {total} đơn trong danh sách
        </p>
      )}

      {loading ? (
        <OrderListSkeleton label="Đang tải đơn của bạn" />
      ) : orders.length === 0 && !error ? (
        <div className="rounded-2xl border border-surface-border bg-white px-5 py-12 text-center shadow-xs sm:py-16">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary-light text-primary">
            <PackageOpen aria-hidden="true" className="size-6" />
          </span>
          <h3 className="mt-4 text-base font-bold text-text-main">Chưa có đơn hàng trong mục này</h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-text-sub">
            Các đơn bạn nhận giao sẽ xuất hiện tại đây để gọi khách, xem chi tiết và cập nhật trạng thái.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('available')}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-primary-light px-4 text-sm font-semibold text-primary transition hover:bg-primary/15"
          >
            Xem đơn chờ giao
            <ArrowRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : !loading && orders.length > 0 ? (
        <div className="grid gap-3.5">
          {orders.map((order) => (
            <MyDeliveryCard
              key={order.id}
              order={order}
              isAnySubmitting={Boolean(submittingId)}
              onInspect={setInspectingOrder}
              onDeliver={setDeliveringOrder}
              onFail={setFailingOrder}
            />
          ))}
        </div>
      ) : null}

      <ShipperPagination
        page={page}
        pageSize={SHIPPER_PAGE_SIZE}
        total={total}
        loading={loading}
        ariaLabel="Phân trang đơn giao của tôi"
        onPageChange={setPage}
      />

      <OrderItemsModal
        order={inspectingOrder}
        onClose={() => setInspectingOrder(null)}
      />

      {deliveringOrder && (
        <ConfirmDeliveryModal
          key={`deliver-${deliveringOrder.id}`}
          order={deliveringOrder}
          submitting={submittingId === deliveringOrder.id}
          onClose={() => setDeliveringOrder(null)}
          onConfirm={confirmDelivery}
        />
      )}

      {failingOrder && (
        <FailDeliveryModal
          key={`fail-${failingOrder.id}`}
          order={failingOrder}
          submitting={submittingId === failingOrder.id}
          onClose={() => setFailingOrder(null)}
          onSubmit={reportDeliveryFailure}
        />
      )}
    </div>
  );
}
