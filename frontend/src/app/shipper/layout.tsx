"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Shield, Truck } from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/features/auth/stores/useAuthStore";

export default function ShipperLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  const handleLogout = async () => {
    await logout();
    toast.success("Đã đăng xuất.");
    router.replace(ROUTES.AUTH.LOGIN);
  };

  return (
    <div className="min-h-screen bg-surface-bg text-text-main">
      <header className="sticky top-0 z-30 border-b border-surface-border bg-surface-card/95 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href={ROUTES.SHIPPER.ORDERS} className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-teal-600 text-white shadow-md shadow-primary/20">
              <Shield className="size-5" aria-hidden />
            </span>
            <span>
              <strong className="block text-sm font-black tracking-wide">HOANGSHOP</strong>
              <span className="text-xs text-text-muted">Khu vực giao hàng</span>
            </span>
          </Link>
          <nav aria-label="Menu shipper">
            <Link
              href={ROUTES.SHIPPER.ORDERS}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-light px-3 py-2 text-sm font-bold text-primary shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              aria-label="Đơn giao hàng"
            >
              <Truck className="size-4" aria-hidden />
              <span className="hidden sm:inline">Đơn giao hàng</span>
            </Link>
          </nav>
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-label="Đăng xuất"
            className="group inline-flex items-center gap-2 rounded-xl border border-surface-border bg-white px-3 py-2 text-sm font-semibold text-text-sub shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-red-500 hover:bg-red-500 hover:text-white hover:shadow-md hover:shadow-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 active:translate-y-0"
          >
            <LogOut className="size-4" aria-hidden />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
