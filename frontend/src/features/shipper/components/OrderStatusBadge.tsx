import { ShipperOrderStatus } from '../types';

const CONFIG: Record<ShipperOrderStatus, { label: string; cls: string; dot: string }> = {
  PROCESSING: { label: 'Chờ nhận giao', cls: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  SHIPPING: { label: 'Đang giao', cls: 'bg-blue-50 text-blue-700', dot: 'bg-blue-500' },
  DELIVERED: { label: 'Đã giao thành công', cls: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  COMPLETED: { label: 'Khách đã nhận', cls: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  RETURNED: { label: 'Cần hoàn trả', cls: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
};

interface OrderStatusBadgeProps {
  status: ShipperOrderStatus;
  failedCount?: number;
}

export function OrderStatusBadge({ status, failedCount = 0 }: OrderStatusBadgeProps) {
  const item = CONFIG[status] || {
    label: status,
    cls: 'bg-surface-hover text-text-sub',
    dot: 'bg-text-muted',
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.cls}`}>
        <span aria-hidden="true" className={`size-1.5 rounded-full ${item.dot}`} />
        {item.label}
      </span>
      {failedCount > 0 && status !== 'DELIVERED' && status !== 'COMPLETED' && (
        <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
          Thất bại {failedCount}/3
        </span>
      )}
    </span>
  );
}
