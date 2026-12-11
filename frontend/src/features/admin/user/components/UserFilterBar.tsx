"use client";

import React from "react";
import { ArrowUpDown, ChevronDown, Search, Shield, UserCheck } from "lucide-react";
import { USER_ROLE_LABELS, UserRole } from "../types";

export type UserSortBy = "id_desc" | "name_asc" | "email_asc";

export const SORT_OPTIONS: { value: UserSortBy; label: string }[] = [
  { value: "id_desc", label: "Mới nhất" },
  { value: "name_asc", label: "Tên A → Z" },
  { value: "email_asc", label: "Email A → Z" },
];

interface UserFilterBarProps {
  searchInput: string;
  onSearchChange: (val: string) => void;
  roleFilter: string;
  onRoleChange: (val: string) => void;
  statusFilter: string;
  onStatusChange: (val: string) => void;
  sortBy: UserSortBy;
  onSortChange: (val: UserSortBy) => void;
}

const selectClassName =
  "h-10 w-full min-w-0 cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-9 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary sm:w-auto";

export function UserFilterBar({
  searchInput,
  onSearchChange,
  roleFilter,
  onRoleChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
}: UserFilterBarProps) {
  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
      {/* Ô tìm kiếm */}
      <div className="relative w-full lg:max-w-sm lg:flex-1">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm theo tên, email, SĐT hoặc ID..."
          aria-label="Tìm kiếm người dùng"
          className="h-10 w-full rounded-xl border border-surface-border bg-surface-card pl-10 pr-3.5 text-sm text-text-main placeholder:text-text-muted outline-none transition-colors focus:border-primary"
        />
      </div>

      {/* Cụm 3 bộ lọc */}
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        {/* Lọc theo Vai trò */}
        <div className="relative min-w-0">
          <Shield
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <select
            value={roleFilter}
            onChange={(e) => onRoleChange(e.target.value)}
            aria-label="Lọc theo vai trò"
            className={selectClassName}
          >
            <option value="all">Tất cả vai trò</option>
            <option value={UserRole.ADMIN}>{USER_ROLE_LABELS[UserRole.ADMIN]}</option>
            <option value={UserRole.STAFF}>{USER_ROLE_LABELS[UserRole.STAFF]}</option>
            <option value={UserRole.SHIPPER}>{USER_ROLE_LABELS[UserRole.SHIPPER]}</option>
            <option value={UserRole.CUSTOMER}>{USER_ROLE_LABELS[UserRole.CUSTOMER]}</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
        </div>

        {/* Lọc theo Trạng thái */}
        <div className="relative min-w-0">
          <UserCheck
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <select
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            aria-label="Lọc theo trạng thái"
            className={selectClassName}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Hoạt động</option>
            <option value="blocked">Đã khóa</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
        </div>

        {/* Sắp xếp */}
        <div className="relative col-span-2 min-w-0 sm:col-span-1">
          <ArrowUpDown
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as UserSortBy)}
            aria-label="Sắp xếp danh sách"
            className={selectClassName}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  );
}

export default UserFilterBar;