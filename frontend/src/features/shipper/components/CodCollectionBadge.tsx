import { Banknote, CheckCircle2, Clock } from 'lucide-react';
import { formatPrice } from '@/lib/formatPrice';
import { ShipperOrder } from '../types';
import { formatPaymentMethodLabel } from '../utils';

interface CodCollectionBadgeProps {
  order: ShipperOrder;
  compact?: boolean;
}

export function CodCollectionBadge({ order, compact = false }: CodCollectionBadgeProps) {
  const paymentMethod = order.payment_method ?? '';
  const isCod = paymentMethod.toUpperCase() === 'COD';
  const isPaidOnline = !isCod && order.payment_status?.toUpperCase() === 'PAID';
  const methodLabel = formatPaymentMethodLabel(paymentMethod);

  if (isCod) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-orange-300 bg-orange-50 px-3 ${
          compact ? 'py-2' : 'py-2.5'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-orange-800 sm:text-sm">
          <Banknote aria-hidden="true" className="size-4 shrink-0 text-orange-600" />
          THU HỘ COD: {formatPrice(order.total_amount)}
        </span>
        <span className="rounded-md bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-800">
          {order.status === 'DELIVERED' || order.status === 'COMPLETED' ? 'Đã thu tiền mặt' : 'Thu tiền mặt'}
        </span>
      </div>
    );
  }

  if (isPaidOnline) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 ${
          compact ? 'py-2' : 'py-2.5'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-800 sm:text-sm">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
          ĐÃ THANH TOÁN - THU 0đ
        </span>
        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
          {methodLabel}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 ${
        compact ? 'py-2' : 'py-2.5'
      }`}
    >
      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-800 sm:text-sm">
        <Clock aria-hidden="true" className="size-4 shrink-0 text-amber-600" />
        CHƯA THANH TOÁN ({methodLabel})
      </span>
      <span className="text-xs font-semibold text-amber-800">
        {formatPrice(order.total_amount)}
      </span>
    </div>
  );
}
