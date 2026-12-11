import { FLASH_SALE_ADMIN_COPY } from "@/features/admin/flash-sale/constants/adminCopy";

export const FlashSaleActivityStatus = {
  ACTIVE: FLASH_SALE_ADMIN_COPY.activity.active,
  PAUSED: FLASH_SALE_ADMIN_COPY.activity.paused,
} as const;

export enum FlashSaleActivityFilter {
  ALL = "",
  ACTIVE = "true",
  PAUSED = "false",
}

export enum FlashSaleCampaignPeriod {
  UPCOMING = "upcoming",
  ONGOING = "ongoing",
  ENDED = "ended",
}

export enum FlashSaleSlotStatus {
  UPCOMING = "UPCOMING",
  ACTIVE = "ACTIVE",
  ENDED = "ENDED",
}

export enum FlashSalePeriodLabel {
  UPCOMING = "Sắp diễn ra",
  ONGOING = "Đang diễn ra",
  ENDED = "Đã kết thúc",
}
