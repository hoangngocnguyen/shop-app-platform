import { Pencil, Trash2, Image as ImageIcon } from "lucide-react";
import { Switch } from "@/components/ui";
import { formatPrice } from "@/lib/formatPrice";
import type { FlashSaleItemResponse } from "@/features/flash-sale/types";
import { FlashSaleProgressBar } from "../../FlashSaleProgressBar";
import { FlashSaleActivityStatus } from "@/features/flash-sale/enums";

interface FlashSaleItemsTableProps {
  items: FlashSaleItemResponse[];
  onToggle: (itemId: number, isActive: boolean) => void;
  onEdit: (item: FlashSaleItemResponse) => void;
  onDelete: (itemId: number) => void;
}

export function FlashSaleItemsTable({
  items,
  onToggle,
  onEdit,
  onDelete,
}: FlashSaleItemsTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-left">
        <thead>
          <tr className="border-b border-surface-border bg-surface-bg/70 text-xs font-medium text-text-muted">
            <th scope="col" className="py-2.5 pl-4 pr-3 sm:pl-5">
              Sản phẩm
            </th>
            <th scope="col" className="w-[190px] px-3 py-2.5">
              Đã bán / Còn
            </th>
            <th scope="col" className="w-[120px] px-3 py-2.5">
              Giới hạn
            </th>
            <th scope="col" className="w-[125px] px-3 py-2.5">
              Thanh toán
            </th>
            <th scope="col" className="w-[120px] px-3 py-2.5 text-center">
              Trạng thái
            </th>
            <th scope="col" className="w-[96px] py-2.5 pl-3 pr-4 text-right sm:pr-5">
              Thao tác
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-surface-border text-sm">
          {items.map((item) => (
            <tr
              key={item.flash_sale_item_id}
              className="transition-colors hover:bg-surface-hover/40"
            >
              <td className="py-3 pl-4 pr-3 sm:pl-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-surface-bg">
                    {item.product_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.product_image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-text-muted" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p
                      className="truncate text-sm text-text-main"
                      title={item.product_name}
                    >
                      {item.product_name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="font-medium text-rose-600">
                        {formatPrice(item.flash_price)}
                      </span>
                      <span className="text-text-muted line-through">
                        {formatPrice(item.original_price)}
                      </span>
                      {item.discount_percent != null && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-600 ring-1 ring-inset ring-rose-500/15">
                          −{item.discount_percent}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </td>

              <td className="px-3 py-3 align-middle">
                <FlashSaleProgressBar
                  sold={item.flash_sold}
                  total={item.flash_quantity}
                />
              </td>

              <td className="px-3 py-3 align-middle text-xs tabular-nums text-text-sub">
                {item.limit_per_user} / khách
              </td>

              <td className="px-3 py-3 align-middle">
                <span
                  className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                    item.allow_cod
                      ? "bg-surface-hover text-text-sub"
                      : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/15"
                  }`}
                >
                  {item.allow_cod ? "Có COD" : "Chỉ online"}
                </span>
              </td>

              <td className="px-3 py-3 align-middle text-center">
                <div className="inline-flex items-center justify-center gap-1.5">
                  <Switch
                    checked={item.is_active}
                    onCheckedChange={() =>
                      onToggle(item.flash_sale_item_id, item.is_active)
                    }
                    label={`${item.is_active ? FlashSaleActivityStatus.PAUSED : "Cho hoạt động"} ưu đãi ${item.product_name}`}
                  />
                  <span
                    className={`text-xs ${
                      item.is_active ? "font-medium text-emerald-700" : "text-text-muted"
                    }`}
                  >
                    {item.is_active ? "Bật" : "Tắt"}
                  </span>
                </div>
              </td>

              <td className="py-3 pl-3 pr-4 align-middle sm:pr-5">
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    disabled={item.is_active}
                    aria-label={`Chỉnh sửa ${item.product_name}`}
                    title={
                      item.is_active
                        ? "Tạm ngưng sản phẩm trước khi chỉnh sửa"
                        : "Chỉnh sửa sản phẩm"
                    }
                    onClick={() => onEdit(item)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Gỡ ${item.product_name}`}
                    title="Gỡ sản phẩm"
                    onClick={() => onDelete(item.flash_sale_item_id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
