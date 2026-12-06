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
      borderCls: 'border-blue-200/80',
      valueCls: 'text-blue-700',
    },
    {
      id: 'delivered_today',
      label: 'Đã giao hôm nay',
      value: String(stats.delivered_today_count),
      hint: 'Giao thành công trong ngày',
      Icon: CheckCircle2,
      iconCls: 'bg-emerald-100 text-emerald-700',
      borderCls: 'border-emerald-200/80',
      valueCls: 'text-emerald-700',
    },
    {
      id: 'cod_today',
      label: 'Tiền COD đã thu hôm nay',
      value: formatPrice(stats.cod_collected_today),
      hint: 'Đối soát nộp tiền cuối ca',
      Icon: Banknote,
      iconCls: 'bg-orange-100 text-orange-700',
      borderCls: 'border-orange-200/80',
      valueCls: 'text-orange-700',
    },
  ];

  return (
    <section aria-label="Thống kê giao hàng và đối soát COD trong ngày" className="grid gap-3 sm:grid-cols-3">
      {cards.map(({ id, label, value, hint, Icon, iconCls, borderCls, valueCls }) => (
        <div
          key={id}
          className={`flex items-center gap-3.5 rounded-2xl border bg-surface-card p-4 shadow-xs transition ${borderCls}`}
        >
          <span
            className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${iconCls}`}
          >
            <Icon aria-hidden="true" className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-text-sub">{label}</p>
            {statsLoading ? (
              <div className="mt-1.5 h-7 w-24 animate-pulse rounded-lg bg-surface-hover" />
            ) : (
              <p className={`mt-0.5 truncate text-xl font-extrabold tracking-tight sm:text-2xl ${valueCls}`}>
                {value}
              </p>
            )}
            <p className="mt-0.5 text-[11px] text-text-muted">{hint}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
