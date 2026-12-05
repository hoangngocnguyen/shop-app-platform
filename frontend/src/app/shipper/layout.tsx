'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, LogOut, Store, Truck } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuthStore } from '@/features/auth/stores/useAuthStore';

export default function ShipperLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    await logout();
    router.replace(ROUTES.AUTH.LOGIN);
  };

  return (
    <div className="min-h-screen bg-surface-bg">
      <header className="border-b border-surface-border bg-surface-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-contrast shadow-brand-sm">
              <Truck aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                Shop Platform
              </p>
              <h1 className="truncate text-base font-bold text-text-main sm:text-lg">
                Cổng Giao Hàng
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={ROUTES.HOME}
              className="inline-flex items-center gap-2 rounded-xl border border-surface-border px-3 py-2 text-xs font-semibold text-text-sub transition hover:border-primary/30 hover:bg-primary-light hover:text-primary"
            >
              <Store aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Cửa hàng</span>
              <ArrowUpRight aria-hidden="true" className="size-3.5 opacity-70" />
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-2 rounded-xl border border-surface-border px-3 py-2 text-xs font-semibold text-text-sub transition hover:border-status-error/30 hover:bg-status-error-bg hover:text-status-error"
            >
              <LogOut aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
            <span className="hidden shrink-0 items-center gap-2 rounded-full border border-primary/15 bg-primary-light px-3 py-1.5 text-xs font-semibold text-primary md:inline-flex">
              <span className="size-1.5 rounded-full bg-primary" />
              Shipper
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {children}
      </main>
    </div>
  );
}
