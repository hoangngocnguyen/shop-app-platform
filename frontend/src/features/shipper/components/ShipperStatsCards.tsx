'use client';

import { Banknote, CheckCircle2, Truck } from 'lucide-react';
import { formatPrice } from '@/lib/formatPrice';
import { useShipperStore } from '../stores';

export function ShipperStatsCards() {
  const { stats, statsLoading } = useShipperStore();

  const cards = [
    {
      id: 'shipping',
      label: 'Đơn đang giao',
      value: String(stats.shipping_count),
      hint: 'Đơn bạn đang phụ trách',
      Icon: Truck,
      iconCls: 'bg-blue-100 text-blue-700',
      valueCls: 'text-blue-700',
    },
    {
      id: 'delivered_today',
      label: 'Đã giao hôm nay',
      value: String(stats.delivered_today_count),
      hint: 'Giao thành công trong ngày',
      Icon: CheckCircle2,
      iconCls: 'bg-emerald-100 text-emerald-700',
      valueCls: 'text-emerald-700',
    },
    {
      id: 'cod_today',
      label: 'Tiền COD đã thu hôm nay',
      value: formatPrice(stats.cod_collected_today),
      hint: 'Đối soát nộp tiền cuối ca',
      Icon: Banknote,
      iconCls: 'bg-orange-100 text-orange-700',
      valueCls: 'text-orange-700',
    },
  ];

  return (
    <section aria-label="Thống kê giao hàng và đối soát COD trong ngày" className="grid gap-3 sm:grid-cols-3">
      {cards.map(({ id, label, value, hint, Icon, iconCls, valueCls }) => (
        <div
          key={id}
          className="rounded-2xl border border-surface-border/80 bg-white p-4 shadow-xs transition hover:shadow-brand-sm sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold text-text-sub">{label}</p>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconCls}`}>
              <Icon aria-hidden="true" className="size-5" />
            </span>
          </div>
          <div className="mt-3">
            {statsLoading ? (
              <div className="h-8 w-28 animate-pulse rounded-lg bg-surface-hover" />
            ) : (
              <p className={`truncate text-2xl font-extrabold tracking-tight sm:text-3xl ${valueCls}`}>
                {value}
              </p>
            )}
            <p className="mt-1 text-xs text-text-muted">{hint}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
