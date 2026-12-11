"use client";

import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ExternalLink,
  Image as ImageIcon,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  Trash2,
} from "lucide-react";
import { AdminBanner, POSITION_LABELS } from "@/features/banners/types";
import { AdminBannerRow } from "./AdminBannerRow";

interface Props {
  banners: AdminBanner[];
  total: number;
  firstItem: number;
  lastItem: number;
  page: number;
  totalPages: number;
  position: string;
  isActive: string;
  loading: boolean;
  error: string;
  onPositionChange: (value: string) => void;
  onActiveChange: (value: string) => void;
  onRefresh: () => void;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onCreate: () => void;
  onEdit: (banner: AdminBanner) => void;
  onToggle: (banner: AdminBanner) => void;
  onDelete: (banner: AdminBanner) => void;
}

const formatDateShort = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
};

function formatSchedule(start?: string | null, end?: string | null) {
  const startLabel = formatDateShort(start);
  const endLabel = formatDateShort(end);
  if (startLabel && endLabel) return `${startLabel} – ${endLabel}`;
  if (startLabel) return `Từ ${startLabel}`;
  if (endLabel) return `Đến ${endLabel}`;
  return "Luôn hiển thị";
}

export function AdminBannerList({
  banners,
  total,
  page,
  totalPages,
  loading,
  error,
  onRetry,
  onPageChange,
  onCreate,
  onEdit,
  onToggle,
  onDelete,
}: Props) {
  const isInitialLoading = loading && banners.length === 0;
  const isEmpty = !loading && banners.length === 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs">
      {/* Trạng thái Loading / Empty dùng chung */}
      {isInitialLoading ? (
        <div className="flex h-48 items-center justify-center gap-2 px-4 text-sm text-text-sub">
          <LoaderCircle className="size-4 animate-spin text-primary" />
          <span>Đang tải danh sách banner...</span>
        </div>
      ) : isEmpty ? (
        <div className="px-6 py-14 text-center">
          <div className="mx-auto flex max-w-sm flex-col items-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary-light text-primary">
              <ImagePlus className="size-6" />
            </div>
            <p className="text-sm font-semibold text-text-main">
              {error ? "Chưa thể hiển thị danh sách" : "Không tìm thấy banner phù hợp"}
            </p>
            <p className="mt-1 text-xs leading-5 text-text-sub">
              {error
                ? "Kiểm tra kết nối hoặc quyền truy cập rồi thử tải lại."
                : "Thêm banner mới để bắt đầu hiển thị nội dung quảng bá trên cửa hàng."}
            </p>
            {error ? (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex h-9 items-center gap-2 rounded-xl border border-surface-border bg-surface-card px-4 text-xs font-semibold text-text-main transition hover:bg-surface-hover"
              >
                Thử lại
              </button>
            ) : (
              <button
                type="button"
                onClick={onCreate}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-white transition hover:bg-primary-hover"
              >
                <Plus className="size-3.5" />
                Tạo banner đầu tiên
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Mobile: Danh sách Card (< md) */}
          <div className="divide-y divide-surface-border md:hidden">
            {banners.map((banner) => {
              const positionLabel =
                POSITION_LABELS[banner.position as keyof typeof POSITION_LABELS] ?? banner.position;

              return (
                <article
                  key={banner.id}
                  className="space-y-2.5 p-4 transition hover:bg-surface-hover/40"
                >
                  {/* Hàng 1: Tag vị trí bên trái · Độ ưu tiên bên phải */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate rounded-md bg-primary-light px-2 py-0.5 text-xs font-medium text-primary-hover">
                      {positionLabel}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-text-muted">
                      Ưu tiên #{banner.priority ?? 0}
                    </span>
                  </div>

                  {/* Hàng 2: Ảnh banner + Tiêu đề & Lịch hiển thị */}
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => onEdit(banner)}
                      className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-surface-border bg-surface-bg transition hover:opacity-85 disabled:opacity-50"
                    >
                      {banner.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={banner.image_url}
                          alt={banner.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="size-5 text-text-muted" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => onEdit(banner)}
                        className="line-clamp-2 text-left text-sm font-semibold leading-snug text-text-main transition hover:text-primary hover:underline disabled:opacity-50"
                      >
                        {banner.title}
                      </button>

                      {banner.link_url && (
                        <p className="mt-0.5 flex items-center gap-1 truncate font-mono text-xs text-text-muted">
                          <ExternalLink className="size-3 shrink-0" />
                          <span className="truncate">{banner.link_url}</span>
                        </p>
                      )}

                      <p className="mt-1 flex items-center gap-1.5 text-xs text-text-sub">
                        <Calendar className="size-3 shrink-0 text-text-muted" />
                        <span className="truncate">
                          {formatSchedule(banner.start_time, banner.end_time)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Hàng 3: Trạng thái + Cụm nút thao tác */}
                  <div className="flex items-center justify-between gap-2 border-t border-surface-border/60 pt-2.5">
                    {banner.is_active ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-status-success/30 bg-status-success-bg px-2.5 py-1 text-xs font-medium text-primary-hover">
                        <span className="size-1.5 rounded-full bg-status-success" />
                        Đang chạy
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface-hover px-2.5 py-1 text-xs font-medium text-text-sub">
                        <span className="size-1.5 rounded-full bg-text-muted" />
                        Đã tắt
                      </span>
                    )}

                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => onToggle(banner)}
                        title={banner.is_active ? "Tạm tắt banner" : "Kích hoạt banner"}
                        aria-label={banner.is_active ? `Tắt ${banner.title}` : `Bật ${banner.title}`}
                        className={`rounded-lg p-2 transition disabled:opacity-50 ${
                          banner.is_active
                            ? "bg-status-warning-bg text-accent-hover hover:bg-status-warning hover:text-white"
                            : "bg-status-success-bg text-status-success hover:bg-status-success hover:text-white"
                        }`}
                      >
                        <Power className="size-4" />
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => onEdit(banner)}
                        title="Sửa"
                        aria-label={`Sửa ${banner.title}`}
                        className="rounded-lg border border-surface-border bg-surface-card p-2 text-text-sub transition hover:bg-surface-hover hover:text-primary disabled:opacity-50"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => onDelete(banner)}
                        title="Xóa"
                        aria-label={`Xóa ${banner.title}`}
                        className="rounded-lg bg-status-error-bg p-2 text-status-error transition hover:bg-status-error hover:text-white disabled:opacity-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop: Bảng đầy đủ (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full table-fixed divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
                <tr>
                  <th scope="col" className="w-[140px] px-4 py-3.5">Ảnh</th>
                  <th scope="col" className="w-[30%] px-4 py-3.5">Tiêu đề & vị trí</th>
                  <th scope="col" className="w-[90px] px-4 py-3.5">Ưu tiên</th>
                  <th scope="col" className="w-[18%] px-4 py-3.5">Thời gian</th>
                  <th scope="col" className="w-[120px] px-4 py-3.5">Trạng thái</th>
                  <th scope="col" className="w-[110px] px-4 py-3.5">Hiển thị</th>
                  <th scope="col" className="w-[148px] px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {banners.map((banner) => (
                  <AdminBannerRow
                    key={banner.id}
                    banner={banner}
                    loading={loading}
                    onEdit={onEdit}
                    onToggle={onToggle}
                    onDelete={onDelete}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Footer phân trang đồng bộ với PostsTable */}
      <footer className="flex flex-col items-center justify-between gap-3 border-t border-surface-border bg-surface-bg px-4 py-3 text-xs text-text-sub sm:flex-row">
        <span>
          Trang <b className="text-text-main">{page}</b> /{" "}
          <b className="text-text-main">{Math.max(1, totalPages)}</b> · Tổng{" "}
          <b className="text-text-main">{total}</b> banner
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft className="size-3.5" /> Trước
          </button>
          <button
            type="button"
            disabled={loading || page >= Math.max(1, totalPages)}
            onClick={() => onPageChange(page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sau <ArrowRight className="size-3.5" />
          </button>
        </div>
      </footer>
    </section>
  );
}