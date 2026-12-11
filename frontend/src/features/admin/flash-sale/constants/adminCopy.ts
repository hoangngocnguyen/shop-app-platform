export const FLASH_SALE_ADMIN_COPY = {
  activity: {
    active: "Đang bật",
    paused: "Đang tắt",
    enable: "Bật",
    pause: "Tắt",
    saving: "Đang lưu",
    updatingBeforeEdit:
      "Đang cập nhật trạng thái. Vui lòng đợi trước khi chỉnh sửa.",
    updatingItemBeforeEdit:
      "Đang cập nhật trạng thái. Vui lòng đợi thao tác hoàn tất.",
    updatingSlot: "Đang cập nhật trạng thái khung giờ",
    pauseCampaignBeforeEdit: "Tắt trước khi chỉnh sửa",
    pauseSlotBeforeEdit: "Tắt khung giờ trước khi chỉnh sửa",
    pauseItemBeforeEdit: "Tắt sản phẩm trước khi chỉnh sửa.",
  },
  subject: {
    campaign: "chiến dịch",
    slot: "khung giờ",
    item: "ưu đãi",
  },
  result: {
    campaignEnabled: "Đã kích hoạt chiến dịch",
    campaignPaused: "Đã tạm dừng chiến dịch",
    slotEnabled: "Đã kích hoạt khung giờ",
    slotPaused: "Đã tạm dừng khung giờ",
    itemEnabled: "Đã kích hoạt ưu đãi sản phẩm",
    itemPaused: "Đã tạm dừng ưu đãi sản phẩm",
  },
  bulkItems: {
    enableTitle: "Cho sản phẩm hoạt động",
    pauseTitle: "Tắt sản phẩm",
    enableAll: "Bật tất cả",
    pauseAll: "Tắt tất cả",
    enableMenu: "Cho tất cả sản phẩm hoạt động",
    pauseMenu: "Tắt tất cả sản phẩm",
  },
  form: {
    campaignActive: "Chiến dịch đang hoạt động",
    campaignEnableNow: "Cho chiến dịch hoạt động ngay",
    slotEnableNow: "Cho khung giờ hoạt động ngay",
    itemEnable: "Cho sản phẩm hoạt động",
  },
} as const;

export type FlashSaleToggleTarget = keyof typeof FLASH_SALE_ADMIN_COPY.subject;

export function getFlashSaleToggleLabel(
  isActive: boolean,
  target: FlashSaleToggleTarget,
  name?: string,
): string {
  const action = isActive
    ? FLASH_SALE_ADMIN_COPY.activity.pause
    : FLASH_SALE_ADMIN_COPY.activity.enable;
  const subject = FLASH_SALE_ADMIN_COPY.subject[target];

  return name ? `${action} ${subject} ${name}` : `${action} ${subject}`;
}
