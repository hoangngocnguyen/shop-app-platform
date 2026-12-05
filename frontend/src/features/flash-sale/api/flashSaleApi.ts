import api from "@/lib/axios/client";
import type { ApiResponse } from "@/types/api";
import type {
  ActiveFlashSaleResponse,
  FlashSaleCampaignDetailResponse,
  FlashSaleCampaignClonePayload,
  FlashSaleCampaignResponse,
  FlashSaleItemCreatePayload,
  FlashSaleItemResponse,
  FlashSaleItemUpdatePayload,
  FlashSaleSlotCreatePayload,
  FlashSaleSlotUpdatePayload,
  FlashSaleSlotResponse,
  FlashSaleSlotItemsActiveResult,
  PaginatedFlashSaleCampaigns,
  PaginatedFlashSaleItems,
  FlashSaleProductCandidate,
} from "../types";
import type { FlashSaleCampaignPeriod } from "../enums";

export const flashSaleApi = {
  // ===========================================================================
  // PUBLIC / CLIENT APIs
  // ===========================================================================
  getActiveFlashSales: async (): Promise<ActiveFlashSaleResponse> => {
    const res = (await api.get<ApiResponse<ActiveFlashSaleResponse>>(
      "/flash-sales/active",
    )) as unknown as ApiResponse<ActiveFlashSaleResponse>;
    return res.data;
  },

  getSlotItems: async (
    slotId: number,
    page = 1,
    pageSize = 20,
  ): Promise<PaginatedFlashSaleItems> => {
    const res = (await api.get<ApiResponse<PaginatedFlashSaleItems>>(
      `/flash-sales/slots/${slotId}/items`,
      { params: { page, page_size: pageSize } },
    )) as unknown as ApiResponse<PaginatedFlashSaleItems>;
    return res.data;
  },

  // ===========================================================================
  // ADMIN APIs
  // ===========================================================================
  listCampaigns: async (
    page = 1,
    pageSize = 20,
    isActive?: boolean,
    period?: FlashSaleCampaignPeriod,
    search?: string,
  ): Promise<PaginatedFlashSaleCampaigns> => {
    const res = (await api.get<ApiResponse<PaginatedFlashSaleCampaigns>>(
      "/admin/flash-sales/campaigns",
      {
        params: {
          page,
          page_size: pageSize,
          is_active: isActive,
          period,
          search,
        },
      },
    )) as unknown as ApiResponse<PaginatedFlashSaleCampaigns>;
    return res.data;
  },

  getCampaignDetail: async (
    campaignId: number,
  ): Promise<FlashSaleCampaignDetailResponse> => {
    const res = (await api.get<ApiResponse<FlashSaleCampaignDetailResponse>>(
      `/admin/flash-sales/campaigns/${campaignId}`,
    )) as unknown as ApiResponse<FlashSaleCampaignDetailResponse>;
    return res.data;
  },

  cloneCampaign: async (
    campaignId: number,
    payload: FlashSaleCampaignClonePayload,
  ): Promise<FlashSaleCampaignDetailResponse> => {
    const res = (await api.post<ApiResponse<FlashSaleCampaignDetailResponse>>(
      `/admin/flash-sales/campaigns/${campaignId}/clone`,
      payload,
    )) as unknown as ApiResponse<FlashSaleCampaignDetailResponse>;
    return res.data;
  },

  createCampaign: async (
    formData: FormData,
  ): Promise<FlashSaleCampaignResponse> => {
    const res = (await api.post<ApiResponse<FlashSaleCampaignResponse>>(
      "/admin/flash-sales/campaigns",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    )) as unknown as ApiResponse<FlashSaleCampaignResponse>;
    return res.data;
  },

  updateCampaign: async (
    campaignId: number,
    formData: FormData,
  ): Promise<FlashSaleCampaignResponse> => {
    const res = (await api.patch<ApiResponse<FlashSaleCampaignResponse>>(
      `/admin/flash-sales/campaigns/${campaignId}`,
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    )) as unknown as ApiResponse<FlashSaleCampaignResponse>;
    return res.data;
  },

  deleteCampaign: async (campaignId: number): Promise<void> => {
    await api.delete(`/admin/flash-sales/campaigns/${campaignId}`);
  },

  createSlot: async (
    campaignId: number,
    payload: FlashSaleSlotCreatePayload,
  ): Promise<FlashSaleSlotResponse> => {
    const res = (await api.post<ApiResponse<FlashSaleSlotResponse>>(
      `/admin/flash-sales/campaigns/${campaignId}/slots`,
      payload,
    )) as unknown as ApiResponse<FlashSaleSlotResponse>;
    return res.data;
  },

  deleteSlot: async (slotId: number): Promise<void> => {
    await api.delete(`/admin/flash-sales/slots/${slotId}`);
  },

  updateSlot: async (
    slotId: number,
    payload: FlashSaleSlotUpdatePayload,
  ): Promise<FlashSaleSlotResponse> => {
    const res = (await api.patch<ApiResponse<FlashSaleSlotResponse>>(
      `/admin/flash-sales/slots/${slotId}`,
      payload,
    )) as unknown as ApiResponse<FlashSaleSlotResponse>;
    return res.data;
  },

  warmupSlot: async (slotId: number): Promise<{ warmed_items: number }> => {
    const res = (await api.post<ApiResponse<{ warmed_items: number }>>(
      `/admin/flash-sales/slots/${slotId}/warmup`,
    )) as unknown as ApiResponse<{ warmed_items: number }>;
    return res.data;
  },

  setSlotItemsActive: async (
    slotId: number,
    isActive: boolean,
  ): Promise<FlashSaleSlotItemsActiveResult> => {
    const res = (await api.patch<ApiResponse<FlashSaleSlotItemsActiveResult>>(
      `/admin/flash-sales/slots/${slotId}/items/active`,
      { is_active: isActive },
    )) as unknown as ApiResponse<FlashSaleSlotItemsActiveResult>;
    return res.data;
  },

  getSlotProductCandidates: async (
    slotId: number,
    search?: string,
  ): Promise<{
    items: FlashSaleProductCandidate[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  }> => {
    const res = (await api.get<
      ApiResponse<{
        items: FlashSaleProductCandidate[];
        total: number;
        page: number;
        page_size: number;
        total_pages: number;
      }>
    >(`/admin/flash-sales/slots/${slotId}/product-candidates`, {
      params: { page: 1, page_size: 100, search },
    })) as unknown as ApiResponse<{
      items: FlashSaleProductCandidate[];
      total: number;
      page: number;
      page_size: number;
      total_pages: number;
    }>;
    return res.data;
  },

  addItemsToSlot: async (
    slotId: number,
    items: FlashSaleItemCreatePayload[],
  ): Promise<FlashSaleItemResponse[]> => {
    const res = (await api.post<ApiResponse<FlashSaleItemResponse[]>>(
      `/admin/flash-sales/slots/${slotId}/items`,
      { items },
    )) as unknown as ApiResponse<FlashSaleItemResponse[]>;
    return res.data;
  },

  updateItem: async (
    itemId: number,
    payload: FlashSaleItemUpdatePayload,
  ): Promise<FlashSaleItemResponse> => {
    const res = (await api.patch<ApiResponse<FlashSaleItemResponse>>(
      `/admin/flash-sales/items/${itemId}`,
      payload,
    )) as unknown as ApiResponse<FlashSaleItemResponse>;
    return res.data;
  },

  deleteItem: async (itemId: number): Promise<void> => {
    await api.delete(`/admin/flash-sales/items/${itemId}`);
  },
};
