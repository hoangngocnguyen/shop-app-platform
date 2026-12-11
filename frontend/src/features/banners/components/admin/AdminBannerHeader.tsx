"use client";

import {
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Layers,
  PauseCircle,
  Plus,
} from "lucide-react";
import { POSITION_LABELS } from "@/features/banners/types";

interface Props {
  total: number;
  running: number;
  disabled: number;
  position: string;
  isActive: string;
  onPositionChange: (value: string) => void;
  onActiveChange: (value: string) => void;
  onCreate: () => void;
  onPreview: () => void;
}

const STAT_CARDS = [
  {
    key: "total",
    label: "Tổng số banner",
    icon: ImageIcon,
    iconStyle: "bg-primary-light text-primary",
  },
  {
    key: "running",
    label: "Đang chạy",
    icon: CheckCircle2,
    iconStyle: "bg-status-success-bg text-status-success",
  },
  {
    key: "disabled",
    label: "Đã tắt",
    icon: PauseCircle,
    iconStyle: "bg-status-error-bg text-status-error",
  },
  {
    key: "positions",
    label: "Vị trí quảng bá",
    icon: Layers,
    iconStyle: "bg-accent-light text-accent-hover",
  },
] as const;

export function AdminBannerHeader({
  total,
  running,
  disabled,
  position,
  isActive,
  onPositionChange,
  onActiveChange,
  onCreate,
  onPreview,
}: Props) {
  const values = {
    total,
    running,
    disabled,
    positions: Object.keys(POSITION_LABELS).length,
  };

  return (
    <>
      {/* 4 thẻ thống kê gọn */}
      <section
        aria-label="Thống kê banner"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {STAT_CARDS.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.key}
              className="flex items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface-card p-3.5 shadow-xs transition duration-200 hover:border-primary/25 sm:px-5 sm:py-4"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-bold uppercase tracking-wider text-text-sub sm:text-xs">
                  {stat.label}
                </p>
                <p className="mt-1.5 text-xl font-bold leading-none text-text-main sm:text-2xl">
                  {values[stat.key]}
                </p>
              </div>
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10 ${stat.iconStyle}`}
              >
                <Icon className="size-4 sm:size-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Toolbar lọc & hành động */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
          <select
            value={position}
            onChange={(event) => onPositionChange(event.target.value)}
            aria-label="Lọc theo vị trí"
            className="h-10 w-full min-w-0 rounded-xl border border-surface-border bg-surface-card px-3 text-sm outline-none transition-colors focus:border-primary sm:w-auto sm:px-3.5"
          >
            <option value="">Tất cả vị trí</option>
            {Object.entries(POSITION_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={isActive}
            onChange={(event) => onActiveChange(event.target.value)}
            aria-label="Lọc theo trạng thái"
            className="h-10 w-full min-w-0 rounded-xl border border-surface-border bg-surface-card px-3 text-sm outline-none transition-colors focus:border-primary sm:w-auto sm:px-3.5"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="true">Đang chạy</option>
            <option value="false">Đã tắt</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:shrink-0 sm:items-center">
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface-card px-3.5 text-sm font-semibold text-text-sub transition hover:bg-surface-hover hover:text-primary sm:w-auto sm:px-4"
          >
            <Eye className="size-4 shrink-0" />
            <span>Xem trước</span>
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3.5 text-sm font-semibold text-white shadow-xs transition hover:bg-primary-hover sm:w-auto sm:px-4"
          >
            <Plus className="size-4 shrink-0" />
            <span>Thêm Banner</span>
          </button>
        </div>
      </div>
    </>
  );
}