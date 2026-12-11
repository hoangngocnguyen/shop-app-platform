import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ROUTES, USER_PAGE_TITLES } from "@/constants/routes";
import Header from "@/components/Header";

export default function CartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-surface-bg">
      <Header />

      <div className="flex-1">
        <nav
          aria-label="Breadcrumb"
          className="mx-auto flex max-w-7xl items-center gap-1.5 px-4 pt-5 text-xs text-text-sub sm:px-6 sm:text-sm lg:px-8"
        >
          <Link href={ROUTES.HOME} className="hover:text-primary transition-colors">
            Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
          <span className="font-semibold text-text-main">
            {USER_PAGE_TITLES.CART}
          </span>
        </nav>
      </div>

      <div className="flex-1">{children}</div>
    </div>
  );
}