"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  MoreVertical,
  XCircle,
} from "lucide-react";
import { ORDER_STATUS } from "@/features/orders/types";
import type { AdminOrderSummary } from "../types";

export interface OrderRowActionsProps {
  order: AdminOrderSummary;
  openUpward: boolean;
  isActionLoading: boolean;
  onViewDetail: (orderId: string) => void;
  onConfirm: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
}

export const OrderRowActions: React.FC<OrderRowActionsProps> = ({
  order,
  openUpward,
  isActionLoading,
  onViewDetail,
  onConfirm,
  onCancelOrder,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const canCancel =
    order.status !== ORDER_STATUS.DELIVERED &&
    order.status !== ORDER_STATUS.COMPLETED &&
    order.status !== ORDER_STATUS.CANCELLED;

  return (
    <div ref={menuRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Thao tác đơn ${order.order_id}`}
        aria-expanded={open}
        className={`inline-flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors ${
          open
            ? "bg-surface-hover text-text-main"
            : "text-text-sub hover:bg-surface-hover hover:text-text-main"
        }`}
      >
        <MoreVertical className="size-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          className={`absolute right-0 z-30 w-48 rounded-xl border border-surface-border bg-surface-card p-1.5 shadow-lg ${
            openUpward ? "bottom-full mb-1" : "top-full mt-1"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onViewDetail(order.order_id);
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-text-main transition-colors hover:bg-surface-hover"
          >
            <Eye className="size-3.5 text-text-sub" aria-hidden="true" />
            <span>Xem chi tiết</span>
          </button>

          {order.status === ORDER_STATUS.PENDING && (
            <button
              type="button"
              disabled={isActionLoading}
              onClick={() => {
                setOpen(false);
                onConfirm(order.order_id);
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-status-info transition-colors hover:bg-status-info-bg disabled:opacity-50"
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
              <span>Xác nhận đơn</span>
            </button>
          )}

          {canCancel && (
            <>
              <div className="my-1 border-t border-surface-border" />
              <button
                type="button"
                disabled={isActionLoading}
                onClick={() => {
                  setOpen(false);
                  onCancelOrder(order.order_id);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-status-error transition-colors hover:bg-status-error-bg disabled:opacity-50"
              >
                <XCircle className="size-3.5" aria-hidden="true" />
                <span>Hủy đơn hàng</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
