import { z } from "zod";

export const flashSaleCampaignSchema = z.object({
  name: z.string().min(2, "Tên chiến dịch phải có ít nhất 2 ký tự").max(255, "Tên chiến dịch tối đa 255 ký tự"),
  description: z.string().optional(),
  start_at: z.string().min(1, "Vui lòng chọn thời gian bắt đầu"),
  end_at: z.string().min(1, "Vui lòng chọn thời gian kết thúc"),
  is_active: z.boolean().default(true),
});

export type FlashSaleCampaignFormValues = z.infer<typeof flashSaleCampaignSchema>;

export const flashSaleSlotSchema = z.object({
  title: z.string().optional(),
  start_at: z.string().min(1, "Vui lòng chọn thời gian bắt đầu khung giờ"),
  end_at: z.string().min(1, "Vui lòng chọn thời gian kết thúc khung giờ"),
  is_active: z.boolean().default(true),
});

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
