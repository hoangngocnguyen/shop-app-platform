"use client";

import { useState } from "react";
import Link from "next/link";
import { Package, Trophy, UserRound } from "lucide-react";
import { ROUTES } from "@/constants/routes";
import type { TopCustomerItem, TopSellingProductItem } from "../types";
import { formatMoney } from "../utils";

interface MonthlyRankingProps {
  topProducts: TopSellingProductItem[];
  topCustomers: TopCustomerItem[];
}

export function MonthlyRanking({
  topProducts,
  topCustomers,
}: MonthlyRankingProps) {
  const [rankMode, setRankMode] = useState<"products" | "customers">(
    "products",
  );

  return (
    <section className="rounded-2xl border border-surface-border bg-surface-card p-4 shadow-xs sm:p-5">
      <div className="mb-3.5 flex items-center justify-between">
        <h2 className="text-sm font-bold text-text-main">
          Bảng xếp hạng tháng
        </h2>
        <Trophy className="size-4 text-accent" aria-hidden="true" />
      </div>

      {/* Tab chuyển chế độ */}
      <div
        role="tablist"
        aria-label="Chế độ bảng xếp hạng"
        className="mb-3.5 inline-flex w-full rounded-xl border border-surface-border bg-surface-bg p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={rankMode === "products"}
          onClick={() => setRankMode("products")}
          className={`flex-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            rankMode === "products"
              ? "bg-primary text-primary-contrast shadow-2xs"
              : "text-text-sub hover:text-text-main"
          }`}
        >
          Top sản phẩm
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={rankMode === "customers"}
          onClick={() => setRankMode("customers")}
          className={`flex-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            rankMode === "customers"
              ? "bg-primary text-primary-contrast shadow-2xs"
              : "text-text-sub hover:text-text-main"
          }`}
        >
          Top khách hàng
        </button>
      </div>

      {/* Danh sách xếp hạng */}
      <div className="min-h-28 divide-y divide-surface-border/60">
        {rankMode === "products" &&
          topProducts.map((item, index) => (
            <Link
              key={item.product_id}
              href={ROUTES.PRODUCTS.DETAIL(item.product_id)}
              title={item.product_name}
              aria-label={`Xem chi tiết sản phẩm ${item.product_name}`}
              className="group flex cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-2 transition-colors hover:bg-surface-hover"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-light text-[10px] font-bold text-text-main">
                {index + 1}
              </span>

              <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-white p-0.5">
                {item.image_src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image_src}
                    alt=""
                    className="size-full object-contain"
                  />
                ) : (
                  <Package
                    className="size-4 text-text-muted opacity-40"
                    aria-hidden="true"
                  />
                )}
              </span>

              <span className="min-w-0 flex-1 truncate text-xs font-medium text-text-main transition-colors group-hover:text-primary">
                {item.product_name}
              </span>

              <span className="shrink-0 text-[11px] font-semibold text-text-sub">
                {item.sold_quantity} bán
              </span>
            </Link>
          ))}

        {rankMode === "customers" &&
          topCustomers.map((item, index) => {
            const displayName =
              item.name || item.username || item.email || "Khách hàng";

            return (
              <Link
                key={item.user_id}
                href={`${ROUTES.ADMIN.USERS}/${item.user_id}`}
                title={`Quản lý người dùng: ${displayName}`}
                className="group flex cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-2 transition-colors hover:bg-surface-hover"
              >
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-light text-[10px] font-bold text-text-main">
                  {index + 1}
                </span>

                <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-surface-border bg-surface-bg">
                  {item.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.avatar_url}
                      alt=""
                      className="size-full object-cover"
                    />
                  ) : (
                    <UserRound
                      className="size-4 text-text-muted"
                      aria-hidden="true"
                    />
                  )}
                </span>

                <span className="min-w-0 flex-1 truncate text-xs font-medium text-text-main transition-colors group-hover:text-primary">
                  {displayName}
                </span>

                <span className="shrink-0 text-[11px] font-bold text-price">
                  {formatMoney(item.total_spent)}
                </span>
              </Link>
            );
          })}

        {rankMode === "products" && topProducts.length === 0 && (
          <div className="flex h-28 items-center justify-center text-xs text-text-muted">
            Chưa có dữ liệu sản phẩm
          </div>
        )}

        {rankMode === "customers" && topCustomers.length === 0 && (
          <div className="flex h-28 items-center justify-center text-xs text-text-muted">
            Chưa có dữ liệu khách hàng
          </div>
        )}
      </div>
    </section>
  );
}