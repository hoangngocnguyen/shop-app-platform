import * as z from "zod";

/**
 * Tạo schema validate số lượng sản phẩm trong giỏ hàng dựa theo tồn kho thực tế.
 */
export const createCartQuantitySchema = (stockQuantity: number) => {
  const maxStock = Math.max(1, stockQuantity);

  return z.coerce
    .number({ message: "Số lượng không hợp lệ" })
    .int("Số lượng phải là số nguyên")
    .min(1, "Số lượng tối thiểu là 1")
    .max(maxStock, `Chỉ còn ${stockQuantity} sản phẩm trong kho`);
};

export type CartQuantityOutput = z.output<ReturnType<typeof createCartQuantitySchema>>;