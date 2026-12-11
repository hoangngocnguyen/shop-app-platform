"use client";

import { useEffect, useState } from "react";
import {
    AlertCircle,
    Check,
    Loader2,
    MapPin,
    Pencil,
    Plus,
    Trash2,
} from "lucide-react";
import { useShippingAddressStore } from "@/features/shipping-address/stores";
import type {
    ShippingAddressCreate,
    ShippingAddressResponse,
    ShippingAddressUpdate,
} from "@/features/shipping-address/types";
import AddressFormModal from "@/features/shipping-address/components/AddressFormModal";
import { toast } from "@/common/stores/useToastStore";
import { confirm } from "@/common/stores/useConfirmStore";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { USER_PAGE_TITLES } from "@/constants/routes";

export default function ShippingAddressPage() {
    const {
        addresses,
        isLoading,
        error,
        fetchUserAddresses,
        createAddress,
        updateAddress,
        deleteAddress,
    } = useShippingAddressStore();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingAddress, setEditingAddress] =
        useState<ShippingAddressResponse | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        fetchUserAddresses();
    }, [fetchUserAddresses]);

    const handleOpenCreateModal = () => {
        setEditingAddress(null);
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (address: ShippingAddressResponse) => {
        setEditingAddress(address);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingAddress(null);
    };

    const handleSubmitForm = async (
        data: ShippingAddressCreate | ShippingAddressUpdate
    ) => {
        setIsSubmitting(true);
        try {
            if (editingAddress) {
                await updateAddress(editingAddress.id, data as ShippingAddressUpdate);
                toast.success("Cập nhật địa chỉ thành công");
            } else {
                await createAddress(data as ShippingAddressCreate);
                toast.success("Thêm địa chỉ thành công");
            }

            await fetchUserAddresses();
            handleCloseModal();
        } catch (err) {
            toast.error(parseErrorMessage(err, "Không thể lưu địa chỉ giao hàng."));
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteAddress = async (id: number) => {
        const isConfirmed = await confirm({
            title: "Xóa địa chỉ",
            message: "Bạn có chắc muốn xóa địa chỉ này?",
            confirmText: "Xóa",
            cancelText: "Hủy",
            variant: "danger",
        });

        if (!isConfirmed) return;

        setDeletingId(id);
        try {
            await deleteAddress(id);
            toast.success("Đã xóa địa chỉ");
            await fetchUserAddresses();
        } catch (err) {
            toast.error(parseErrorMessage(err, "Không thể xóa địa chỉ này."));
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <>
            <main className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 sm:space-y-5 sm:px-6 lg:px-8">
                {/* Tiêu đề & nút thêm mới gọn nhẹ đồng bộ với trang Đơn hàng */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-xl font-bold tracking-tight text-text-main sm:text-2xl">
                            {USER_PAGE_TITLES.ADDRESS}
                        </h1>
                        <span className="rounded-lg border border-surface-border bg-surface-card px-2.5 py-1 text-xs font-medium text-text-sub">
                            {addresses.length} địa chỉ
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={handleOpenCreateModal}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-contrast transition-colors hover:bg-primary-hover sm:text-sm"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        <span>Thêm địa chỉ mới</span>
                    </button>
                </div>

                {/* Trạng thái Lỗi */}
                {error && (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-status-error/25 bg-status-error-bg p-3.5 text-xs text-status-error sm:text-sm">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => fetchUserAddresses()}
                            className="shrink-0 rounded-lg bg-status-error px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90"
                        >
                            Thử lại
                        </button>
                    </div>
                )}

                {/* Trạng thái Loading */}
                {isLoading && addresses.length === 0 ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map((item) => (
                            <div
                                key={item}
                                className="space-y-2.5 rounded-xl border border-surface-border bg-surface-card p-4 sm:p-5"
                            >
                                <div className="flex items-center gap-3">
                                    <Skeleton className="h-5 w-36" />
                                    <Skeleton className="h-4 w-28" />
                                </div>
                                <Skeleton className="h-4 w-3/4" />
                                <Skeleton className="h-3.5 w-1/2" />
                            </div>
                        ))}
                    </div>
                ) : addresses.length === 0 ? (
                    /* Trạng thái Rỗng */
                    <div className="rounded-xl border border-dashed border-surface-border bg-surface-card p-8">
                        <EmptyState
                            icon={MapPin}
                            title="Chưa có địa chỉ giao hàng"
                            description="Thêm địa chỉ nhận hàng để đặt đơn nhanh hơn."
                            action={
                                <Button onClick={handleOpenCreateModal} size="sm">
                                    Thêm địa chỉ
                                </Button>
                            }
                        />
                    </div>
                ) : (
                    /* Danh sách địa chỉ */
                    <div className="space-y-3">
                        {addresses.map((item) => (
                            <article
                                key={item.id}
                                className={`flex flex-col justify-between gap-4 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:p-5 ${item.is_default
                                        ? "border-primary/40 bg-primary-light/25"
                                        : "border-surface-border bg-surface-card hover:border-primary/30"
                                    }`}
                            >
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-sm font-bold text-text-main sm:text-base">
                                            {item.recipient_name}
                                        </span>
                                        <span className="text-text-muted">·</span>
                                        <span className="text-xs font-medium text-text-sub sm:text-sm">
                                            {item.phone}
                                        </span>
                                        {item.is_default && (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-contrast">
                                                <Check className="h-3 w-3" aria-hidden="true" />
                                                Mặc định
                                            </span>
                                        )}
                                    </div>

                                    <p className="wrap-break-word text-sm text-text-main">
                                        {item.address_line}
                                    </p>

                                    {(item.ward_name || item.province_name) && (
                                        <p className="text-xs text-text-sub">
                                            {[item.ward_name, item.province_name]
                                                .filter(Boolean)
                                                .join(", ")}
                                        </p>
                                    )}
                                </div>

                                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-surface-border/60 pt-3 sm:border-t-0 sm:pt-0">
                                    <button
                                        type="button"
                                        onClick={() => handleOpenEditModal(item)}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface-bg px-3 py-1.5 text-xs font-medium text-text-main transition-colors hover:border-primary hover:text-primary"
                                    >
                                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>Sửa</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleDeleteAddress(item.id)}
                                        disabled={deletingId === item.id}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-status-error/30 bg-status-error-bg px-3 py-1.5 text-xs font-medium text-status-error transition-opacity hover:opacity-90 disabled:opacity-50"
                                    >
                                        {deletingId === item.id ? (
                                            <Loader2
                                                className="h-3.5 w-3.5 animate-spin"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                        <span>Xóa</span>
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </main>

            <AddressFormModal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                editingAddress={editingAddress}
                onSubmit={handleSubmitForm}
                isSubmitting={isSubmitting}
                isFirstAddress={addresses.length === 0}
            />
        </>
    );
}