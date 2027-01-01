"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Loader2, MapPin, Plus, X } from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { locationApi } from "@/features/location/api";
import type { ProvinceResponse, WardResponse } from "@/features/location/types";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { adminUserApi } from "../api";
import type { ShipperAreaInput, ShipperAreaItem } from "../types";

interface DraftArea extends ShipperAreaInput {
  province_name: string;
  ward_name: string;
}

interface ShipperAreasCardProps {
  userId: string;
}

export function ShipperAreasCard({ userId }: ShipperAreasCardProps) {
  const [savedAreas, setSavedAreas] = useState<ShipperAreaItem[]>([]);
  const [draftAreas, setDraftAreas] = useState<DraftArea[]>([]);
  const [provinces, setProvinces] = useState<ProvinceResponse[]>([]);
  const [wards, setWards] = useState<WardResponse[]>([]);
  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingWards, setIsLoadingWards] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [areasRes, provincesRes] = await Promise.all([
        adminUserApi.getShipperAreas(userId),
        locationApi.getProvinces(),
      ]);
      setSavedAreas(areasRes);
      setDraftAreas(
        areasRes.map((area) => ({
          province_code: area.province_code,
          province_name: area.province_name || area.province_code,
          ward_code: area.ward_code,
          ward_name: area.ward_name || area.ward_code,
        })),
      );
      setProvinces(provincesRes);
    } catch (err) {
      setError(parseErrorMessage(err, "Không thể tải khu vực phụ trách của shipper."));
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadInitialData();
  }, [loadInitialData]);

  const handleProvinceChange = async (provinceCode: string) => {
    setSelectedProvince(provinceCode);
    setSelectedWard("");
    setWards([]);
    if (!provinceCode) return;

    setIsLoadingWards(true);
    try {
      const data = await locationApi.getWardsByProvince(provinceCode);
      setWards(data);
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể tải danh sách phường/xã."));
    } finally {
      setIsLoadingWards(false);
    }
  };

  const handleAddArea = () => {
    if (!selectedProvince || !selectedWard) {
      toast.warning("Vui lòng chọn đầy đủ tỉnh/thành phố và phường/xã.");
      return;
    }

    const exists = draftAreas.some(
      (a) => a.province_code === selectedProvince && a.ward_code === selectedWard,
    );
    if (exists) {
      toast.warning("Khu vực này đã có trong danh sách.");
      return;
    }

    const province = provinces.find((p) => p.code === selectedProvince);
    const ward = wards.find((w) => w.code === selectedWard);
    setDraftAreas((prev) => [
      ...prev,
      {
        province_code: selectedProvince,
        province_name: province?.name || selectedProvince,
        ward_code: selectedWard,
        ward_name: ward?.name || selectedWard,
      },
    ]);
    setSelectedWard("");
  };

  const handleRemoveDraftArea = (provinceCode: string, wardCode: string) => {
    setDraftAreas((prev) =>
      prev.filter(
        (a) => !(a.province_code === provinceCode && a.ward_code === wardCode),
      ),
    );
  };

  const hasChanges = useMemo(() => {
    const savedKeys = savedAreas
      .map((a) => `${a.province_code}:${a.ward_code}`)
      .sort()
      .join("|");
    const draftKeys = draftAreas
      .map((a) => `${a.province_code}:${a.ward_code}`)
      .sort()
      .join("|");
    return savedKeys !== draftKeys;
  }, [savedAreas, draftAreas]);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const updated = await adminUserApi.updateShipperAreas(
        userId,
        draftAreas.map(({ province_code, ward_code }) => ({
          province_code,
          ward_code,
        })),
      );
      setSavedAreas(updated);
      setDraftAreas(
        updated.map((area) => ({
          province_code: area.province_code,
          province_name: area.province_name || area.province_code,
          ward_code: area.ward_code,
          ward_name: area.ward_name || area.ward_code,
        })),
      );
      toast.success("Đã cập nhật khu vực phụ trách cho shipper.");
    } catch (err) {
      const msg = parseErrorMessage(err, "Không thể lưu khu vực phụ trách.");
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      id="shipper-areas"
      className="rounded-2xl border border-surface-border bg-surface-card p-6 shadow-brand-sm"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-main">
            <MapPin className="size-5 text-primary" aria-hidden="true" />
            Khu vực phụ trách giao hàng
          </h2>
          <p className="mt-0.5 text-xs text-text-sub">
            Shipper chỉ nhìn thấy và nhận được đơn PROCESSING thuộc các phường/xã được gán bên dưới.
          </p>
          {savedAreas.length > 0 && (
            <p className="mt-1 text-xs font-semibold text-status-warning">
              Đang giữ {savedAreas[0].active_shipping_count ?? 0} đơn (PROCESSING/SHIPPING).
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving || isLoading || !hasChanges}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-contrast shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="size-3.5" aria-hidden="true" />
          )}
          <span>{isSaving ? "Đang lưu..." : "Lưu khu vực"}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-xl border border-status-error/25 bg-status-error-bg px-3.5 py-2.5 text-xs font-medium text-status-error"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Bộ chọn tỉnh/thành + phường/xã */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
        <select
          id="shipper-area-province"
          name="shipper-area-province"
          aria-label="Chọn tỉnh hoặc thành phố"
          value={selectedProvince}
          onChange={(e) => void handleProvinceChange(e.target.value)}
          disabled={isLoading || isSaving}
          className="h-10 rounded-xl border border-surface-border bg-surface-bg px-3 text-sm text-text-main outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
        >
          <option value="">Chọn tỉnh / thành phố</option>
          {provinces.map((province) => (
            <option key={province.code} value={province.code}>
              {province.name}
            </option>
          ))}
        </select>

        <select
          id="shipper-area-ward"
          name="shipper-area-ward"
          aria-label="Chọn phường hoặc xã"
          value={selectedWard}
          onChange={(e) => setSelectedWard(e.target.value)}
          disabled={!selectedProvince || isLoadingWards || isSaving}
          className="h-10 rounded-xl border border-surface-border bg-surface-bg px-3 text-sm text-text-main outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
        >
          <option value="">
            {isLoadingWards ? "Đang tải phường/xã..." : "Chọn phường / xã"}
          </option>
          {wards.map((ward) => (
            <option key={ward.code} value={ward.code}>
              {ward.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleAddArea}
          disabled={!selectedProvince || !selectedWard || isSaving}
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary-light px-4 text-xs font-semibold text-primary transition hover:bg-primary hover:text-primary-contrast disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" />
          Thêm khu vực
        </button>
      </div>

      {/* Danh sách khu vực đã chọn */}
      {isLoading ? (
        <div className="h-14 animate-pulse rounded-xl bg-surface-hover" />
      ) : draftAreas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 px-4 py-3 text-xs font-medium text-amber-900">
          Shipper này chưa được gán khu vực nào nên sẽ chưa thấy đơn chờ giao.
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {draftAreas.map((area) => (
            <span
              key={`${area.province_code}:${area.ward_code}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary-light px-3 py-1.5 text-xs font-semibold text-primary"
            >
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {area.ward_name} · {area.province_name}
              </span>
              <button
                type="button"
                onClick={() =>
                  handleRemoveDraftArea(area.province_code, area.ward_code)
                }
                disabled={isSaving}
                aria-label={`Gỡ ${area.ward_name}, ${area.province_name}`}
                className="ml-0.5 cursor-pointer rounded-full p-0.5 text-primary/70 transition hover:bg-primary/15 hover:text-primary disabled:opacity-50"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {hasChanges && (
        <p className="mt-3 text-xs font-medium text-amber-700">
          Bạn có thay đổi chưa lưu. Nhấn &ldquo;Lưu khu vực&rdquo; để áp dụng.
        </p>
      )}
    </section>
  );
}
