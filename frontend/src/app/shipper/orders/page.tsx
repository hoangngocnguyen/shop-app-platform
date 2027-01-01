'use client';

import { useEffect } from 'react';
import { ClipboardList, PackageSearch, RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/features/auth/stores/useAuthStore';
import {
  AvailableOrdersTab,
  MyDeliveriesTab,
  ShipperAreaRequestCard,
  ShipperStatsCards,
  useShipperStore,
} from '@/features/shipper';

export default function ShipperOrdersPage() {
  const roleCode = useAuthStore((state) => state.user?.role?.code?.toUpperCase() ?? '');
  const isAdmin = roleCode === 'ADMIN';
  const { activeTab, stats, loading, statsLoading, setActiveTab, refreshAll } =
    useShipperStore();
  const isRefreshing = loading || statsLoading;

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold tracking-tight text-text-main sm:text-2xl">
            Đơn hàng giao nhận
          </h2>
          <p className="mt-0.5 text-sm text-text-sub">
            {isAdmin
              ? 'Chế độ quan sát: xem đơn chờ giao, không thể nhận hoặc cập nhật giao hàng.'
              : 'Nhận đơn, gọi khách và cập nhật trạng thái giao hàng.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshAll()}
          disabled={isRefreshing}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-surface-border bg-white px-3 text-xs font-semibold text-text-main shadow-xs transition hover:border-primary/30 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </header>

      {!isAdmin && <ShipperAreaRequestCard />}

      {!isAdmin && <ShipperStatsCards />}

      <section aria-labelledby="orders-heading" className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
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
            className="grid grid-cols-2 gap-1 rounded-xl border border-surface-border bg-surface-hover/70 p-1 sm:inline-flex"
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
            ].filter(({ id }) => !isAdmin || id === 'available').map(({ id, title, Icon, badge }) => {
              const isActive = activeTab === id;

              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveTab(id)}
                  className={`group inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand sm:px-3 ${isActive ? 'bg-white text-primary shadow-xs' : 'text-text-sub hover:text-text-main'
                    }`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  <span>{title}</span>
                  {badge !== null && (
                    <span
                      className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold ${isActive ? 'bg-primary-light text-primary' : 'bg-surface-active text-text-sub'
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

        <div className="space-y-3">
          {activeTab === 'available' ? <AvailableOrdersTab /> : <MyDeliveriesTab />}
        </div>
      </section>
    </div>
  );
}
