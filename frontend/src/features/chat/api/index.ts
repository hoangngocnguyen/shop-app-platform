import api from "@/lib/axios/client";
import type { ApiResponse } from "@/types/api";
import type {
  ChatRequest,
  ChatResponseData,
  SyncProductsResponse,
} from "../types";

export async function sendChatMessage(
  payload: ChatRequest,
): Promise<ChatResponseData> {
  // Axios response interceptor trong @/lib/axios/client đã unwrap sẵn response.data
  const res = (await api.post<ApiResponse<ChatResponseData>>(
    "/chat",
    payload,
  )) as unknown as ApiResponse<ChatResponseData>;

  if (!res?.data) {
    throw new Error("Phản hồi từ máy chủ không hợp lệ.");
  }
  return res.data;
}

export async function syncChatProducts(): Promise<SyncProductsResponse> {
  const res = (await api.post<ApiResponse<SyncProductsResponse>>(
    "/chat/sync-products",
  )) as unknown as ApiResponse<SyncProductsResponse>;

  if (!res?.data) {
    throw new Error("Không nhận được kết quả đồng bộ AI từ máy chủ.");
  }
  return res.data;
}
