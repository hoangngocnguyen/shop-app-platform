'use client';

import { useEffect } from 'react';
import { ClipboardList, PackageSearch, Truck } from 'lucide-react';
import { AvailableOrdersTab, MyDeliveriesTab, useShipperStore } from '@/features/shipper';

export default function ShipperOrdersPage() {
  const { activeTab, setActiveTab, fetchOrders } = useShipperStore();

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary-hover p-6 text-primary-contrast shadow-brand-md sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-14 -top-24 -z-10 size-72 rounded-full border-[40px] border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-36 right-1/4 -z-10 size-64 rounded-full bg-white/5 blur-2xl"
        />
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/90">
              <Truck aria-hidden="true" className="size-4" />
              Khu vực vận hành shipper
            </span>
            <h2 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
              Mỗi đơn hàng, một hành trình trọn vẹn.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/75 sm:text-base">
              Theo dõi đơn cần giao, quản lý hành trình và cập nhật trạng thái giao hàng ngay tại đây.
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 sm:flex">
            <span className="flex size-10 items-center justify-center rounded-xl bg-white/15">
              <ClipboardList aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Quản lý đơn hàng</p>
              <p className="mt-0.5 text-xs text-white/70">Nhanh chóng và thuận tiện</p>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="orders-heading" className="space-y-5">
        <div>
          <p className="text-sm font-semibold text-primary">Không gian làm việc</p>
          <h2 id="orders-heading" className="mt-1 text-xl font-bold tracking-tight text-text-main sm:text-2xl">
            Quản lý đơn hàng
          </h2>
          <p className="mt-1 text-sm text-text-sub">
            Chọn đơn phù hợp và theo dõi tiến độ giao hàng của bạn.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {[
            {
              id: 'available' as const,
              title: 'Đơn chờ giao',
              description: 'Tìm và nhận đơn mới',
              Icon: PackageSearch,
            },
            {
              id: 'my' as const,
              title: 'Đơn của tôi',
              description: 'Theo dõi đơn đang phụ trách',
              Icon: ClipboardList,
            },
          ].map(({ id, title, description, Icon }) => {
            const isActive = activeTab === id;

            return (
              <button
                key={id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveTab(id)}
                className={`group flex items-center gap-4 rounded-2xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand sm:p-5 ${
                  isActive
                    ? 'border-primary/30 bg-primary-light shadow-brand-sm'
                    : 'border-surface-border bg-surface-card hover:border-primary/20 hover:bg-primary-light/50'
                }`}
              >
                <span
                  className={`flex size-12 shrink-0 items-center justify-center rounded-2xl transition ${
                    isActive
                      ? 'bg-primary text-primary-contrast shadow-brand-sm'
                      : 'bg-surface-bg text-text-sub group-hover:bg-primary-light group-hover:text-primary'
                  }`}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-text-main">{title}</span>
                  <span className="mt-1 block text-sm text-text-sub">{description}</span>
                </span>
                {isActive && <span className="size-2 shrink-0 rounded-full bg-primary" />}
              </button>
            );
          })}
        </div>

        <div className="rounded-3xl border border-surface-border bg-surface-card p-4 shadow-xs sm:p-6">
          {activeTab === 'available' ? <AvailableOrdersTab /> : <MyDeliveriesTab />}
        </div>
      </section>
    </div>
  );
}
