"use client";

import React, { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ShoppingCart,
  ShoppingBag,
  User as UserIcon,
  LogOut,
  MapPin,
  ChevronDown,
  ShieldCheck,
  Truck,
  Star,
} from "lucide-react";
import { ROUTES, USER_PAGE_TITLES } from "@/constants/routes";
import { useAuthStore } from "@/features/auth/stores/useAuthStore";
import { useCartStore } from "@/features/cart/stores";
import { useProductStore } from "@/features/products/stores";
import Image from "next/image";

const isValidImageUrl = (url: string): boolean =>
  /^(https?:\/\/|\/|data:image\/|blob:)/i.test(url);
const subscribeToHydration = () => () => { };
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading: isAuthLoading, logout } = useAuthStore();
  const { cart, fetchCart } = useCartStore();
  const { setFilter, filterParams } = useProductStore();
  const hasMounted = useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot
  );

  const [searchInput, setSearchInput] = useState(filterParams.search || "");
  const [prevFilterSearch, setPrevFilterSearch] = useState(filterParams.search);
  if (filterParams.search !== prevFilterSearch) {
    setPrevFilterSearch(filterParams.search);
    setSearchInput(filterParams.search || "");
  }
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const authUiReady = hasMounted && !isAuthLoading;

  useEffect(() => {
    if (user) {
      fetchCart();
    }
  }, [user, fetchCart]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ search: searchInput.trim() || undefined });
    if (window.location.pathname !== "/") {
      router.push("/");
    }
  };

  const handleLogout = () => {
    logout();
    setIsUserMenuOpen(false);
    router.push(ROUTES.HOME);
  };

  const isProductsActive =
    pathname === ROUTES.HOME || pathname.startsWith("/products");
  const isPostsActive =
    pathname === ROUTES.POSTS.ROOT || pathname.startsWith(`${ROUTES.POSTS.ROOT}/`);

  const cartCount = cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  const displayName = user?.name || user?.username || "Tài khoản";
  const avatarInitial = displayName.trim().charAt(0).toUpperCase();
  const avatarUrl = user?.avatar_url?.trim() || "";
  const showAvatarImage =
    isValidImageUrl(avatarUrl) && failedAvatarUrl !== avatarUrl;
  const isAdmin = user?.role?.code?.toUpperCase() === "ADMIN";
  const isShipper = user?.role?.code?.toUpperCase() === "SHIPPER";

  return (
    <header className="sticky top-0 z-50 border-b border-surface-border bg-surface-card">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:gap-8 lg:px-8">
        {/* Trái: Logo & Điều hướng chính */}
        <div className="flex shrink-0 items-center gap-6">
          <Link
            href={ROUTES.HOME}
            className="flex items-center transition-opacity hover:opacity-90"
          >
            <Image
              src="/logo.png"
              alt="Shop4U"
              width={220}
              height={56}
              priority
              className="h-12 w-auto object-contain sm:h-14"
            />
          </Link>

          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Điều hướng chính"
          >
            <Link
              href={ROUTES.HOME}
              aria-current={isProductsActive ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${isProductsActive
                ? "bg-primary-light font-semibold text-primary"
                : "font-medium text-text-sub hover:bg-surface-hover hover:text-text-main"
                }`}
            >
              Sản phẩm
            </Link>
            <Link
              href={ROUTES.POSTS.ROOT}
              aria-current={isPostsActive ? "page" : undefined}
              className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${isPostsActive
                ? "bg-primary-light font-semibold text-primary"
                : "font-medium text-text-sub hover:bg-surface-hover hover:text-text-main"
                }`}
            >
              Bài viết
            </Link>
          </nav>
        </div>

        {/* Giữa: Thanh tìm kiếm */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex h-10 max-w-xl flex-1 items-center overflow-hidden rounded-xl border border-surface-border bg-surface-bg transition-colors focus-within:border-primary"
        >
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm sản phẩm..."
            className="h-full flex-1 bg-transparent px-3.5 text-sm text-text-main outline-none placeholder:text-text-muted"
          />
          <button
            type="submit"
            aria-label="Tìm kiếm sản phẩm"
            className="flex h-full shrink-0 cursor-pointer items-center justify-center bg-primary px-4 text-primary-contrast transition-colors hover:bg-primary-hover"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {/* Phải: Giỏ hàng & Tài khoản */}
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Giỏ hàng */}
          <Link
            href={ROUTES.CART}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-text-main transition-colors hover:bg-surface-hover hover:text-primary"
            title={USER_PAGE_TITLES.CART}
            aria-label={USER_PAGE_TITLES.CART}
          >
            <ShoppingCart className="h-5 w-5" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-error px-1 text-[10px] font-bold text-white">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>

          {/* User Avatar Dropdown */}
          {!authUiReady ? (
            <div aria-hidden="true" className="h-9 w-12" />
          ) : user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                aria-label="Menu tài khoản"
                className="flex cursor-pointer items-center gap-1.5 rounded-full p-1 pr-2 transition-colors hover:bg-surface-hover"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary text-xs font-bold text-primary-contrast">
                  {showAvatarImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      onError={() => setFailedAvatarUrl(avatarUrl)}
                      className="h-full w-full object-cover"
                    />
                  ) : avatarInitial ? (
                    <span>{avatarInitial}</span>
                  ) : (
                    <UserIcon className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-text-sub transition-transform duration-150 ${isUserMenuOpen ? "rotate-180" : ""
                    }`}
                  aria-hidden="true"
                />
              </button>

              {isUserMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-surface-border bg-surface-card py-1.5 shadow-lg"
                >
                  <div className="border-b border-surface-border px-4 py-2.5">
                    <p className="truncate text-xs font-semibold text-text-main">
                      {displayName}
                    </p>
                    {isAdmin && (
                      <span className="mt-1 inline-block rounded bg-primary-light px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Quản trị viên
                      </span>
                    )}
                    {isShipper && (
                      <span className="mt-1 inline-block rounded bg-primary-light px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Shipper
                      </span>
                    )}
                  </div>

                  {(isShipper || isAdmin) && (
                    <Link
                      href={ROUTES.SHIPPER.ORDERS}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 border-b border-surface-border px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary-light/60"
                    >
                      <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Cổng giao hàng</span>
                    </Link>
                  )}

                  {isAdmin && (
                    <Link
                      href={ROUTES.ADMIN.DASHBOARD}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 border-b border-surface-border px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary-light/60"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Trang quản trị</span>
                    </Link>
                  )}

                  <Link
                    href={ROUTES.USER.PROFILE}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main"
                  >
                    <UserIcon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{USER_PAGE_TITLES.PROFILE}</span>
                  </Link>
                  <Link
                    href={ROUTES.USER.ADDRESS}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main"
                  >
                    <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{USER_PAGE_TITLES.ADDRESS}</span>
                  </Link>
                  <Link
                    href={ROUTES.USER.ORDERS}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main"
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{USER_PAGE_TITLES.ORDERS}</span>
                  </Link>
                  <Link
                    href={ROUTES.USER.REVIEWS}
                    onClick={() => setIsUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs text-text-sub transition-colors hover:bg-surface-hover hover:text-text-main"
                  >
                    <Star className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{USER_PAGE_TITLES.REVIEWS}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full cursor-pointer items-center gap-2.5 border-t border-surface-border px-4 py-2 text-xs text-status-error transition-colors hover:bg-status-error-bg"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href={ROUTES.AUTH.LOGIN}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-text-main transition-colors hover:text-primary sm:text-sm"
              >
                Đăng nhập
              </Link>
              <Link
                href={ROUTES.AUTH.REGISTER}
                className="rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-contrast transition-colors hover:bg-primary-hover sm:text-sm"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
