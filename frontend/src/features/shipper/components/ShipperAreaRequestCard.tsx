'use client';

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { toast } from '@/common/stores/useToastStore';
import { locationApi } from '@/features/location/api';
import type { ProvinceResponse, WardResponse } from '@/features/location/types';
import { shipperApi } from '../api';

export function ShipperAreaRequestCard() {
  const [provinces, setProvinces] = useState<ProvinceResponse[]>([]);
  const [wards, setWards] = useState<WardResponse[]>([]);
  const [provinceCode, setProvinceCode] = useState('');
  const [wardCode, setWardCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void locationApi.getProvinces().then(setProvinces).catch(() => {
      toast.error('Không thể tải danh sách tỉnh/thành phố.');
    });
  }, []);

  const handleProvince = async (code: string) => {
    setProvinceCode(code);
    setWardCode('');
    setWards(code ? await locationApi.getWardsByProvince(code) : []);
  };

  const handleSubmit = async () => {
    if (!provinceCode || !wardCode) return;
    setSubmitting(true);
    try {
      await shipperApi.requestAreaChange([{ province_code: provinceCode, ward_code: wardCode }]);
      toast.success('Đã gửi khu vực chờ admin duyệt.');
      setProvinceCode('');
      setWardCode('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không thể gửi yêu cầu khu vực.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-xl border border-surface-border bg-white p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-text-main">
        <MapPin className="size-4 text-primary" /> Đề xuất khu vực giao hàng
      </h3>
      <p className="mt-1 text-xs text-text-sub">Khu vực cũ vẫn có hiệu lực cho tới khi admin duyệt.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <select value={provinceCode} onChange={(e) => void handleProvince(e.target.value)} className="h-10 rounded-lg border border-surface-border px-3 text-sm">
          <option value="">Chọn tỉnh/thành</option>
          {provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
        <select value={wardCode} onChange={(e) => setWardCode(e.target.value)} disabled={!provinceCode} className="h-10 rounded-lg border border-surface-border px-3 text-sm">
          <option value="">Chọn phường/xã</option>
          {wards.map((w) => <option key={w.code} value={w.code}>{w.name}</option>)}
        </select>
        <button type="button" disabled={submitting || !provinceCode || !wardCode} onClick={() => void handleSubmit()} className="h-10 rounded-lg bg-primary px-4 text-xs font-bold text-primary-contrast disabled:opacity-50">
          {submitting ? 'Đang gửi...' : 'Gửi duyệt'}
        </button>
      </div>
    </section>
  );
}
