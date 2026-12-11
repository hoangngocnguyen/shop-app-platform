"use client";

import React from "react";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Lock,
  Pencil,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { getUserRoleLabel, UserDetailResponse, UserRole, UserStatus } from "../types";

const PAGE_SIZES = [10, 20, 50];

interface UserTableProps {
  items?: UserDetailResponse[];
  isLoading: boolean;
  isDeleting?: boolean;
  search: string;
  selected: Set<string>;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  onView: (user: UserDetailResponse) => void;
  onEditRole: (user: UserDetailResponse) => void;
  onToggleBlock: (user: UserDetailResponse) => void;
  onDelete: (user: UserDetailResponse) => void;
  isUpdatingStatus?: boolean;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const formatDate = (dateStr?: string | Date) => {
  if (!dateStr) return "-";
  const date = new Date(dateStr);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
};

function UserNameButton({
  user,
  onView,
  className = "",
}: {
  user: UserDetailResponse;
  onView: (user: UserDetailResponse) => void;
  className?: string;
}) {
  const displayName = user.fullName?.trim();

  return (
    <button
      type="button"
      onClick={() => onView(user)}
      title={displayName || "Chưa đặt tên"}
      className={`max-w-full cursor-pointer truncate pr-1.5 text-left transition hover:text-primary hover:underline ${displayName
          ? "font-semibold text-text-main"
          : "italic font-normal text-text-muted"
        } ${className}`}
    >
      {displayName || "Chưa đặt tên"}
    </button>
  );
}

function RoleText({ role }: { role: UserRole | string }) {
  const isPrivileged =
    role === UserRole.ADMIN || role === UserRole.STAFF || role === UserRole.SHIPPER;

  return (
    <span
      className={`text-xs ${isPrivileged ? "font-semibold text-text-main" : "font-normal text-text-sub"
        }`}
    >
      {getUserRoleLabel(role)}
    </span>
  );
}

function StatusText({ isBlocked }: { isBlocked: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${isBlocked ? "text-status-error" : "text-primary-hover"
        }`}
    >
      <span
        className={`size-1.5 rounded-full ${isBlocked ? "bg-status-error" : "bg-status-success"
          }`}
      />
      {isBlocked ? "Đã khóa" : "Hoạt động"}
    </span>
  );
}

interface ActionButtonsProps {
  user: UserDetailResponse;
  isBlocked: boolean;
  isUpdatingStatus: boolean;
  isDeleting: boolean;
  onView: (user: UserDetailResponse) => void;
  onEditRole: (user: UserDetailResponse) => void;
  onToggleBlock: (user: UserDetailResponse) => void;
  onDelete: (user: UserDetailResponse) => void;
}

function UserActionButtons({
  user,
  isBlocked,
  isUpdatingStatus,
  isDeleting,
  onView,
  onEditRole,
  onToggleBlock,
  onDelete,
}: ActionButtonsProps) {
  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => onView(user)}
        title="Xem chi tiết"
        aria-label={`Xem thông tin ${user.email}`}
        className="cursor-pointer rounded-lg p-2 text-text-sub transition hover:bg-surface-hover hover:text-text-main"
      >
        <Eye className="size-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => onEditRole(user)}
        disabled={isUpdatingStatus}
        title="Phân quyền vai trò"
        aria-label={`Chỉnh sửa vai trò ${user.email}`}
        className="cursor-pointer rounded-lg p-2 text-text-sub transition hover:bg-surface-hover hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => onToggleBlock(user)}
        disabled={isUpdatingStatus}
        title={isBlocked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
        aria-label={
          isBlocked
            ? `Mở khóa tài khoản ${user.email}`
            : `Khóa tài khoản ${user.email}`
        }
        className="cursor-pointer rounded-lg p-2 text-text-sub transition hover:bg-surface-hover hover:text-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isBlocked ? (
          <Unlock className="size-4" aria-hidden="true" />
        ) : (
          <Lock className="size-4" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={() => onDelete(user)}
        disabled={isDeleting}
        title="Xóa tài khoản"
        aria-label={`Xóa tài khoản ${user.email}`}
        className="cursor-pointer rounded-lg p-2 text-text-sub transition hover:bg-status-error-bg hover:text-status-error disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function UserTable({
  items = [],
  isLoading,
  isDeleting = false,
  search,
  selected,
  onToggleAll,
  onToggleOne,
  onView,
  onEditRole,
  onToggleBlock,
  onDelete,
  isUpdatingStatus = false,
  total,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: UserTableProps) {
  const safeItems = items ?? [];
  const allSelected =
    safeItems.length > 0 &&
    safeItems.every((user) => selected.has(String(user.userId)));
  const displayTotalPages = Math.max(1, totalPages);
  const isInitialLoading = isLoading && safeItems.length === 0;
  const isEmpty = !isLoading && safeItems.length === 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs">
      {isInitialLoading ? (
        <div className="px-4 py-12 text-center text-sm text-text-sub">
          Đang tải danh sách người dùng...
        </div>
      ) : isEmpty ? (
        <div className="px-4 py-12 text-center text-sm">
          <Users className="mx-auto mb-2 size-8 text-text-muted" aria-hidden="true" />
          <p className="font-medium text-text-sub">
            {search ? "Không tìm thấy người dùng phù hợp" : "Chưa có người dùng nào"}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile: Danh sách Card (< md) */}
          <div className="divide-y divide-surface-border md:hidden">
            <div className="flex items-center justify-between bg-surface-bg/70 px-4 py-2.5 text-xs text-text-sub">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  disabled={isDeleting}
                  className="size-4 cursor-pointer rounded accent-primary disabled:cursor-not-allowed"
                />
                <span>Chọn tất cả trang này</span>
              </label>
              {selected.size > 0 && (
                <span className="font-semibold text-primary">
                  Đã chọn {selected.size}
                </span>
              )}
            </div>

            {safeItems.map((user) => {
              const id = String(user.userId);
              const isBlocked = user.status === UserStatus.BLOCKED;
              const isSelected = selected.has(id);

              return (
                <article
                  key={id}
                  className={`space-y-2.5 p-4 transition ${isSelected ? "bg-primary-light/20" : "hover:bg-surface-hover/40"
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleOne(id)}
                        disabled={isDeleting}
                        aria-label={`Chọn ${user.email}`}
                        className="size-4 cursor-pointer rounded accent-primary disabled:cursor-not-allowed"
                      />
                      <RoleText role={user.role} />
                    </div>
                    <span className="text-xs text-text-muted">
                      {formatDate(user.createdAt)}
                    </span>
                  </div>

                  <div className="pl-6.5">
                    <UserNameButton
                      user={user}
                      onView={onView}
                      className="block text-sm"
                    />
                    <p className="mt-0.5 truncate font-mono text-xs text-text-muted">
                      {user.email}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-surface-border/60 pt-2">
                    <StatusText isBlocked={isBlocked} />

                    <UserActionButtons
                      user={user}
                      isBlocked={isBlocked}
                      isUpdatingStatus={isUpdatingStatus}
                      isDeleting={isDeleting}
                      onView={onView}
                      onEditRole={onEditRole}
                      onToggleBlock={onToggleBlock}
                      onDelete={onDelete}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop: Bảng đầy đủ (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full table-fixed divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
                <tr>
                  <th className="w-12 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={onToggleAll}
                      disabled={isDeleting}
                      aria-label="Chọn tất cả người dùng"
                      className="size-4 cursor-pointer rounded accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </th>
                  <th className="w-[38%] px-4 py-3.5">Họ và tên / Email</th>
                  <th className="w-[15%] px-4 py-3.5">Vai trò</th>
                  <th className="w-[14%] px-4 py-3.5">Trạng thái</th>
                  <th className="w-[13%] px-4 py-3.5">Ngày tạo</th>
                  <th className="w-[156px] px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {safeItems.map((user) => {
                  const id = String(user.userId);
                  const isBlocked = user.status === UserStatus.BLOCKED;
                  const isSelected = selected.has(id);

                  return (
                    <tr
                      key={id}
                      className={`transition ${isSelected
                          ? "bg-primary-light/25"
                          : "hover:bg-surface-hover/60"
                        }`}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleOne(id)}
                          disabled={isDeleting}
                          aria-label={`Chọn ${user.email}`}
                          className="size-4 cursor-pointer rounded accent-primary disabled:cursor-not-allowed disabled:opacity-50"
                        />
                      </td>

                      <td className="px-4 py-3.5">
                        <UserNameButton
                          user={user}
                          onView={onView}
                          className="block"
                        />
                        <p
                          title={user.email}
                          className="mt-0.5 truncate font-mono text-xs text-text-muted"
                        >
                          {user.email}
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <RoleText role={user.role} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusText isBlocked={isBlocked} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-text-sub">
                        {formatDate(user.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <UserActionButtons
                          user={user}
                          isBlocked={isBlocked}
                          isUpdatingStatus={isUpdatingStatus}
                          isDeleting={isDeleting}
                          onView={onView}
                          onEditRole={onEditRole}
                          onToggleBlock={onToggleBlock}
                          onDelete={onDelete}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Footer phân trang */}
      <footer className="flex flex-col items-center justify-between gap-3 border-t border-surface-border bg-surface-bg px-4 py-3 text-xs text-text-sub sm:flex-row">
        <span>
          Trang <b className="text-text-main">{page}</b> /{" "}
          <b className="text-text-main">{displayTotalPages}</b> · Tổng{" "}
          <b className="text-text-main">{total}</b> tài khoản
        </span>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            Mỗi trang
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="cursor-pointer rounded-lg border border-surface-border bg-surface-card px-2 py-1.5 text-text-main outline-none focus:border-primary"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isLoading || page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Trước
            </button>
            <button
              type="button"
              disabled={isLoading || page >= displayTotalPages}
              onClick={() => onPageChange(page + 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sau <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}

export default UserTable;