"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ROUTES, USER_ROUTE_LABELS } from "@/constants/routes";


export default function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isCartPage =
    pathname === ROUTES.CART || pathname.startsWith(`${ROUTES.CART}/`);

  const matchedEntry = Object.entries(USER_ROUTE_LABELS).find(
    ([href]) => pathname === href || pathname.startsWith(`${href}/`)
  );
  const currentLabel = matchedEntry?.[1];

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col justify-between selection:bg-primary selection:text-primary-contrast">
      <Header />

      <div className="flex-1">
        {!isCartPage && (
          <nav
            aria-label="Breadcrumb"
            className="mx-auto flex max-w-7xl items-center gap-1.5 px-4 pt-5 text-xs text-text-sub sm:px-6 sm:text-sm lg:px-8"
          >
            <Link
              href={ROUTES.HOME}
              className="inline-flex items-center gap-1 transition-colors hover:text-primary"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Trang chủ</span>
            </Link>
            {currentLabel && (
              <>
                <ChevronRight
                  className="h-3.5 w-3.5 text-text-muted"
                  aria-hidden="true"
                />
                <span className="font-medium text-text-main">
                  {currentLabel}
                </span>
              </>
            )}
          </nav>
        )}

        {children}
      </div>

      <Footer />
    </div>
  );
}