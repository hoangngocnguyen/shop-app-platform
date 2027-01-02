"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { useCartStore } from "@/features/cart/stores";
import { consumePendingCartAction } from "@/features/auth/utils/redirect";
import {
  CartEmptyState,
  CartItemRow,
  CartToolbar,
} from "@/features/cart/components";
import { confirm } from "@/common/stores/useConfirmStore";
import { toast } from "@/common/stores/useToastStore";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { formatPrice } from "@/lib/formatPrice";
import { ROUTES, USER_PAGE_TITLES } from "@/constants/routes";

export default function CartPage() {
  const router = useRouter();
  const {
    cart,
    isLoading,
    error,
    fetchCart,
    addToCart,
    updateCartItem,
    deleteCartItem,
    deleteMultipleCartItems,
  } = useCartStore();

  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    const pendingAction = consumePendingCartAction();
    if (!pendingAction) {
      void fetchCart();
      return;
    }

    // Hỗ trợ thêm sản phẩm đang chờ sau luồng đăng nhập OAuth quay về /cart
    void (async () => {
      const updatedCart = await addToCart({
        product_id: pendingAction.productId,
        quantity: pendingAction.quantity,
      });
      if (updatedCart) {
        toast.success(
          pendingAction.productName
            ? `Đã thêm "${pendingAction.productName}" vào giỏ hàng!`
            : "Đã thêm sản phẩm vào giỏ hàng!",
        );
      } else {
        const errorMessage = useCartStore.getState().error;
        toast.error(errorMessage || "Không thể thêm sản phẩm vào giỏ hàng!");
        await fetchCart();
      }
    })();
  }, [addToCart, fetchCart]);

  const items = cart?.items ?? [];

  const isAllSelected = useMemo(() => {
    return items.length > 0 && selectedItemIds.length === items.length;
  }, [items.length, selectedItemIds.length]);

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(items.map((i) => i.cart_item_id));
    }
  };

  const toggleSelectItem = (id: number) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const ensureItemSelected = (cartItemId: number) => {
    setSelectedItemIds((prev) =>
      prev.includes(cartItemId) ? prev : [...prev, cartItemId]
    );
  };

  const handleDeleteSelected = async () => {
    if (selectedItemIds.length === 0) return;

    const isConfirmed = await confirm({
      title: "Xóa sản phẩm đã chọn",
      message: "Bạn có chắc muốn xóa các sản phẩm đã chọn khỏi giỏ hàng?",
      confirmText: "Xóa",
      cancelText: "Hủy",
      variant: "danger",
    });

    if (!isConfirmed) return;

    try {
      await deleteMultipleCartItems({ cart_item_ids: selectedItemIds });
      toast.success("Đã xóa các sản phẩm đã chọn");
      setSelectedItemIds([]);
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể xóa các sản phẩm này."));
    }
  };

  const handleDeleteSingleItem = async (cartItemId: number) => {
    const isConfirmed = await confirm({
      title: "Xóa sản phẩm",
      message: "Bạn có chắc muốn xóa sản phẩm này khỏi giỏ hàng?",
      confirmText: "Xóa",
      cancelText: "Hủy",
      variant: "danger",
    });

    if (!isConfirmed) return;

    try {
      await deleteCartItem(cartItemId);
      toast.success("Đã xóa sản phẩm");
      setSelectedItemIds((prev) => prev.filter((id) => id !== cartItemId));
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể xóa sản phẩm này."));
    }
  };

  const selectedTotalPrice = useMemo(() => {
    return items
      .filter((item) => selectedItemIds.includes(item.cart_item_id))
      .reduce((total, item) => {
        const subtotal = Number(item.subtotal);
        const unitPrice = Number(item.unit_price);
        const itemTotal = Number.isFinite(subtotal)
          ? subtotal
          : Number.isFinite(unitPrice)
            ? unitPrice * item.quantity
            : 0;

        return total + itemTotal;
      }, 0);
  }, [items, selectedItemIds]);

  const handleCheckout = () => {
    if (selectedItemIds.length === 0) {
      toast.warning("Vui lòng chọn ít nhất một sản phẩm để thanh toán.");
      return;
    }

    const params = new URLSearchParams({
      checkout_type: "CART",
      cart_item_ids: selectedItemIds.join(","),
    });

    router.push(`${ROUTES.CHECKOUT}?${params.toString()}`);
  };

  if (isLoading && !cart) {
    return (
      <main className="mx-auto flex min-h-[60vh] w-full max-w-7xl items-center justify-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 text-sm text-text-sub">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <span>Đang tải giỏ hàng...</span>
        </div>
      </main>
    );
  }

  return (
    <>
      <main
        className={`mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:space-y-5 sm:px-6 lg:px-8 ${
          items.length > 0 ? "pb-28" : ""
        }`}
      >
        {/* Tiêu đề trang */}
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
            {USER_PAGE_TITLES.CART}
          </h1>
          <span className="rounded-lg border border-surface-border bg-surface-card px-2.5 py-1 text-xs font-medium text-text-sub">
            {items.length} sản phẩm
          </span>
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <div className="flex items-center gap-2.5 rounded-lg border border-status-error/25 bg-status-error-bg p-3.5 text-xs text-status-error sm:text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-surface-border bg-surface-card p-6">
            <CartEmptyState />
          </div>
        ) : (
          <section className="rounded-xl border border-surface-border bg-surface-card p-4 sm:p-6">
            <CartToolbar
              isAllSelected={isAllSelected}
              onToggleSelectAll={toggleSelectAll}
              selectedCount={selectedItemIds.length}
              onDeleteSelected={handleDeleteSelected}
            />

            <div className="divide-y divide-surface-border">
              {items.map((item) => (
                <CartItemRow
                  key={item.cart_item_id}
                  item={item}
                  isSelected={selectedItemIds.includes(item.cart_item_id)}
                  onToggleSelect={toggleSelectItem}
                  onUpdateQuantity={async (cartItemId, quantity) => {
                    await updateCartItem(cartItemId, { quantity });
                    ensureItemSelected(cartItemId);
                  }}
                  onDelete={handleDeleteSingleItem}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Thanh tổng cộng cố định dưới đáy màn hình */}
      {items.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-surface-border bg-surface-card shadow-lg">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text-main sm:text-sm">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={toggleSelectAll}
                className="h-4 w-4 cursor-pointer rounded accent-primary"
              />
              <span>Chọn tất cả ({items.length})</span>
            </label>

            <div className="ml-auto flex items-center gap-4 sm:gap-6">
              <div className="text-right">
                <div className="flex items-baseline justify-end gap-1.5">
                  <span className="text-xs text-text-sub sm:text-sm">
                    Tổng cộng ({selectedItemIds.length} sản phẩm):
                  </span>
                  <span className="text-lg font-bold text-price sm:text-xl">
                    {formatPrice(selectedTotalPrice)}
                  </span>
                </div>
                <p className="hidden text-[11px] text-text-muted sm:block">
                  Phí vận chuyển sẽ được tính ở bước thanh toán
                </p>
              </div>

              <button
                type="button"
                disabled={selectedItemIds.length === 0}
                onClick={handleCheckout}
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-contrast transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span>Mua ngay</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}