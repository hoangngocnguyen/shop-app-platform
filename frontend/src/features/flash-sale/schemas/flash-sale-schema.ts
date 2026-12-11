import { z } from "zod";

function isEndAfterStart(startAt: string, endAt: string): boolean {
  const startMs = new Date(startAt).getTime();
  const endMs = new Date(endAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return true;
  return endMs > startMs;
}

const DATE_RANGE_ERROR = {
  message: "Thời gian kết thúc phải lớn hơn thời gian bắt đầu",
  path: ["end_at"],
};

export const flashSaleCampaignSchema = z
  .object({
    name: z.string().min(2, "Tên chiến dịch phải có ít nhất 2 ký tự").max(255, "Tên chiến dịch tối đa 255 ký tự"),
    description: z.string().optional(),
    start_at: z.string().min(1, "Vui lòng chọn thời gian bắt đầu"),
    end_at: z.string().min(1, "Vui lòng chọn thời gian kết thúc"),
    is_active: z.boolean().default(true),
  })
  .refine((data) => isEndAfterStart(data.start_at, data.end_at), DATE_RANGE_ERROR);

export type FlashSaleCampaignFormValues = z.infer<typeof flashSaleCampaignSchema>;

export const flashSaleSlotSchema = z
  .object({
    title: z.string().optional(),
    start_at: z.string().min(1, "Vui lòng chọn thời gian bắt đầu khung giờ"),
    end_at: z.string().min(1, "Vui lòng chọn thời gian kết thúc khung giờ"),
    is_active: z.boolean().default(true),
  })
  .refine((data) => isEndAfterStart(data.start_at, data.end_at), DATE_RANGE_ERROR);

export type FlashSaleSlotFormValues = z.infer<typeof flashSaleSlotSchema>;

export const flashSaleItemSchema = z.object({
  product_id: z.number().int().min(1, "Vui lòng chọn sản phẩm"),
  discount_percent: z.number().int().min(1, "Giảm giá tối thiểu 1%").max(99, "Giảm giá tối đa 99%"),
  flash_quantity: z.number().int().min(1, "Số lượng suất tối thiểu là 1"),
  limit_per_user: z.number().int().min(1, "Hạn mức mua tối thiểu mỗi user là 1"),
  allow_cod: z.boolean().default(false),
});

export type FlashSaleItemFormValues = z.infer<typeof flashSaleItemSchema>;

export const flashSaleItemDefaultsSchema = flashSaleItemSchema
  .omit({ product_id: true })
  .extend({
    discount_percent: z.number().int().min(1, "Giảm giá tối thiểu 1%").max(99, "Giảm giá tối đa 99%"),
    flash_quantity: z.number().int().min(1, "Số lượng suất tối thiểu là 1"),
    limit_per_user: z.number().int().min(1, "Hạn mức mua tối thiểu mỗi user là 1"),
  });

export type FlashSaleItemDefaults = z.infer<typeof flashSaleItemDefaultsSchema>;
