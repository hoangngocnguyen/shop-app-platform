'use client';

import { useEffect } from 'react';
import { ClipboardList, PackageSearch, RefreshCw } from 'lucide-react';
import {
  AvailableOrdersTab,
  MyDeliveriesTab,
  ShipperStatsCards,
  useShipperStore,
} from '@/features/shipper';

export default function ShipperOrdersPage() {
  const { activeTab, stats, loading, statsLoading, setActiveTab, refreshAll } =
    useShipperStore();
  const isRefreshing = loading || statsLoading;

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
            <span className="size-2 rounded-full bg-emerald-500" />
            Vận hành hôm nay
          </p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-text-main sm:text-3xl">
            Đơn hàng giao nhận
          </h2>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-text-sub">
            Theo dõi đơn, liên hệ khách hàng và cập nhật tiến độ giao hàng.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={isRefreshing}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border border-surface-border bg-white px-3.5 text-sm font-semibold text-text-sub shadow-xs transition hover:border-primary/30 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </header>

      <ShipperStatsCards />

      <section aria-labelledby="orders-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="orders-heading" className="text-lg font-bold tracking-tight text-text-main">
              Quản lý đơn hàng
            </h2>
            <p className="mt-1 text-sm text-text-sub">
              Chọn danh sách để xem và xử lý vận đơn.
            </p>
          </div>
          <div
            role="group"
            className="grid grid-cols-2 gap-1 rounded-2xl border border-surface-border bg-surface-hover/70 p-1 sm:inline-flex"
            aria-label="Danh sách đơn hàng"
          >
            {[
              {
                id: 'available' as const,
                title: 'Đơn chờ giao',
                Icon: PackageSearch,
                badge: null as number | null,
              },
              {
                id: 'my' as const,
                title: 'Đơn của tôi',
                Icon: ClipboardList,
                badge: stats.shipping_count > 0 ? stats.shipping_count : null,
              },
            ].map(({ id, title, Icon, badge }) => {
              const isActive = activeTab === id;

              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveTab(id)}
                  className={`group inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand sm:px-4 ${
                    isActive ? 'bg-white text-primary shadow-xs' : 'text-text-sub hover:text-text-main'
                  }`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  <span>{title}</span>
                  {badge !== null && (
                    <span
                      className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                        isActive ? 'bg-primary-light text-primary' : 'bg-surface-active text-text-sub'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          {activeTab === 'available' ? <AvailableOrdersTab /> : <MyDeliveriesTab />}
        </div>
      </section>
    </div>
  );
}
