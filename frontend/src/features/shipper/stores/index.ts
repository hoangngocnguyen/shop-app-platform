import { create } from 'zustand';
import { parseErrorMessage } from '@/lib/axios/parseError';
import { shipperApi } from '../api';
import { ShipperOrder, ShipperTab } from '../types';

export const SHIPPER_PAGE_SIZE = 10;

interface ShipperState {
  activeTab: ShipperTab;
  search: string;
  statusFilter: string;
  page: number;
  orders: ShipperOrder[];
  total: number;
  loading: boolean;
  error: string | null;
  submittingId: string | null;
  setActiveTab: (tab: ShipperTab) => void;
  setSearch: (q: string) => void;
  setStatusFilter: (status: string) => void;
  setPage: (page: number) => void;
  clearError: () => void;
  fetchOrders: () => Promise<void>;
  pickupOrder: (orderId: string) => Promise<void>;
  confirmDelivery: (orderId: string, file: File) => Promise<void>;
}

export const useShipperStore = create<ShipperState>((set, get) => ({
  activeTab: 'available',
  search: '',
  statusFilter: '',
  page: 1,
  orders: [],
  total: 0,
  loading: false,
  error: null,
  submittingId: null,

  setActiveTab: (activeTab) => {
    set({ activeTab, page: 1, statusFilter: '', error: null });
    void get().fetchOrders();
  },
  setSearch: (search) => set({ search, page: 1 }),
  setStatusFilter: (statusFilter) => {
    set({ statusFilter, page: 1, error: null });
    void get().fetchOrders();
  },
  setPage: (page) => {
    set({ page });
    void get().fetchOrders();
  },
  clearError: () => set({ error: null }),

  fetchOrders: async () => {
    const { activeTab, search, statusFilter, page } = get();
    set({ loading: true, error: null });
    try {
      const data =
        activeTab === 'available'
          ? await shipperApi.getAvailableOrders({ q: search, page, limit: SHIPPER_PAGE_SIZE })
          : await shipperApi.getMyOrders({
              status: statusFilter,
              page,
              limit: SHIPPER_PAGE_SIZE,
            });
      set({ orders: data.items, total: data.total });
    } catch (err) {
      set({
        orders: [],
        total: 0,
        error: parseErrorMessage(err, 'Không thể tải danh sách đơn hàng'),
      });
    } finally {
      set({ loading: false });
    }
  },

  pickupOrder: async (orderId) => {
    set({ submittingId: orderId, error: null });
    try {
      await shipperApi.pickupOrder(orderId);
      await get().fetchOrders();
    } finally {
      set({ submittingId: null });
    }
  },

  confirmDelivery: async (orderId, file) => {
    set({ submittingId: orderId, error: null });
    try {
      await shipperApi.confirmDelivery(orderId, file);
      await get().fetchOrders();
    } finally {
      set({ submittingId: null });
    }
  },
}));
