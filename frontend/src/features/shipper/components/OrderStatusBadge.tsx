import { ShipperOrderStatus } from '../types';

const CONFIG: Record<ShipperOrderStatus, { label: string; cls: string }> = {
  PROCESSING: { label: 'Chờ nhận giao', cls: 'bg-amber-100 text-amber-800 border border-amber-200' },
  SHIPPING: { label: 'Đang giao', cls: 'bg-blue-100 text-blue-700 border border-blue-200' },
  DELIVERED: { label: 'Đã giao thành công', cls: 'bg-emerald-100 text-emerald-700 border border-emerald-200' },
  COMPLETED: { label: 'Khách đã nhận', cls: 'bg-emerald-100 text-emerald-700 border border-emerald-200' },
  RETURNED: { label: 'Cần hoàn trả', cls: 'bg-rose-100 text-rose-700 border border-rose-200' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600 border border-slate-200' },
};

interface OrderStatusBadgeProps {
  status: ShipperOrderStatus;
  failedCount?: number;
}

export function OrderStatusBadge({ status, failedCount = 0 }: OrderStatusBadgeProps) {
  const item = CONFIG[status] || { label: status, cls: 'bg-surface-hover text-text-sub' };
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${item.cls}`}>
        {item.label}
      </span>
      {failedCount > 0 && status !== 'DELIVERED' && status !== 'COMPLETED' && (
        <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
          Thất bại {failedCount}/3
        </span>
      )}
    </span>
  );
}
