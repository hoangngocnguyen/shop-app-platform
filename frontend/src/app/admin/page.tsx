"use client";

import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  FileText,
  FolderTree,
  Image as ImageIcon,
  Package,
  PackagePlus,
  ShoppingCart,
  Users,
  Zap,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";

const ADMIN_MODULES = [
  {
    title: "Thống kê & Doanh thu",
    description: "Báo cáo doanh thu, lượt bán và hiệu suất kinh doanh.",
    href: ROUTES.ADMIN.STATISTICS,
    icon: BarChart3,
    actionText: "Xem thống kê",
    iconBg: "bg-primary text-primary-contrast",
  },
  {
    title: "Đơn hàng & Vận chuyển",
    description: "Theo dõi đơn hàng, giao hàng và trạng thái thanh toán.",
    href: ROUTES.ADMIN.ORDERS,
    icon: ShoppingCart,
    actionText: "Xem đơn hàng",
    iconBg: "bg-status-info text-white",
  },
  {
    title: "Chương trình Flash Sale",
    description: "Thiết lập khung giờ khuyến mãi và giới hạn số lượng.",
    href: ROUTES.ADMIN.FLASH_SALES,
    icon: Zap,
    actionText: "Quản lý Flash Sale",
    iconBg: "bg-status-error text-white",
  },
  {
    title: "Quản lý sản phẩm",
    description: "Cập nhật danh sách, giá bán và tồn kho hàng hóa.",
    href: ROUTES.ADMIN.PRODUCTS,
    icon: Package,
    actionText: "Quản lý sản phẩm",
    iconBg: "bg-primary text-primary-contrast",
  },
  {
    title: "Quản lý nhập kho",
    description: "Tạo phiếu nhập theo lô, kiểm soát giá vốn và tồn kho.",
    href: ROUTES.ADMIN.STOCK_RECEIPTS,
    icon: PackagePlus,
    actionText: "Quản lý nhập kho",
    iconBg: "bg-status-warning text-white",
  },
  {
    title: "Quản lý danh mục",
    description: "Tổ chức cây phân cấp sản phẩm và nhóm hàng.",
    href: ROUTES.ADMIN.CATEGORIES,
    icon: FolderTree,
    actionText: "Quản lý danh mục",
    iconBg: "bg-status-info text-white",
  },
  {
    title: "Tài khoản khách hàng",
    description: "Quản lý tài khoản, lịch sử mua và phân quyền.",
    href: ROUTES.ADMIN.USERS,
    icon: Users,
    actionText: "Quản lý người dùng",
    iconBg: "bg-status-success text-white",
  },
  {
    title: "Quản lý Banner",
    description: "Tạo và sắp xếp banner quảng bá trên cửa hàng.",
    href: ROUTES.ADMIN.BANNERS,
    icon: ImageIcon,
    actionText: "Quản lý banner",
    iconBg: "bg-accent text-white",
  },
  {
    title: "Quản lý bài viết",
    description: "Soạn thảo tin tức, đánh giá và nội dung truyền thông.",
    href: ROUTES.ADMIN.POSTS,
    icon: FileText,
    actionText: "Quản lý bài viết",
    iconBg: "bg-status-success text-white",
  },
];

export default function AdminDashboardPage() {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-text-main sm:text-lg">
          Phân hệ quản trị
        </h2>
        <p className="text-xs text-text-muted sm:text-sm">
          Truy cập nhanh các chức năng điều hành cửa hàng
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {ADMIN_MODULES.map((card) => {
          const Icon = card.icon;

          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex flex-col justify-between rounded-xl border border-surface-border bg-surface-card p-4 transition-colors hover:border-primary/40 hover:shadow-sm"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-hover text-text-sub transition-colors group-hover:bg-primary-light group-hover:text-primary">
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <h3 className="mb-1.5 text-sm font-bold text-text-main transition-colors group-hover:text-primary sm:text-base">
                  {card.title}
                </h3>

                <p className="mb-4 text-xs leading-relaxed text-text-sub">
                  {card.description}
                </p>
              </div>

              <div className="flex items-center gap-1.5 border-t border-surface-border/70 pt-2.5 text-xs font-semibold text-primary">
                <span>{card.actionText}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}