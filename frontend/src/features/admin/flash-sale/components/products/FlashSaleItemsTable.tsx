import { Info, Pencil, Trash2, Image as ImageIcon } from "lucide-react";
import { Switch } from "@/components/ui";
import { formatPrice } from "@/lib/formatPrice";
import type { FlashSaleItemResponse } from "@/features/flash-sale/types";
import { FlashSaleProgressBar } from "@/features/flash-sale/components/FlashSaleProgressBar";
import { FlashSaleActivityStatus } from "@/features/flash-sale/enums";
import {
  FLASH_SALE_ADMIN_COPY,
  getFlashSaleToggleLabel,
} from "@/features/admin/flash-sale/constants/adminCopy";

interface FlashSaleItemsTableProps {
  items: FlashSaleItemResponse[];
  pendingItemIds?: ReadonlySet<number>;
  onToggle: (itemId: number, isActive: boolean) => void;
  onEdit: (item: FlashSaleItemResponse) => void;
  onDelete: (itemId: number) => void;
}

function ProductSummary({ item }: { item: FlashSaleItemResponse }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-surface-bg">
        {item.product_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.product_image}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <ImageIcon aria-hidden="true" className="h-4 w-4 text-text-muted" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="line-clamp-3 text-sm leading-5 text-text-main [overflow-wrap:anywhere]"
          title={item.product_name}
        >
          {item.product_name}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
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
  );
}

function ItemStatusControl({
  item,
  pending,
  onToggle,
}: {
  item: FlashSaleItemResponse;
  pending: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <Switch
        checked={item.is_active}
        disabled={pending}
        onCheckedChange={onToggle}
        label={getFlashSaleToggleLabel(
          item.is_active,
          "item",
          item.product_name,
        )}
        className={pending ? "cursor-wait" : ""}
      />
      <span
        aria-live={pending ? "polite" : undefined}
        className={`text-xs ${item.is_active ? "font-medium text-emerald-700" : "text-text-muted"}`}
      >
        {pending
          ? "Đang lưu"
          : item.is_active
            ? FlashSaleActivityStatus.ACTIVE
            : FlashSaleActivityStatus.PAUSED}
      </span>
    </div>
  );
}

function ItemActions({
  item,
  placement,
  pending,
  onEdit,
  onDelete,
}: {
  item: FlashSaleItemResponse;
  placement: "mobile" | "desktop";
  pending: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const editHelpId = `flash-sale-edit-help-${placement}-${item.flash_sale_item_id}`;
  const editDisabled = item.is_active || pending;
  const editHelp = pending
    ? FLASH_SALE_ADMIN_COPY.activity.updatingItemBeforeEdit
    : FLASH_SALE_ADMIN_COPY.activity.pauseItemBeforeEdit;

  return (
    <div className="flex justify-end gap-1">
      <span
        className="group relative inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        tabIndex={editDisabled ? 0 : undefined}
        aria-describedby={editDisabled ? editHelpId : undefined}
        title={editDisabled ? editHelp : undefined}
        role={editDisabled ? "group" : undefined}
        aria-label={editDisabled ? `Chỉnh sửa ${item.product_name}` : undefined}
      >
        <button
          type="button"
          disabled={editDisabled}
          aria-label={`Chỉnh sửa ${item.product_name}`}
          onClick={onEdit}
          className={`inline-flex items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-40 ${placement === "mobile" ? "h-11 w-11" : "h-8 w-8"}`}
        >
          <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
        {editDisabled && (
          <span
            id={editHelpId}
            role="tooltip"
            className="pointer-events-none absolute right-0 top-full z-20 mt-1 hidden w-52 rounded-lg border border-surface-border bg-surface-card px-3 py-2 text-left text-xs font-normal text-text-main shadow-lg group-hover:block group-focus:block"
          >
            {editHelp}
          </span>
        )}
      </span>
      <button
        type="button"
        aria-label={`Gỡ ${item.product_name}`}
        title="Gỡ sản phẩm"
        onClick={onDelete}
        className={`inline-flex items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-600 ${placement === "mobile" ? "h-11 w-11" : "h-8 w-8"}`}
      >
        <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function ItemDetails({ item }: { item: FlashSaleItemResponse }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3">
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <dt className="mb-1 text-text-muted">Đã bán</dt>
        <dd>
          <FlashSaleProgressBar
            sold={item.flash_sold}
            total={item.flash_quantity}
          />
        </dd>
      </div>
      <div>
        <dt className="mb-1 text-text-muted">Giới hạn</dt>
        <dd className="tabular-nums text-text-sub">
          {item.limit_per_user} / khách
        </dd>
      </div>
      <div>
        <dt className="mb-1 text-text-muted">Thanh toán</dt>
        <dd className="text-text-sub">
          {item.allow_cod ? "Có COD" : "Chỉ online"}
        </dd>
      </div>
    </dl>
  );
}

export function FlashSaleItemsTable({
  items,
  pendingItemIds = new Set<number>(),
  onToggle,
  onEdit,
  onDelete,
}: FlashSaleItemsTableProps) {
  return (
    <>
      <div className="divide-y divide-surface-border xl:hidden">
        {items.map((item) => {
          const pending = pendingItemIds.has(item.flash_sale_item_id);
          return (
            <article
              key={item.flash_sale_item_id}
              className="space-y-4 p-4 sm:p-5"
              aria-busy={pending}
            >
              <ProductSummary item={item} />
              <ItemDetails item={item} />
              {(item.is_active || pending) && (
                <p className="flex items-start gap-1.5 text-xs text-amber-700">
                  <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {pending
                    ? FLASH_SALE_ADMIN_COPY.activity.updatingItemBeforeEdit
                    : FLASH_SALE_ADMIN_COPY.activity.pauseItemBeforeEdit}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <ItemStatusControl
                  item={item}
                  pending={pending}
                  onToggle={() => onToggle(item.flash_sale_item_id, item.is_active)}
                />
                <ItemActions
                  item={item}
                  placement="mobile"
                  pending={pending}
                  onEdit={() => onEdit(item)}
                  onDelete={() => onDelete(item.flash_sale_item_id)}
                />
              </div>
            </article>
          );
        })}
      </div>

      <div className="hidden overflow-x-auto xl:block">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead>
            <tr className="border-b border-surface-border bg-surface-bg/70 text-xs font-medium text-text-muted">
              <th scope="col" className="py-2.5 pl-4 pr-3 sm:pl-5">
                Sản phẩm
              </th>
              <th scope="col" className="w-[190px] px-3 py-2.5">
                Đã bán
              </th>
              <th scope="col" className="w-[120px] px-3 py-2.5">
                Giới hạn
              </th>
              <th scope="col" className="w-[125px] px-3 py-2.5">
                Thanh toán
              </th>
              <th scope="col" className="w-[150px] px-3 py-2.5">
                Trạng thái
              </th>
              <th scope="col" className="w-[96px] py-2.5 pl-3 pr-4 text-right sm:pr-5">
                Thao tác
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-surface-border text-sm">
            {items.map((item) => {
              const pending = pendingItemIds.has(item.flash_sale_item_id);
              return (
                <tr
                  key={item.flash_sale_item_id}
                  className="transition-colors hover:bg-surface-hover/40"
                  aria-busy={pending}
                >
                  <td className="max-w-0 py-3 pl-4 pr-3 sm:pl-5">
                    <ProductSummary item={item} />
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
                  <td className="px-3 py-3 align-middle text-xs text-text-sub">
                    {item.allow_cod ? "Có COD" : "Chỉ online"}
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <ItemStatusControl
                      item={item}
                      pending={pending}
                      onToggle={() => onToggle(item.flash_sale_item_id, item.is_active)}
                    />
                  </td>
                  <td className="py-3 pl-3 pr-4 align-middle sm:pr-5">
                    <ItemActions
                      item={item}
                      placement="desktop"
                      pending={pending}
                      onEdit={() => onEdit(item)}
                      onDelete={() => onDelete(item.flash_sale_item_id)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
