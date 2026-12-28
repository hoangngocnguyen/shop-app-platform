"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Package, Search, Sparkles, X } from "lucide-react";
import { productApi } from "@/features/products/api";
import type { ProductResponse } from "@/features/products/types";
import { useProductStore } from "@/features/products/stores";

const QUICK_KEYWORDS = ["Laptop", "iPhone", "iPad", "Bàn phím", "Loa Bluetooth"];

const formatPriceVnd = (value: number | string | null | undefined): string => {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num) || num <= 0) return "";
  return `${num.toLocaleString("vi-VN")}đ`;
};

interface HeaderSearchBarProps {
  isMobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

export function HeaderSearchBar({
  isMobileOpen,
  onMobileOpenChange,
}: HeaderSearchBarProps) {
  const router = useRouter();
  const { setFilter, filterParams } = useProductStore();

  const [searchInput, setSearchInput] = useState(filterParams.search || "");
  const [prevFilterSearch, setPrevFilterSearch] = useState(filterParams.search);
  if (filterParams.search !== prevFilterSearch) {
    setPrevFilterSearch(filterParams.search);
    setSearchInput(filterParams.search || "");
  }

  const [isDesktopFocused, setIsDesktopFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<ProductResponse[]>([]);
  const [isFetchingSuggestions, setIsFetchingSuggestions] = useState(false);

  const desktopContainerRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  const trimmedQuery = searchInput.trim();
  const shouldShowDropdown = isDesktopFocused || isMobileOpen;

  // Đóng dropdown desktop khi click ra ngoài hoặc nhấn Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        desktopContainerRef.current &&
        !desktopContainerRef.current.contains(event.target as Node)
      ) {
        setIsDesktopFocused(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsDesktopFocused(false);
        onMobileOpenChange(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onMobileOpenChange]);

  // Tự động focus ô nhập khi mở search panel trên mobile
  useEffect(() => {
    if (isMobileOpen) {
      const timerId = window.setTimeout(() => {
        mobileInputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timerId);
    }
  }, [isMobileOpen]);

  // Gợi ý sản phẩm trực tiếp (debounced)
  useEffect(() => {
    if (!shouldShowDropdown || trimmedQuery.length === 0) {
      return;
    }

    let isCancelled = false;
    const timerId = window.setTimeout(async () => {
      setIsFetchingSuggestions(true);
      try {
        const res = await productApi.getProducts({
          search: trimmedQuery,
          page: 1,
          page_size: 5,
        });
        if (!isCancelled) {
          setSuggestions(res?.items ?? []);
        }
      } catch {
        if (!isCancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!isCancelled) {
          setIsFetchingSuggestions(false);
        }
      }
    }, 250);

    return () => {
      isCancelled = true;
      window.clearTimeout(timerId);
    };
  }, [shouldShowDropdown, trimmedQuery]);

  const executeSearch = (keyword: string) => {
    const clean = keyword.trim();
    setSearchInput(clean);
    setFilter({ search: clean || undefined });
    setIsDesktopFocused(false);
    onMobileOpenChange(false);
    if (window.location.pathname !== "/") {
      router.push("/");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(searchInput);
  };

  const matchingKeywords = trimmedQuery
    ? QUICK_KEYWORDS.filter((kw) =>
        kw.toLowerCase().includes(trimmedQuery.toLowerCase()),
      )
    : QUICK_KEYWORDS;

  const renderSuggestionsBody = () => (
    <div className="divide-y divide-surface-border">
      {/* Gợi ý từ khóa */}
      <div className="p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>{trimmedQuery ? "Từ khóa gợi ý" : "Tìm kiếm phổ biến"}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {trimmedQuery && (
            <button
              type="button"
              onClick={() => executeSearch(trimmedQuery)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-primary-light px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              <Search className="h-3 w-3" aria-hidden="true" />
              <span>Tìm &ldquo;{trimmedQuery}&rdquo;</span>
            </button>
          )}
          {matchingKeywords.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => executeSearch(kw)}
              className="cursor-pointer rounded-full border border-surface-border bg-surface-bg px-3 py-1 text-xs font-medium text-text-sub transition-colors hover:border-primary/40 hover:text-primary"
            >
              {kw}
            </button>
          ))}
        </div>
      </div>

      {/* Gợi ý sản phẩm trực tiếp */}
      {trimmedQuery.length > 0 && (
        <div className="p-2">
          <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
            Sản phẩm gợi ý
          </div>

          {isFetchingSuggestions ? (
            <div className="flex items-center justify-center gap-2 py-5 text-xs text-text-sub">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Đang tìm sản phẩm phù hợp...</span>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-text-muted">
              Không tìm thấy sản phẩm khớp với &ldquo;{trimmedQuery}&rdquo;
            </div>
          ) : (
            <ul className="space-y-1">
              {suggestions.map((product) => {
                const displayPrice =
                  product.flash_sale?.flash_price ??
                  product.effective_price ??
                  product.sale_price ??
                  product.price;
                return (
                  <li key={product.product_id}>
                    <Link
                      href={`/products/${product.product_id}`}
                      onClick={() => {
                        setIsDesktopFocused(false);
                        onMobileOpenChange(false);
                      }}
                      className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-surface-hover"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-white">
                        {product.image_src ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image_src}
                            alt={product.product_name}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Package className="h-4 w-4 text-text-muted" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-text-main sm:text-sm">
                          {product.product_name}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2 text-xs">
                          <span className="font-bold text-primary">
                            {formatPriceVnd(displayPrice)}
                          </span>
                          <span
                            className={
                              product.in_stock
                                ? "text-[11px] text-status-success"
                                : "text-[11px] text-text-muted"
                            }
                          >
                            {product.in_stock ? "Còn hàng" : "Hết hàng"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Search Bar */}
      <div
        ref={desktopContainerRef}
        className="relative hidden min-w-0 max-w-xl flex-1 md:block"
      >
        <form
          onSubmit={handleSubmit}
          className="flex h-10 w-full items-center overflow-hidden rounded-xl border border-surface-border bg-surface-bg transition-colors focus-within:border-primary"
        >
          <input
            type="text"
            value={searchInput}
            onFocus={() => setIsDesktopFocused(true)}
            onChange={(e) => {
              const nextVal = e.target.value;
              setSearchInput(nextVal);
              if (!nextVal.trim()) setSuggestions([]);
            }}
            placeholder="Tìm sản phẩm..."
            className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm text-text-main outline-none placeholder:text-text-muted"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setSuggestions([]);
                if (filterParams.search) {
                  setFilter({ search: undefined });
                }
              }}
              aria-label="Xóa từ khóa"
              className="mr-1 cursor-pointer rounded-md p-1 text-text-muted transition-colors hover:text-text-main"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="submit"
            aria-label="Tìm kiếm sản phẩm"
            className="flex h-full shrink-0 cursor-pointer items-center justify-center bg-primary px-4 text-primary-contrast transition-colors hover:bg-primary-hover"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {isDesktopFocused && (
          <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xl">
            {renderSuggestionsBody()}
          </div>
        )}
      </div>

      {/* Mobile Search Panel (khi bấm icon Search trên mobile) */}
      {isMobileOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-surface-border bg-surface-card px-4 py-3 shadow-xl md:hidden">
          <form
            onSubmit={handleSubmit}
            className="flex h-10 w-full items-center overflow-hidden rounded-xl border border-primary bg-surface-bg"
          >
            <input
              ref={mobileInputRef}
              type="text"
              value={searchInput}
              onChange={(e) => {
                const nextVal = e.target.value;
                setSearchInput(nextVal);
                if (!nextVal.trim()) setSuggestions([]);
              }}
              placeholder="Tìm sản phẩm..."
              className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm text-text-main outline-none placeholder:text-text-muted"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSuggestions([]);
                  if (filterParams.search) {
                    setFilter({ search: undefined });
                  }
                  mobileInputRef.current?.focus();
                }}
                aria-label="Xóa từ khóa"
                className="mr-1 cursor-pointer rounded-md p-1.5 text-text-muted transition-colors hover:text-text-main"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="flex h-full shrink-0 cursor-pointer items-center justify-center bg-primary px-3.5 text-primary-contrast transition-colors hover:bg-primary-hover"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-2.5 max-h-[60vh] overflow-y-auto rounded-xl border border-surface-border bg-surface-card">
            {renderSuggestionsBody()}
          </div>
        </div>
      )}
    </>
  );
}
