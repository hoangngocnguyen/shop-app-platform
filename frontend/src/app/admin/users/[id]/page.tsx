"use client";

import React, { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "@/common/stores/useToastStore";

import { adminUserApi } from "@/features/admin/user/api";
import {
  UserDetailResponse,
  UserDetailStatisticsResponse,
  UserRole,
  UserStatus,
} from "@/features/admin/user/types";
import { parseErrorMessage } from "@/lib/axios/parseError";

import { UserAddressListModal } from "@/features/admin/user/components/UserAddressListModal";
import { UserOrderHistoryTable } from "@/features/admin/user/components/UserOrderHistoryTable";
import { UserProfileCard } from "@/features/admin/user/components/UserProfileCard";
import { UserRoleModal } from "@/features/admin/user/components/UserRoleModal";
import { UserStatCards } from "@/features/admin/user/components/UserStatCards";
import { ShipperAreasCard } from "@/features/admin/user/components/ShipperAreasCard";
import { PendingShipperAreasCard } from "@/features/admin/user/components/PendingShipperAreasCard";
import { OrderCancelModal, OrderDetailModal, useAdminOrderStore } from "@/features/admin";

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const userId = resolvedParams.id;
  const router = useRouter();

  const [data, setData] = useState<UserDetailStatisticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal States
  const [isEditingRole, setIsEditingRole] = useState(false);
  const [isSubmittingRole, setIsSubmittingRole] = useState(false);
  const [isViewingAddresses, setIsViewingAddresses] = useState(false);

  // Order Detail & Cancel Modal States
  const [detailOrderOpen, setDetailOrderOpen] = useState(false);
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null);
  const { fetchOrderDetail, clearSelectedOrder } = useAdminOrderStore();

  // Filter & Pagination States
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const statisticsRequestId = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== search) {
        setSearch(trimmed);
        setPage(1);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const fetchStatistics = useCallback(async () => {
    const requestId = ++statisticsRequestId.current;
    setIsLoading(true);
    setError(null);
    try {
      const res = await adminUserApi.getUserStatistics(userId, {
        page,
        page_size: 10,
        status: statusFilter || undefined,
        search: search || undefined,
      });
      if (requestId === statisticsRequestId.current) setData(res);
    } catch (err) {
      if (requestId === statisticsRequestId.current) {
        setError(parseErrorMessage(err, "Không thể tải thông tin chi tiết người dùng"));
      }
    } finally {
      if (requestId === statisticsRequestId.current) setIsLoading(false);
    }
  }, [page, search, statusFilter, userId]);

  useEffect(() => {
    let isActive = true;
    void Promise.resolve().then(() => {
      if (isActive) return fetchStatistics();
    });
    return () => {
      isActive = false;
      statisticsRequestId.current += 1;
    };
  }, [fetchStatistics]);

  const handleOpenOrderDetail = (orderId: string) => {
    setDetailOrderOpen(true);
    void fetchOrderDetail(orderId);
  };

  const handleCloseOrderDetail = () => {
    setDetailOrderOpen(false);
    clearSelectedOrder();
    void fetchStatistics();
  };

  const handleRoleConfirm = async (role: UserRole) => {
    setIsSubmittingRole(true);
    try {
      await adminUserApi.updateUserRole(userId, { role });
      toast.success("Cập nhật vai trò người dùng thành công");
      setIsEditingRole(false);
      setData((prev) => (prev ? { ...prev, role } : prev));
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể cập nhật vai trò người dùng"));
    } finally {
      setIsSubmittingRole(false);
    }
  };

  const userForModal: UserDetailResponse | null = data
    ? ({
        userId: data.user_id,
        fullName: data.full_name,
        email: data.email,
        phone: data.phone,
        role: data.role as UserRole,
        status: data.status as UserStatus,
        createdAt: data.created_at,
      } as UserDetailResponse)
    : null;

  return (
    <div className="w-full space-y-5 text-text-main antialiased animate-in fade-in duration-300">
      <button
        type="button"
        onClick={() => router.push("/admin/users")}
        className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-text-sub transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-4" /> Quay lại danh sách người dùng
      </button>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-status-error/20 bg-status-error-bg px-4 py-3 text-sm text-status-error"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchStatistics()}
            className="cursor-pointer text-xs font-bold underline underline-offset-2"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Khối Thông tin cá nhân & Thống kê */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <UserProfileCard
          data={data}
          isLoading={isLoading}
          onEditRole={() => setIsEditingRole(true)}
          onViewAllAddresses={() => setIsViewingAddresses(true)}
        />
        <UserStatCards
          totalOrders={data?.total_orders ?? 0}
          totalSpent={data?.total_spent ?? 0}
          isLoading={isLoading}
        />
      </div>

      {/* Phân tuyến khu vực giao hàng dành riêng cho Shipper */}
      {data?.role === UserRole.SHIPPER && <ShipperAreasCard userId={userId} />}
      {data?.role === UserRole.SHIPPER && <PendingShipperAreasCard />}

      {/* Khối Bảng Lịch sử Đơn hàng */}
      <UserOrderHistoryTable
        orders={data?.orders}
        isLoading={isLoading}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        statusFilter={statusFilter}
        onStatusFilterChange={(val: string) => {
          setStatusFilter(val);
          setPage(1);
        }}
        page={page}
        onPageChange={setPage}
        onViewOrder={handleOpenOrderDetail}
      />

      {/* Modal Chi Tiết Đơn Hàng */}
      <OrderDetailModal
        isOpen={detailOrderOpen}
        onClose={handleCloseOrderDetail}
        onOpenCancelModal={(orderId) => setCancelOrderId(orderId)}
      />

      {/* Modal Hủy Đơn Hàng (nếu hủy từ bên trong OrderDetailModal) */}
      {cancelOrderId && (
        <OrderCancelModal
          isOpen={Boolean(cancelOrderId)}
          orderId={cancelOrderId}
          onClose={() => {
            setCancelOrderId(null);
            void fetchStatistics();
          }}
        />
      )}

      {/* Modal Sửa Vai Trò */}
      {isEditingRole && userForModal && (
        <UserRoleModal
          user={userForModal}
          isSubmitting={isSubmittingRole}
          onConfirm={handleRoleConfirm}
          onClose={() => setIsEditingRole(false)}
        />
      )}

      {/* Modal Xem Tất Cả Địa Chỉ Giao Hàng */}
      {isViewingAddresses && data && (
        <UserAddressListModal
          addresses={data.shipping_addresses || []}
          userName={data.full_name}
          onClose={() => setIsViewingAddresses(false)}
        />
      )}
    </div>
  );
}