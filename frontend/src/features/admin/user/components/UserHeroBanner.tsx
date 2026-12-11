"use client";

import {
  BriefcaseBusiness,
  ShieldCheck,
  Truck,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { UserRole, UserStatsResponse } from "../types";

export interface UserHeroBannerProps {
  stats: UserStatsResponse;
  roleFilter: string;
  statusFilter: string;
  onQuickFilter: (role: string, status: string) => void;
}

const STAT_CARDS = [
  {
    key: "total",
    label: "Tổng tài khoản",
    icon: Users,
    valueClass: "text-text-main",
    iconClass: "bg-primary-light text-primary",
    role: "all",
    status: "all",
  },
  {
    key: "customers",
    label: "Khách hàng",
    icon: UserCheck,
    valueClass: "text-text-main",
    iconClass: "bg-status-info-bg text-status-info",
    role: UserRole.CUSTOMER,
    status: "all",
  },
  {
    key: "admins",
    label: "Quản trị viên",
    icon: ShieldCheck,
    valueClass: "text-text-main",
    iconClass: "bg-status-warning-bg text-accent-hover",
    role: UserRole.ADMIN,
    status: "all",
  },
  {
    key: "staff",
    label: "Nhân viên",
    icon: BriefcaseBusiness,
    valueClass: "text-text-main",
    iconClass: "bg-status-success-bg text-status-success",
    role: UserRole.STAFF,
    status: "all",
  },
  {
    key: "shippers",
    label: "Shipper",
    icon: Truck,
    valueClass: "text-text-main",
    iconClass: "bg-primary-light text-primary",
    role: UserRole.SHIPPER,
    status: "all",
  },
  {
    key: "blocked",
    label: "Tài khoản khóa",
    icon: UserX,
    valueClass: "text-status-error",
    iconClass: "bg-status-error-bg text-status-error",
    role: "all",
    status: "blocked",
  },
] as const;

export function UserHeroBanner({
  stats,
  roleFilter,
  statusFilter,
  onQuickFilter,
}: UserHeroBannerProps) {
  return (
    <section
      aria-label="Thống kê người dùng"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
    >
      {STAT_CARDS.map(({ key, label, icon: Icon, valueClass, iconClass, role, status }) => {
        const isActive =
          key === "total"
            ? roleFilter === "all" && statusFilter === "all"
            : roleFilter === role && statusFilter === status;

        const handleClick = () => {
          if (key === "total" || isActive) {
            onQuickFilter("all", "all");
          } else {
            onQuickFilter(role, status);
          }
        };

        return (
          <button
            key={key}
            type="button"
            onClick={handleClick}
            aria-pressed={isActive}
            className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border p-3.5 text-left shadow-xs transition-all sm:px-4 sm:py-3.5 ${
              isActive
                ? "border-primary bg-primary-light/20 ring-2 ring-primary/15"
                : "border-surface-border bg-surface-card hover:border-primary/30 hover:bg-surface-hover/40"
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-[11px] font-bold uppercase tracking-wider text-text-sub">
                {label}
              </p>
              <p className={`mt-1.5 text-xl font-bold leading-none sm:text-2xl ${valueClass}`}>
                {stats[key]}
              </p>
            </div>
            <div
              className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${iconClass}`}
            >
              <Icon className="size-4" aria-hidden="true" />
            </div>
          </button>
        );
      })}
    </section>
  );
}

export default UserHeroBanner;