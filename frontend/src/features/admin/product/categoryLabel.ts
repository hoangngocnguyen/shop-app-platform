import type { CategoryResponse, ProductResponse } from "./types";

export function categoryLabel(product: ProductResponse, categories: CategoryResponse[]) {
  const name = product.category_name?.trim();
  if (name) return name;
  const id = product.category_id;
  if (id == null) return "Chưa phân loại";
  return categories.find((c) => c.category_id === id)?.category_name || `Danh mục #${id}`;
}
