import { create } from 'zustand';
import { toast } from '@/common/stores/useToastStore';
import { useAuthStore } from '@/features/auth/stores/useAuthStore';
import { parseErrorMessage } from '@/lib/axios/parseError';
import { shipperApi } from '../api';
import {
  ReportDeliveryFailurePayload,
  ShipperOrder,
  ShipperStats,
  ShipperTab,
} from '../types';

export const SHIPPER_PAGE_SIZE = 10;

const DEFAULT_STATS: ShipperStats = {
  shipping_count: 0,
  delivered_today_count: 0,
  cod_collected_today: 0,
};

interface ShipperState {
  activeTab: ShipperTab;
  search: string;
  mySearch: string;
  statusFilter: string;
  page: number;
  orders: ShipperOrder[];
  total: number;
  stats: ShipperStats;
  statsLoading: boolean;
  loading: boolean;
  error: string | null;
  submittingId: string | null;
  setActiveTab: (tab: ShipperTab) => void;
  setSearch: (q: string) => void;
  setMySearch: (q: string) => void;
  setStatusFilter: (status: string) => void;
  setPage: (page: number) => void;
  clearError: () => void;
  fetchStats: () => Promise<void>;
  fetchOrders: () => Promise<void>;
  refreshAll: () => Promise<void>;
  pickupOrder: (orderId: string) => Promise<ShipperOrder>;
  confirmDelivery: (orderId: string, file: File, note?: string) => Promise<ShipperOrder>;
  reportDeliveryFailure: (
    orderId: string,
    payload: ReportDeliveryFailurePayload
  ) => Promise<ShipperOrder>;
}

export const useShipperStore = create<ShipperState>((set, get) => ({
  activeTab: 'available',
  search: '',
  mySearch: '',
  statusFilter: '',
  page: 1,
  orders: [],
  total: 0,
  stats: DEFAULT_STATS,
  statsLoading: false,
  loading: false,
  error: null,
  submittingId: null,

  setActiveTab: (activeTab) => {
    set({ activeTab, page: 1, statusFilter: '', error: null });
    void get().fetchOrders();
  },
  setSearch: (search) => set({ search, page: 1 }),
  setMySearch: (mySearch) => set({ mySearch, page: 1 }),
  setStatusFilter: (statusFilter) => {
    set({ statusFilter, page: 1, error: null });
    void get().fetchOrders();
  },
  setPage: (page) => {
    set({ page });
    void get().fetchOrders();
  },
  clearError: () => set({ error: null }),

  fetchStats: async () => {
    set({ statsLoading: true });
    try {
      const stats = await shipperApi.getStats();
      set({
        stats: {
          shipping_count: stats?.shipping_count ?? 0,
          delivered_today_count: stats?.delivered_today_count ?? 0,
          cod_collected_today: stats?.cod_collected_today ?? 0,
        },
      });
    } catch {
      // Giữ nguyên stats gần nhất nếu lỗi tạm thời
    } finally {
      set({ statsLoading: false });
    }
  },

  fetchOrders: async () => {
    const { activeTab, search, mySearch, statusFilter, page } = get();
    set({ loading: true, error: null });
    try {
      const data =
        activeTab === 'available'
          ? await shipperApi.getAvailableOrders({
              q: search,
              page,
              limit: SHIPPER_PAGE_SIZE,
            })
          : await shipperApi.getMyOrders({
              status: statusFilter,
              q: mySearch,
              page,
              limit: SHIPPER_PAGE_SIZE,
            });
      const safeOrders = Array.isArray(data?.items)
        ? data.items.map((item) => ({
            ...item,
            items: Array.isArray(item.items) ? item.items : [],
            total_items: item.total_items ?? 0,
            failed_delivery_count: item.failed_delivery_count ?? 0,
          }))
        : [];
      set({ orders: safeOrders, total: data?.total ?? 0 });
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

  refreshAll: async () => {
    const roleCode = useAuthStore.getState().user?.role?.code?.toUpperCase() ?? '';
    await Promise.all([
      roleCode === 'SHIPPER' ? get().fetchStats() : Promise.resolve(),
      get().fetchOrders(),
    ]);
  },

  pickupOrder: async (orderId) => {
    set({ submittingId: orderId, error: null });
    try {
      const updated = await shipperApi.pickupOrder(orderId);
      toast.success(
        `Đã nhận đơn #${updated.order_code}. Đơn đã chuyển sang mục Đơn của tôi.`,
        'Nhận đơn thành công'
      );
      await Promise.all([get().fetchOrders(), get().fetchStats()]);
      return updated;
    } catch (err) {
      const message = parseErrorMessage(err, 'Không thể nhận đơn giao hàng');
      toast.error(message, 'Không thể nhận đơn');
      await get().fetchOrders();
      throw err;
    } finally {
      set({ submittingId: null });
    }
  },

  confirmDelivery: async (orderId, file, note) => {
    set({ submittingId: orderId, error: null });
    try {
      const updated = await shipperApi.confirmDelivery(orderId, file, note);
      const codCollectionMessage =
        updated.payment_method?.toUpperCase() === 'COD' ? ' và đã thu tiền COD' : '';
      toast.success(
        `Đơn #${updated.order_code} đã giao thành công${codCollectionMessage}, kèm ảnh minh chứng.`,
        'Giao hàng thành công'
      );
      await Promise.all([get().fetchOrders(), get().fetchStats()]);
      return updated;
    } catch (err) {
      const message = parseErrorMessage(err, 'Xác nhận giao thất bại');
      toast.error(message, 'Lỗi xác nhận giao');
      throw err;
    } finally {
      set({ submittingId: null });
    }
  },

  reportDeliveryFailure: async (orderId, payload) => {
    set({ submittingId: orderId, error: null });
    try {
      const updated = await shipperApi.reportDeliveryFailure(orderId, payload);
      if (updated.status === 'RETURNED') {
        toast.warning(
          `Đơn #${updated.order_code} đã thất bại 3 lần và chuyển sang trạng thái Hoàn trả.`,
          'Chuyển hoàn đơn hàng'
        );
      } else {
        toast.info(
          `Đơn #${updated.order_code} (lần ${updated.failed_delivery_count}/3) đã được trả về danh sách chờ giao lại.`,
          'Đã báo giao thất bại'
        );
      }
      await Promise.all([get().fetchOrders(), get().fetchStats()]);
      return updated;
    } catch (err) {
      const message = parseErrorMessage(err, 'Không thể báo cáo giao thất bại');
      toast.error(message, 'Lỗi báo cáo');
      throw err;
    } finally {
      set({ submittingId: null });
    }
  },
}));
