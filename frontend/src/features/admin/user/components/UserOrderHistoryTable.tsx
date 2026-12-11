"use client";

import React from "react";
import { ArrowLeft, ArrowRight, Eye, Package, Search } from "lucide-react";
import { UserOrdersPaginated } from "../types";
import {
  formatMoney,
  getStatusLabel,
  ORDER_STATUS_OPTIONS,
} from "@/features/orders/utils/orderStatus";

interface UserOrderHistoryTableProps {
  orders?: UserOrdersPaginated;
  isLoading: boolean;
  searchInput: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  onViewOrder: (orderId: string) => void;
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

function OrderStatusText({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const isCompleted = normalized === "DELIVERED" || normalized === "COMPLETED";
  const isCancelled =
    normalized === "CANCELLED" || normalized === "FAILED" || normalized === "RETURNED";

  const textClass = isCompleted
    ? "text-primary-hover"
    : isCancelled
      ? "text-status-error"
      : "text-accent-hover";

  const dotClass = isCompleted
    ? "bg-status-success"
    : isCancelled
      ? "bg-status-error"
      : "bg-status-warning";

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textClass}`}>
      <span className={`size-1.5 rounded-full ${dotClass}`} />
      {getStatusLabel(status)}
    </span>
  );
}

export function UserOrderHistoryTable({
  orders,
  isLoading,
  searchInput,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  page,
  onPageChange,
  onViewOrder,
}: UserOrderHistoryTableProps) {
  const items = orders?.items ?? [];
  const total = orders?.total ?? 0;
  const currentPage = orders?.page ?? page;
  const totalPages = Math.max(1, orders?.total_pages ?? 1);
  const isInitialLoading = isLoading && items.length === 0;
  const isEmpty = !isLoading && items.length === 0;

  return (
    <section className="w-full overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs">
      {/* Header + Cụm Filter gộp gọn 1 thanh */}
      <div className="flex flex-col gap-3 border-b border-surface-border px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-text-main">Lịch sử đơn hàng</h3>
          <span className="rounded-full bg-surface-bg px-2.5 py-0.5 text-xs font-semibold text-text-sub">
            {total}
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Tìm mã đơn, người nhận..."
              value={searchInput}
              onChange={(e) => onSearchChange(e.target.value)}
              aria-label="Tìm kiếm lịch sử đơn hàng"
              className="h-9 w-full rounded-xl border border-surface-border bg-surface-bg/70 pl-9 pr-3 text-sm text-text-main placeholder:text-text-muted outline-none transition-colors focus:border-primary focus:bg-surface-card"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            aria-label="Lọc theo trạng thái đơn hàng"
            className="h-9 w-full cursor-pointer rounded-xl border border-surface-border bg-surface-bg/70 px-3 text-sm text-text-main outline-none transition-colors focus:border-primary focus:bg-surface-card sm:w-44"
          >
            <option value="">Tất cả trạng thái</option>
            {ORDER_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {getStatusLabel(status)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Nội dung bảng */}
      {isInitialLoading ? (
        <div className="px-4 py-12 text-center text-sm text-text-sub">
          Đang tải lịch sử đơn hàng...
        </div>
      ) : isEmpty ? (
        <div className="px-4 py-12 text-center text-sm">
          <Package className="mx-auto mb-2 size-8 text-text-muted" aria-hidden="true" />
          <p className="font-medium text-text-sub">
            {searchInput || statusFilter
              ? "Không tìm thấy đơn hàng phù hợp"
              : "Người dùng chưa có đơn hàng nào"}
          </p>
        </div>
      ) : (
        <div
          className={
            isLoading ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"
          }
        >
          {/* Mobile: Danh sách Card (< md) */}
          <div className="divide-y divide-surface-border md:hidden">
            {items.map((order) => (
              <article
                key={order.order_id}
                onClick={() => onViewOrder(order.order_id)}
                className="cursor-pointer space-y-2 p-4 transition hover:bg-surface-hover/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-primary">
                    #{order.order_id}
                  </span>
                  <span className="text-xs text-text-muted">
                    {formatDate(order.created_at)}
                  </span>
                </div>

                <p className="truncate text-sm font-medium text-text-main">
                  {order.recipient_name || "Không có tên người nhận"}
                </p>

                <div className="flex items-center justify-between gap-2 border-t border-surface-border/60 pt-2">
                  <OrderStatusText status={order.status} />
                  <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                    {formatMoney(order.total_amount)}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop: Bảng đầy đủ (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full table-fixed divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
                <tr>
                  <th className="w-[19%] px-5 py-3.5">Mã đơn hàng</th>
                  <th className="w-[26%] px-4 py-3.5">Người nhận</th>
                  <th className="w-[17%] px-4 py-3.5">Tổng tiền</th>
                  <th className="w-[17%] px-4 py-3.5">Trạng thái</th>
                  <th className="w-[13%] px-4 py-3.5">Ngày đặt</th>
                  <th className="w-[8%] px-5 py-3.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {items.map((order) => (
                  <tr
                    key={order.order_id}
                    onClick={() => onViewOrder(order.order_id)}
                    className="group cursor-pointer transition hover:bg-surface-hover/60"
                  >
                    <td className="truncate px-5 py-3.5 font-mono text-xs font-semibold text-primary group-hover:underline">
                      #{order.order_id}
                    </td>
                    <td className="truncate px-4 py-3.5 font-medium text-text-main">
                      {order.recipient_name || "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-bold text-rose-600 dark:text-rose-400">
                      {formatMoney(order.total_amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <OrderStatusText status={order.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-text-sub">
                      {formatDate(order.created_at)}
                    </td>
                    <td
                      className="whitespace-nowrap px-5 py-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onViewOrder(order.order_id)}
                        title="Xem chi tiết đơn hàng"
                        aria-label={`Xem chi tiết đơn hàng ${order.order_id}`}
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-text-sub transition hover:bg-surface-hover hover:text-primary"
                      >
                        <Eye className="size-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer phân trang */}
      <footer className="flex flex-col items-center justify-between gap-3 border-t border-surface-border bg-surface-bg px-4 py-3 text-xs text-text-sub sm:flex-row sm:px-5">
        <span>
          Trang <b className="text-text-main">{currentPage}</b> /{" "}
          <b className="text-text-main">{totalPages}</b> · Tổng{" "}
          <b className="text-text-main">{total}</b> đơn hàng
        </span>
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
            disabled={isLoading || page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sau <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </footer>
    </section>
  );
}