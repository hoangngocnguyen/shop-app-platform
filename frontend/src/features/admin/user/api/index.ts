import api from "@/lib/axios/client";
import type {
  AdminUserQueryParams,
  UserListResponse,
  UserDetailResponse,
  UserBlockForm,
  UserRoleUpdateForm,
  UserStatsResponse,
  UserDetailStatisticsResponse,
  UserStatisticsQueryParams,
  ShipperAreaItem,
  ShipperAreaInput,
  ShipperAreaChangeRequest,
} from "../types";

const ENDPOINT = "/admin/users";

export const adminUserApi = {
  getPendingShipperAreaRequests: async (): Promise<ShipperAreaChangeRequest[]> => {
    const response = await api.get<ShipperAreaChangeRequest[]>(`${ENDPOINT}/areas/pending`);
    return response.data;
  },

  approveShipperAreaRequest: async (
    requestId: number,
  ): Promise<ShipperAreaItem[]> => {
    const response = await api.post<ShipperAreaItem[]>(
      `${ENDPOINT}/areas/requests/${requestId}/approve`,
    );
    return response.data;
  },

  /** 1. Lấy danh sách người dùng (GET /admin/users) */
  getUsers: async (params?: AdminUserQueryParams): Promise<UserListResponse> => {
    const response = await api.get<UserListResponse>(ENDPOINT, { params });
    return response.data;
  },

  /** 2. Xem chi tiết người dùng (GET /admin/users/{userId}) */
  getUserById: async (userId: string | number): Promise<UserDetailResponse> => {
    const response = await api.get<UserDetailResponse>(`${ENDPOINT}/${userId}`);
    return response.data;
  },

  /** 3. Lấy thống kê chi tiết & lịch sử đơn hàng (GET /admin/users/{userId}/statistics) */
  getUserStatistics: async (
    userId: string | number,
    params?: UserStatisticsQueryParams,
  ): Promise<UserDetailStatisticsResponse> => {
    const response = await api.get<UserDetailStatisticsResponse>(
      `${ENDPOINT}/${userId}/statistics`,
      { params },
    );
    return response.data;
  },

  getUserStats: async (): Promise<UserStatsResponse> => {
    const response = await api.get<UserStatsResponse>(`${ENDPOINT}/stats`);
    return response.data;
  },

  deleteUser: async (userId: string | number): Promise<void> => {
    await api.delete(`${ENDPOINT}/${userId}`);
  },

  blockUser: async (
    userId: string | number,
    form: UserBlockForm,
  ): Promise<UserDetailResponse> => {
    const response = await api.patch<UserDetailResponse>(`${ENDPOINT}/${userId}/block`, form);
    return response.data;
  },

  updateUserRole: async (
    userId: string | number,
    form: UserRoleUpdateForm,
  ): Promise<UserDetailResponse> => {
    const response = await api.patch<UserDetailResponse>(`${ENDPOINT}/${userId}/role`, form);
    return response.data;
  },

  /** Lấy danh sách khu vực phụ trách của shipper */
  getShipperAreas: async (userId: string | number): Promise<ShipperAreaItem[]> => {
    const response = await api.get<ShipperAreaItem[]>(`${ENDPOINT}/${userId}/areas`);
    return response.data;
  },

  /** Cập nhật toàn bộ danh sách khu vực phụ trách của shipper */
  updateShipperAreas: async (
    userId: string | number,
    areas: ShipperAreaInput[],
  ): Promise<ShipperAreaItem[]> => {
    const response = await api.put<ShipperAreaItem[]>(`${ENDPOINT}/${userId}/areas`, { areas });
    return response.data;
  },

  /** Gỡ một khu vực phụ trách của shipper */
  deleteShipperArea: async (userId: string | number, areaId: number): Promise<void> => {
    await api.delete(`${ENDPOINT}/${userId}/areas/${areaId}`);
  },
};