import { Banknote, CheckCircle2, Clock } from 'lucide-react';
import { formatPrice } from '@/lib/formatPrice';
import { ShipperOrder } from '../types';
import { getPaymentMethodLabel } from '@/features/admin/order/utils/orderFormat';

interface CodCollectionBadgeProps {
  order: ShipperOrder;
  compact?: boolean;
}

export function CodCollectionBadge({ order, compact = false }: CodCollectionBadgeProps) {
  const paymentMethod = order.payment_method ?? '';
  const isCod = paymentMethod.toUpperCase() === 'COD';
  const isPaidOnline = !isCod && order.payment_status?.toUpperCase() === 'PAID';
  const methodLabel = getPaymentMethodLabel(paymentMethod);

  if (isCod) {
    const isPaid = order.payment_status?.toUpperCase() === 'PAID';
    const isDeliveredOrCompleted =
      order.status === 'DELIVERED' || order.status === 'COMPLETED';
    const isUnreconciled = isDeliveredOrCompleted && !isPaid;
    const badgeLabel = isPaid
      ? 'Đã thu tiền'
      : isUnreconciled
        ? 'Chưa xác nhận thu'
        : 'Cần thu';

    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 ${
          isUnreconciled
            ? 'border-amber-200 bg-amber-50/70'
            : 'border-orange-200 bg-orange-50/70'
        } ${compact ? 'py-2' : 'py-3'}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
              isUnreconciled
                ? 'bg-amber-100 text-amber-700'
                : 'bg-orange-100 text-orange-700'
            }`}
          >
            <Banknote aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0">
            <p
              className={`text-[11px] font-medium ${
                isUnreconciled ? 'text-amber-800' : 'text-orange-800'
              }`}
            >
              Tiền thu hộ COD
            </p>
            <p
              className={`truncate text-sm font-bold ${
                isUnreconciled ? 'text-amber-950' : 'text-orange-950'
              }`}
            >
              {formatPrice(order.total_amount)}
            </p>
          </div>
        </div>
        <span
          className={`inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold ${
            isPaid
              ? 'text-emerald-700'
              : isUnreconciled
                ? 'text-amber-800'
                : 'text-orange-800'
          }`}
        >
          {isPaid && <CheckCircle2 aria-hidden="true" className="size-3.5" />}
          {isUnreconciled && <Clock aria-hidden="true" className="size-3.5" />}
          {badgeLabel}
        </span>
      </div>
    );
  }

  if (isPaidOnline) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 ${
          compact ? 'py-2' : 'py-3'
        }`}
      >
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
          Đã thanh toán
        </span>
        <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
          {methodLabel}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 ${
        compact ? 'py-2' : 'py-3'
      }`}
    >
      <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-900">
        <Clock aria-hidden="true" className="size-4 shrink-0 text-amber-600" />
        Chưa thanh toán
      </span>
      <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
        {methodLabel} · {formatPrice(order.total_amount)}
      </span>
    </div>
  );
}
