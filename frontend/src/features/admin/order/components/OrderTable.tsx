"use client";

import React from "react";
import { Package } from "lucide-react";
import { Pagination } from "@/components/ui/Pagination";
import { useAdminOrderStore } from "../stores";
import { OrderDesktopTable } from "./OrderDesktopTable";
import { OrderMobileList } from "./OrderMobileList";

interface OrderTableProps {
  onViewDetail: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
}

export const OrderTable: React.FC<OrderTableProps> = ({
  onViewDetail,
  onCancelOrder,
}) => {
  const {
    orders,
    isLoading,
    total,
    page,
    pageSize,
    totalPages,
    selectedOrderIds,
    toggleSelectOrder,
    selectAllCurrentPage,
    setPage,
    setPageSize,
    confirmOrders,
    startShippingOrders,
    completeDeliveryOrders,
    isActionLoading,
  } = useAdminOrderStore();

  const isAllSelected =
    orders.length > 0 &&
    orders.every((order) => selectedOrderIds.includes(order.order_id));

  const sharedListProps = {
    orders,
    isLoading,
    isActionLoading,
    selectedOrderIds,
    isAllSelected,
    onSelectAll: selectAllCurrentPage,
    onToggleSelect: toggleSelectOrder,
    onViewDetail,
    onConfirm: (id: string) => confirmOrders([id]),
    onStartShipping: (id: string) => startShippingOrders([id]),
    onCompleteDelivery: (id: string) => completeDeliveryOrders([id]),
    onCancelOrder,
  };

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-surface-border bg-surface-card">
      <OrderMobileList {...sharedListProps} />
      <OrderDesktopTable {...sharedListProps} />

      {!isLoading && orders.length === 0 && (
        <div className="py-12 text-center">
          <Package
            className="mx-auto mb-2 size-8 text-text-muted"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-text-main">
            Không tìm thấy đơn hàng nào
          </p>
          <p className="mt-1 text-xs text-text-sub">
            Thử thay đổi từ khóa hoặc bộ lọc đang chọn.
          </p>
        </div>
      )}

      <Pagination
        currentPage={page}
        pageSize={pageSize}
        totalItems={total}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        itemLabel="đơn hàng"
        isLoading={isLoading}
      />
    </div>
  );
};
