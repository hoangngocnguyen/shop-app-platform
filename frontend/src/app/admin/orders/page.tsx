"use client";

import React, { useEffect, useState } from "react";
import {
  OrderStats,
  OrderFilters,
  OrderTable,
  OrderBulkToolbar,
  OrderDetailModal,
  OrderCancelModal,
} from "@/features/admin/order/components";
import { useAdminOrderStore } from "@/features/admin/order/stores";
import type {
  AdminOrderSortBy,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/features/admin/order/types";

export default function AdminOrdersPage() {
  const {
    fetchOrders,
    fetchStatistics,
    fetchCancellationReasons,
    fetchOrderDetail,
    selectedStatus,
    selectedPaymentMethod,
    selectedPaymentStatus,
    searchQuery,
    sortBy,
    page,
  } = useAdminOrderStore();

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const updates: Record<string, unknown> = {};

    const statusParam = params.get("status");
    if (statusParam)
      updates.selectedStatus = statusParam as OrderStatus | "ALL";

    const methodParam = params.get("payment_method");
    if (methodParam)
      updates.selectedPaymentMethod = methodParam as PaymentMethod | "ALL";

    const paymentStatusParam = params.get("payment_status");
    if (paymentStatusParam)
      updates.selectedPaymentStatus = paymentStatusParam as
        | PaymentStatus
        | "ALL";

    const searchParam = params.get("search");
    if (searchParam) updates.searchQuery = searchParam;

    const pageParam = Number(params.get("page"));
    if (pageParam && pageParam > 0) updates.page = pageParam;

    const sortParam = params.get("sort_by");
    if (sortParam) updates.sortBy = sortParam as AdminOrderSortBy;

    if (Object.keys(updates).length > 0) {
      useAdminOrderStore.setState(updates);
    }

    fetchOrders();
    fetchStatistics();
    fetchCancellationReasons();
  }, [fetchOrders, fetchStatistics, fetchCancellationReasons]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams();
    if (page > 1) params.set("page", String(page));
    if (selectedStatus !== "ALL") params.set("status", selectedStatus);
    if (selectedPaymentMethod !== "ALL")
      params.set("payment_method", selectedPaymentMethod);
    if (selectedPaymentStatus !== "ALL")
      params.set("payment_status", selectedPaymentStatus);
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (sortBy !== "order_date_desc") params.set("sort_by", sortBy);

    const queryString = params.toString();
    const newUrl = queryString
      ? `${window.location.pathname}?${queryString}`
      : window.location.pathname;

    window.history.replaceState(null, "", newUrl);
  }, [
    selectedStatus,
    selectedPaymentMethod,
    selectedPaymentStatus,
    searchQuery,
    sortBy,
    page,
  ]);

  const handleViewDetail = (orderId: string) => {
    fetchOrderDetail(orderId);
    setIsDetailModalOpen(true);
  };

  const handleOpenCancel = (orderId: string) => {
    setCancelOrderId(orderId);
    setIsCancelModalOpen(true);
  };

  return (
    <div className="w-full space-y-4 pb-12">
      {/* Thanh trạng thái */}
      <OrderStats />

      {/* Bộ lọc tìm kiếm */}
      <OrderFilters />

      {/* Bảng đơn hàng */}
      <OrderTable
        onViewDetail={handleViewDetail}
        onCancelOrder={handleOpenCancel}
      />

      {/* Thanh thao tác hàng loạt */}
      <OrderBulkToolbar />

      {/* Modal chi tiết đơn hàng */}
      <OrderDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        onOpenCancelModal={(orderId) => {
          setIsDetailModalOpen(false);
          handleOpenCancel(orderId);
        }}
      />

      {/* Modal hủy đơn hàng */}
      <OrderCancelModal
        isOpen={isCancelModalOpen}
        orderId={cancelOrderId}
        onClose={() => {
          setIsCancelModalOpen(false);
          setCancelOrderId(null);
        }}
      />
    </div>
  );
}