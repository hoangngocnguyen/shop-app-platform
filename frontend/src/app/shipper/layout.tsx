'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, LogOut, ShieldAlert, Store, Truck } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import { useAuthStore } from '@/features/auth/stores/useAuthStore';
import { buildLoginUrl } from '@/features/auth/utils/redirect';
import { getUserRoleLabel } from '@/features/admin/user/types';

const ALLOWED_SHIPPER_ROLES = new Set(['SHIPPER', 'ADMIN']);

export default function ShipperLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const logout = useAuthStore((state) => state.logout);

  const roleCode = user?.role?.code?.toUpperCase() ?? '';
  const isAuthorized = Boolean(user && ALLOWED_SHIPPER_ROLES.has(roleCode));

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(buildLoginUrl(pathname));
    }
  }, [isLoading, user, pathname, router]);

  const handleLogout = async () => {
    await logout();
    router.replace(ROUTES.AUTH.LOGIN);
  };

  return (
    <div className="min-h-screen bg-surface-bg">
      <header className="sticky top-0 z-30 border-b border-surface-border bg-surface-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Trái: Icon + Tiêu đề phân khu */}
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-contrast shadow-brand-sm">
              <Truck aria-hidden="true" className="size-5" />
            </span>
            <h1 className="truncate text-base font-bold text-text-main sm:text-lg">
              Quản lý giao hàng
            </h1>
          </div>

          {/* Phải: Khối tên + role tách riêng, rồi mới tới các nút */}
          <div className="flex shrink-0 items-center gap-3">
            {user && (
              <div className="hidden flex-col items-end leading-tight md:flex">
                <span className="max-w-[180px] truncate text-xs font-semibold text-text-main">
                  {user.name || user.username}
                </span>
                <span className="text-[11px] text-text-sub">
                  {getUserRoleLabel(roleCode || 'SHIPPER')}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Link
                href={ROUTES.HOME}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-surface-border px-3 text-xs font-semibold text-text-sub transition hover:border-primary/30 hover:bg-primary-light hover:text-primary"
              >
                <Store aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">Cửa hàng</span>
                <ArrowUpRight aria-hidden="true" className="size-3.5 opacity-70" />
              </Link>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-surface-border px-3 text-xs font-semibold text-text-sub transition hover:border-status-error/30 hover:bg-status-error-bg hover:text-status-error"
              >
                <LogOut aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        {isLoading ? (
          <div className="space-y-4 py-6">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-24 animate-pulse rounded-2xl border border-surface-border bg-white" />
              ))}
            </div>
            <div className="h-64 animate-pulse rounded-3xl border border-surface-border bg-white" />
          </div>
        ) : !user ? (
          <div className="mx-auto max-w-md rounded-3xl border border-surface-border bg-surface-card p-6 text-center shadow-xs">
            <p className="text-sm font-semibold text-text-main">
              Đang chuyển hướng đến trang đăng nhập...
            </p>
          </div>
        ) : !isAuthorized ? (
          <div className="mx-auto max-w-md rounded-3xl border border-rose-200 bg-surface-card p-6 text-center shadow-xs">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <ShieldAlert aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-text-main">
              Không có quyền truy cập
            </h2>
            <p className="mt-2 text-sm text-text-sub">
              Khu vực này dành cho tài khoản Shipper và Quản trị viên theo dõi.
            </p>
            <Link
              href={ROUTES.HOME}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover"
            >
              Quay về trang chủ
            </Link>
          </div>
        ) : (
          children
        )}
      </main>
    </div>
  );
}
