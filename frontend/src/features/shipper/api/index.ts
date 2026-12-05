import api from '@/lib/axios/client';
import { parseErrorMessage } from '@/lib/axios/parseError';
import { PaginatedShipperOrders, ShipperOrder } from '../types';

export const shipperApi = {
  getAvailableOrders: async (params: {
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedShipperOrders> => {
    try {
      const response = await api.get<PaginatedShipperOrders>('/shipper/orders/available', {
        params: {
          ...(params.q ? { q: params.q } : {}),
          page: params.page || 1,
          limit: params.limit || 10,
        },
      });
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Không thể tải danh sách đơn chờ giao'));
    }
  },

  pickupOrder: async (orderId: string): Promise<ShipperOrder> => {
    try {
      const response = await api.post<ShipperOrder>(
        `/shipper/orders/${encodeURIComponent(orderId)}/pickup`
      );
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Không thể nhận đơn giao hàng'));
    }
  },

  getMyOrders: async (params: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedShipperOrders> => {
    try {
      const response = await api.get<PaginatedShipperOrders>('/shipper/orders/my', {
        params: {
          ...(params.status ? { status: params.status } : {}),
          page: params.page || 1,
          limit: params.limit || 10,
        },
      });
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Không thể tải đơn giao hàng của bạn'));
    }
  },

  confirmDelivery: async (orderId: string, proofImage: File): Promise<ShipperOrder> => {
    try {
      const formData = new FormData();
      formData.append('proof_image', proofImage);
      const response = await api.post<ShipperOrder>(
        `/shipper/orders/${encodeURIComponent(orderId)}/deliver`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Xác nhận giao thất bại'));
    }
  },
};
