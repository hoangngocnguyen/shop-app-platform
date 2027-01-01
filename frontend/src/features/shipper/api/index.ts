import api from '@/lib/axios/client';
import { parseErrorMessage } from '@/lib/axios/parseError';
import {
  PaginatedShipperOrders,
  ReportDeliveryFailurePayload,
  ShipperOrder,
  ShipperStats,
} from '../types';
import type { ShipperAreaInput } from '@/features/admin/user/types';

function normalizeOrderSearchQuery(query?: string): string | undefined {
  const trimmed = query?.trim();
  return trimmed ? trimmed.replace(/^#\s*(?=OD)/i, '') : undefined;
}

export const shipperApi = {
  requestAreaChange: async (areas: ShipperAreaInput[]): Promise<void> => {
    await api.put('/shipper/orders/areas/request', { areas });
  },

  getStats: async (): Promise<ShipperStats> => {
    try {
      const response = await api.get<ShipperStats>('/shipper/orders/stats');
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Không thể tải thống kê giao hàng'));
    }
  },

  getAvailableOrders: async (params: {
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedShipperOrders> => {
    try {
      const q = normalizeOrderSearchQuery(params.q);
      const response = await api.get<PaginatedShipperOrders>('/shipper/orders/available', {
        params: {
          ...(q ? { q } : {}),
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
    q?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedShipperOrders> => {
    try {
      const q = normalizeOrderSearchQuery(params.q);
      const response = await api.get<PaginatedShipperOrders>('/shipper/orders/my', {
        params: {
          ...(params.status ? { status: params.status } : {}),
          ...(q ? { q } : {}),
          page: params.page || 1,
          limit: params.limit || 10,
        },
      });
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Không thể tải đơn giao hàng của bạn'));
    }
  },

  confirmDelivery: async (
    orderId: string,
    proofImage: File,
    note?: string
  ): Promise<ShipperOrder> => {
    try {
      const formData = new FormData();
      formData.append('proof_image', proofImage);
      if (note?.trim()) {
        formData.append('note', note.trim());
      }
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

  reportDeliveryFailure: async (
    orderId: string,
    payload: ReportDeliveryFailurePayload
  ): Promise<ShipperOrder> => {
    try {
      const formData = new FormData();
      formData.append('reason_code', payload.reason_code);
      if (payload.note?.trim()) {
        formData.append('note', payload.note.trim());
      }
      if (payload.proofImage) {
        formData.append('proof_image', payload.proofImage);
      }
      const response = await api.post<ShipperOrder>(
        `/shipper/orders/${encodeURIComponent(orderId)}/fail`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      return response.data;
    } catch (err) {
      throw new Error(parseErrorMessage(err, 'Không thể báo cáo giao thất bại'));
    }
  },
};
