'use client';

import { useEffect, useState } from 'react';
import { Check, MapPin } from 'lucide-react';
import { toast } from '@/common/stores/useToastStore';
import { adminUserApi } from '../api';
import type { ShipperAreaChangeRequest } from '../types';

export function PendingShipperAreasCard() {
  const [requests, setRequests] = useState<ShipperAreaChangeRequest[]>([]);

  const load = async () => {
    try {
      setRequests(await adminUserApi.getPendingShipperAreaRequests());
    } catch {
      toast.error('Không thể tải danh sách khu vực chờ duyệt.');
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const approve = async (id: number) => {
    try {
      await adminUserApi.approveShipperAreaRequest(id);
      toast.success('Đã duyệt khu vực giao hàng.');
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thể duyệt khu vực.');
    }
  };

  if (requests.length === 0) return null;

  return (
    <section className="rounded-2xl border border-surface-border bg-surface-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-text-main">
        <MapPin className="size-4 text-primary" /> Yêu cầu khu vực chờ duyệt
      </h2>
      <div className="mt-3 space-y-2">
        {requests.map((request) => (
          <div key={request.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-bg p-3 text-xs">
            <span>{request.ward_name || request.ward_code} · {request.province_name || request.province_code}</span>
            <button type="button" onClick={() => void approve(request.id)} className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-3 font-bold text-primary-contrast">
              <Check className="size-3.5" /> Duyệt
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
