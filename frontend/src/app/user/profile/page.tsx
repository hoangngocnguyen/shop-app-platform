"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  Camera,
  ChevronRight,
  Edit3,
  Hash,
  KeyRound,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";
import { ROUTES, USER_PAGE_TITLES } from "@/constants/routes";
import { useProfileStore } from "@/features/profile/stores";
import EditProfileModal from "@/features/profile/components/EditProfileModal";
import UpdateAvatarModal from "@/features/profile/components/UpdateAvatarModal";
import ChangePasswordModal from "@/features/profile/components/ChangePasswordModal";
import { useAuthStore } from "@/features/auth";
import { confirm } from "@/common/stores/useConfirmStore";
import { toast } from "@/common/stores/useToastStore";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { Skeleton } from "@/components/ui";
import { formatDateParts } from "@/common/utils";

export default function UserProfilePage() {
  const { profile, isLoading, error, fetchProfile, deleteAvatar } = useProfileStore();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [isDeletingAvatar, setIsDeletingAvatar] = useState(false);

  const { user: authUser } = useAuthStore();
  const authProviders = [...(authUser?.providers ?? []), authUser?.provider ?? ""];
  const canChangePassword = authProviders.some(
    (provider) => provider.toUpperCase() === "EMAIL"
  );

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);


  const handleDeleteAvatar = async () => {
    const isConfirmed = await confirm({
      title: "Xóa ảnh đại diện",
      message: "Bạn có chắc muốn xóa ảnh đại diện hiện tại?",
      confirmText: "Xóa ảnh",
      cancelText: "Hủy",
      variant: "danger",
    });

    if (!isConfirmed) return;

    setIsDeletingAvatar(true);
    try {
      await deleteAvatar();
      toast.success("Đã xóa ảnh đại diện");
      await fetchProfile();
    } catch (err) {
      toast.error(parseErrorMessage(err, "Không thể xóa ảnh đại diện."));
    } finally {
      setIsDeletingAvatar(false);
    }
  };

  if (isLoading && !profile) {
    return (
      <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-44" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="flex flex-col items-center rounded-xl border border-surface-border bg-surface-card p-6 lg:col-span-1">
            <Skeleton className="mb-4 h-28 w-28 rounded-full" />
            <Skeleton className="mb-2 h-5 w-36" />
            <Skeleton className="mb-6 h-4 w-24" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
          <div className="space-y-4 rounded-xl border border-surface-border bg-surface-card p-6 lg:col-span-2">
            <Skeleton className="h-6 w-40" />
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg sm:col-span-2" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:space-y-5 sm:px-6 lg:px-8">
        {/* Tiêu đề trang gọn nhẹ đồng bộ với Orders & Address */}
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
            {USER_PAGE_TITLES.PROFILE}
          </h1>
        </div>

        {/* Thông báo lỗi */}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-status-error/25 bg-status-error-bg p-3.5 text-xs text-status-error sm:text-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => fetchProfile()}
              className="shrink-0 rounded-lg bg-status-error px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90"
            >
              Thử lại
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Cột Trái: Ảnh đại diện & Trạng thái */}
          <section className="flex flex-col items-center rounded-xl border border-surface-border bg-surface-card p-6 text-center lg:col-span-1">
            <div className="mb-4 h-28 w-28 overflow-hidden rounded-full border border-surface-border bg-primary-light flex items-center justify-center">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.name || "Avatar"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-12 w-12 text-primary" aria-hidden="true" />
              )}
            </div>

            <h2 className="text-lg font-bold text-text-main">
              {profile?.name || "Chưa cập nhật tên"}
            </h2>
            <p className="mt-1 rounded-md border border-surface-border bg-surface-bg px-2.5 py-0.5 font-mono text-xs text-text-sub">
              ID: {profile?.user_id}
            </p>

            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-status-success/20 bg-status-success-bg px-3 py-1 text-xs font-semibold text-status-success">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đã xác thực</span>
            </div>

            <div className="mt-6 w-full space-y-2.5 pt-5 border-t border-surface-border/70">
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-primary-contrast transition-colors hover:bg-primary-hover sm:text-sm"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Đổi ảnh đại diện</span>
              </button>

              {profile?.avatar_url && (
                <button
                  type="button"
                  onClick={handleDeleteAvatar}
                  disabled={isDeletingAvatar}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface-bg px-4 py-2 text-xs font-medium text-text-sub transition-colors hover:border-status-error/30 hover:bg-status-error-bg hover:text-status-error disabled:opacity-50 sm:text-sm"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Xóa ảnh</span>
                </button>
              )}
            </div>
          </section>

          {/* Cột Phải: Thông tin cá nhân */}
          <section className="rounded-xl border border-surface-border bg-surface-card p-6 lg:col-span-2">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-surface-border pb-4">
              <h2 className="text-base font-bold text-text-main sm:text-lg">
                Thông tin tài khoản
              </h2>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary-light px-3.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-contrast sm:text-sm"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Chỉnh sửa</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-lg border border-surface-border/80 bg-surface-bg p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-text-sub">Họ và tên</span>
                  <span className="mt-0.5 block truncate text-sm font-semibold text-text-main">
                    {profile?.name || "Chưa cập nhật"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-surface-border/80 bg-surface-bg p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <Hash className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-text-sub">Tên người dùng</span>
                  <span className="mt-0.5 block truncate text-sm font-semibold text-text-main">
                    {profile?.username || "Chưa cập nhật"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-surface-border/80 bg-surface-bg p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-text-sub">Email</span>
                  <span className="mt-0.5 block break-all text-sm font-semibold text-text-main">
                    {profile?.email || "Chưa cập nhật"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-surface-border/80 bg-surface-bg p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-text-sub">Số điện thoại</span>
                  <span className="mt-0.5 block text-sm font-semibold text-text-main">
                    {profile?.phone || "Chưa cập nhật"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg border border-surface-border/80 bg-surface-bg p-3.5 sm:col-span-2">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-text-sub">Ngày sinh</span>
                  <span className="mt-0.5 block text-sm font-semibold text-text-main">
                    {profile?.date_of_birth
                      ? formatDateParts(profile.date_of_birth).date
                      : "Chưa cập nhật"}
                  </span>
                </div>
              </div>

              <Link
                href={ROUTES.USER.ADDRESS}
                className="flex items-center justify-between gap-3 rounded-lg border border-surface-border/80 bg-surface-bg p-3.5 transition-colors hover:border-primary/40 hover:bg-primary-light/20 sm:col-span-2"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs text-text-sub">
                      {USER_PAGE_TITLES.ADDRESS}
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-semibold text-text-main">
                      Quản lý danh sách địa chỉ nhận hàng
                    </span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {/* Hàng dưới: Bảo mật tài khoản */}
          <section className="rounded-xl border border-surface-border bg-surface-card p-6 lg:col-span-3">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  {canChangePassword ? (
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <h2 className="text-base font-bold text-text-main">Bảo mật tài khoản</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                    {canChangePassword
                      ? "Đổi mật khẩu bằng cách xác nhận mật khẩu hiện tại."
                      : authProviders.some(Boolean)
                        ? "Tài khoản đăng nhập qua nhà cung cấp ngoài (Google) quản lý mật khẩu tại dịch vụ đó."
                        : "Không xác định được phương thức đăng nhập. Vui lòng đăng nhập lại."}
                  </p>
                </div>
              </div>

              {canChangePassword && (
                <button
                  type="button"
                  onClick={() => setIsChangePasswordModalOpen(true)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-contrast transition-colors hover:bg-primary-hover sm:text-sm"
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  <span>Đổi mật khẩu</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </main>

      <EditProfileModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
      />

      <UpdateAvatarModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
      />

      <ChangePasswordModal
        isOpen={isChangePasswordModalOpen}
        onClose={() => setIsChangePasswordModalOpen(false)}
      />
    </>
  );
}