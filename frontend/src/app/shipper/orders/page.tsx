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

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 3 thẻ thống kê & đối soát COD trong ngày */}
      <ShipperStatsCards />

      <section aria-labelledby="orders-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="orders-heading" className="text-sm font-bold uppercase tracking-wider text-text-sub">
            Danh sách vận đơn
          </h2>
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading || statsLoading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-white px-3 text-xs font-semibold text-text-sub transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            <RefreshCw
              aria-hidden="true"
              className={`size-3.5 ${loading || statsLoading ? 'animate-spin' : ''}`}
            />
            Làm mới
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {[
            {
              id: 'available' as const,
              title: 'Đơn chờ giao',
              description: 'Gom tuyến & nhận đơn',
              Icon: PackageSearch,
              badge: null as number | null,
            },
            {
              id: 'my' as const,
              title: 'Đơn của tôi',
              description: 'Đang giao & hoàn tất',
              Icon: ClipboardList,
              badge: stats.shipping_count > 0 ? stats.shipping_count : null,
            },
          ].map(({ id, title, description, Icon, badge }) => {
            const isActive = activeTab === id;

            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveTab(id)}
                className={`group flex items-center gap-3 rounded-2xl border p-3.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand sm:gap-4 sm:p-4 ${
                  isActive
                    ? 'border-primary/40 bg-primary-light shadow-brand-sm'
                    : 'border-surface-border bg-surface-card hover:border-primary/20 hover:bg-primary-light/40'
                }`}
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition sm:size-12 sm:rounded-2xl ${
                    isActive
                      ? 'bg-primary text-primary-contrast shadow-brand-sm'
                      : 'bg-surface-bg text-text-sub group-hover:bg-primary-light group-hover:text-primary'
                  }`}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold text-text-main sm:text-base">
                      {title}
                    </span>
                    {badge !== null && (
                      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-primary-contrast">
                        {badge}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 hidden text-xs text-text-sub sm:block">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-3xl border border-surface-border bg-surface-card p-3.5 shadow-xs sm:p-6">
          {activeTab === 'available' ? <AvailableOrdersTab /> : <MyDeliveriesTab />}
        </div>
      </section>
    </div>
  );
}
