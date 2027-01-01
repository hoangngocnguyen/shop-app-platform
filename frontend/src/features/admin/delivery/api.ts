import api from "@/lib/axios/client";
import type { AdminDeliveryOrder, AdminDeliveryShipper, PendingAreaRequest } from "./types";

export const adminDeliveryApi = {
  getOrders: async (params: {
    status: "PROCESSING" | "SHIPPING" | "DELIVERED";
    shipper_id?: string;
    province_code?: string;
    ward_code?: string;
  }): Promise<AdminDeliveryOrder[]> => {
    const response = await api.get<{ items: AdminDeliveryOrder[] }>(
      "/admin/orders",
      { params: { order_status: params.status, page: 1, page_size: 100, shipper_id: params.shipper_id, province_code: params.province_code, ward_code: params.ward_code } },
    );
    return response.data.items;
  },

  getShippers: async (): Promise<AdminDeliveryShipper[]> => {
    const response = await api.get<AdminDeliveryShipper[]>("/admin/users/shippers");
    return response.data;
  },
  setShipperReceiving: async (userId: string, blocked: boolean, reason: string) =>
    api.patch(`/admin/users/${userId}/block`, { isBlocked: blocked, reason }),
  rejectAreaRequest: async (requestId: number) =>
    api.post(`/admin/users/areas/requests/${requestId}/reject`),
  approveAreaRequest: async (requestId: number) =>
    api.post(`/admin/users/areas/requests/${requestId}/approve`),
  getPendingAreaRequests: async (): Promise<PendingAreaRequest[]> => {
    const response = await api.get<PendingAreaRequest[]>("/admin/users/areas/pending");
    return response.data;
  },
};
