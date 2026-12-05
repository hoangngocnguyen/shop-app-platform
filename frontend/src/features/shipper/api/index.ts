import api from "@/lib/axios/client";
import type { ShipperOrder, ShipperOrdersPage, ShipperOrderStatus } from "../types";

interface OrderQuery {
  page: number;
  page_size: number;
  search?: string;
  status?: ShipperOrderStatus;
}

export const shipperOrderApi = {
  getAvailable: async (params: OrderQuery): Promise<ShipperOrdersPage> => {
    const response = await api.get<ShipperOrdersPage>("/shipper/orders/available", {
      params,
    });
    return response.data;
  },

  getMine: async (params: OrderQuery): Promise<ShipperOrdersPage> => {
    const response = await api.get<ShipperOrdersPage>("/shipper/orders/my", {
      params,
    });
    return response.data;
  },

  pickup: async (orderId: string): Promise<ShipperOrder> => {
    const response = await api.post<ShipperOrder>(
      `/shipper/orders/${encodeURIComponent(orderId)}/pickup`,
    );
    return response.data;
  },

  deliver: async (orderId: string): Promise<ShipperOrder> => {
    const response = await api.post<ShipperOrder>(
      `/shipper/orders/${encodeURIComponent(orderId)}/deliver`,
    );
    return response.data;
  },
};
