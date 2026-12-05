import { ShipperOrderStatus } from '../types';

const CONFIG: Record<ShipperOrderStatus, { label: string; cls: string }> = {
  PROCESSING: { label: 'Chờ nhận giao', cls: 'bg-status-warning-bg text-amber-800' },
  SHIPPING: { label: 'Đang giao', cls: 'bg-status-info-bg text-blue-700' },
  DELIVERED: { label: 'Đã giao thành công', cls: 'bg-status-success-bg text-emerald-700' },
};

export function OrderStatusBadge({ status }: { status: ShipperOrderStatus }) {
  const item = CONFIG[status] || { label: status, cls: 'bg-surface-hover text-text-sub' };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${item.cls}`}>
      {item.label}
    </span>
  );
}