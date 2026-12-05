"use client";

import { useEffect, useState } from "react";
import { Check, CheckCircle2, Clock, Copy, Loader2, QrCode, RefreshCw, X } from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { orderApi } from "@/features/orders/api";
import { PAYMENT_STATUS, type OrderDetailResponse } from "@/features/orders/types";
import type { SepayQrData } from "@/features/payment/types";

const PAYMENT_SESSION_SECONDS = 5 * 60;

interface SepayQrModalProps {
    isOpen: boolean;
    orderId: string;
    qrData: SepayQrData | null;
    onClose: () => void;
    onPaymentSuccess?: (updatedOrder: OrderDetailResponse) => void;
    onRefreshQr?: () => Promise<void>;
}

const getRemainingSecondsFromExpiresAt = (expiresAt?: string): number => {
    if (!expiresAt) return PAYMENT_SESSION_SECONDS;
    const targetMs = Date.parse(expiresAt);
    if (Number.isNaN(targetMs)) return PAYMENT_SESSION_SECONDS;
    return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
};

const formatMoney = (value: number | string) => {
    const numericValue = typeof value === "number" ? value : Number(value ?? 0);
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(numericValue);
};

const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

export default function SepayQrModal({
    isOpen,
    orderId,
    qrData,
    onClose,
    onPaymentSuccess,
    onRefreshQr,
}: SepayQrModalProps) {
    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [isPaid, setIsPaid] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [remainingSeconds, setRemainingSeconds] = useState(() =>
        getRemainingSecondsFromExpiresAt(qrData?.expires_at)
    );
    const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
    const [prevExpiresAt, setPrevExpiresAt] = useState(qrData?.expires_at);

    if (isOpen !== prevIsOpen || qrData?.expires_at !== prevExpiresAt) {
        setPrevIsOpen(isOpen);
        setPrevExpiresAt(qrData?.expires_at);
        if (!isOpen) {
            setIsPaid(false);
            setRemainingSeconds(PAYMENT_SESSION_SECONDS);
        } else {
            setRemainingSeconds(getRemainingSecondsFromExpiresAt(qrData?.expires_at));
        }
    }

    const isExpired = remainingSeconds <= 0;

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                onClose();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    // Đếm ngược phiên chờ thanh toán 5 phút
    useEffect(() => {
        if (!isOpen || isPaid || isExpired) {
            return;
        }

        const timerId = window.setInterval(() => {
            setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);

        return () => window.clearInterval(timerId);
    }, [isOpen, isPaid, isExpired]);

    // Tự động kiểm tra trạng thái thanh toán mỗi 3 giây khi đang mở mã QR và chưa hết hạn
    useEffect(() => {
        if (!isOpen || !orderId || isPaid || isExpired) {
            return;
        }

        let isCancelled = false;
        const intervalId = window.setInterval(async () => {
            try {
                const updatedOrder = await orderApi.getOrderById(orderId);
                if (!isCancelled && updatedOrder?.payment_status === PAYMENT_STATUS.PAID) {
                    setIsPaid(true);
                    toast.success("Thanh toán SePay VietQR thành công!");
                    onPaymentSuccess?.(updatedOrder);
                }
            } catch {
                // Bỏ qua lỗi polling tạm thời để thử lại ở chu kỳ tiếp theo
            }
        }, 3000);

        return () => {
            isCancelled = true;
            window.clearInterval(intervalId);
        };
    }, [isOpen, isPaid, isExpired, onPaymentSuccess, orderId]);

    if (!isOpen || !qrData) {
        return null;
    }

    const handleCopy = async (field: string, value: string) => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(field);
            toast.success("Đã sao chép vào bộ nhớ tạm");
            window.setTimeout(() => setCopiedField(null), 1800);
        } catch {
            toast.error("Không thể sao chép, vui lòng copy thủ công");
        }
    };

    const transferFields = [
        { key: "bank", label: "Ngân hàng", value: qrData.bank_code, copyable: false },
        { key: "account_number", label: "Số tài khoản", value: qrData.account_number, copyable: true },
        { key: "account_name", label: "Chủ tài khoản", value: qrData.account_name || "—", copyable: false },
        { key: "amount", label: "Số tiền", value: formatMoney(qrData.amount), copyValue: String(Number(qrData.amount)), copyable: true },
        { key: "content", label: "Nội dung CK", value: qrData.transfer_content, copyable: true },
    ];

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sepay-qr-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
            <div className="relative w-full max-w-md rounded-2xl border border-surface-border bg-surface-card p-5 sm:p-6 shadow-brand-md">
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Đóng cửa sổ thanh toán QR"
                    className="absolute right-4 top-4 rounded-lg p-1.5 text-text-muted hover:bg-surface-hover hover:text-text-main transition-colors cursor-pointer"
                >
                    <X className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-2.5 pr-8">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <QrCode className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 id="sepay-qr-title" className="text-base font-bold text-text-main">
                            Thanh toán SePay VietQR
                        </h2>
                        <p className="text-xs text-text-sub">
                            Quét mã bằng ứng dụng ngân hàng để thanh toán
                        </p>
                    </div>
                </div>

                {isPaid ? (
                    <div className="mt-6 flex flex-col items-center rounded-xl border border-status-success/30 bg-status-success-bg p-6 text-center">
                        <CheckCircle2 className="h-12 w-12 text-status-success" />
                        <p className="mt-3 text-base font-bold text-text-main">
                            Đã nhận thanh toán thành công!
                        </p>
                        <p className="mt-1 text-xs text-text-sub">
                            Đơn hàng <span className="font-mono font-semibold">{orderId}</span> đã được xác nhận thanh toán.
                        </p>
                        <button
                            type="button"
                            onClick={onClose}
                            className="mt-4 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-contrast hover:bg-primary-hover transition-colors cursor-pointer"
                        >
                            Hoàn tất
                        </button>
                    </div>
                ) : isExpired ? (
                    <div className="mt-6 flex flex-col items-center rounded-xl border border-status-warning/30 bg-status-warning-bg p-6 text-center">
                        <Clock className="h-11 w-11 text-status-warning" />
                        <p className="mt-3 text-base font-bold text-text-main">
                            Phiên chờ thanh toán đã hết hạn (5 phút)
                        </p>
                        <p className="mt-1 text-xs text-text-sub">
                            Vui lòng làm mới phiên thanh toán để tiếp tục quét mã QR, hoặc kiểm tra lại trong Lịch sử đơn hàng.
                        </p>
                        <div className="mt-4 flex w-full gap-2">
                            <button
                                type="button"
                                disabled={isRefreshing}
                                onClick={async () => {
                                    if (onRefreshQr) {
                                        setIsRefreshing(true);
                                        try {
                                            await onRefreshQr();
                                        } finally {
                                            setIsRefreshing(false);
                                        }
                                    } else {
                                        setRemainingSeconds(PAYMENT_SESSION_SECONDS);
                                    }
                                }}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-contrast hover:bg-primary-hover transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                                <span>{isRefreshing ? "Đang làm mới..." : "Làm mới mã QR"}</span>
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-xl border border-surface-border bg-surface-card px-4 py-2.5 text-sm font-medium text-text-main hover:bg-surface-hover transition-colors cursor-pointer"
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="mt-4 flex flex-col items-center rounded-xl border border-surface-border bg-white p-4">
                            <div
                                className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                                    remainingSeconds <= 60
                                        ? "bg-status-warning-bg text-status-warning"
                                        : "bg-primary-light text-primary"
                                }`}
                            >
                                <Clock className="h-3.5 w-3.5" />
                                <span>Thời gian còn lại: {formatCountdown(remainingSeconds)}</span>
                            </div>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={qrData.qr_url}
                                alt={`Mã VietQR thanh toán đơn ${orderId}`}
                                className="h-56 w-56 object-contain"
                            />
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-primary font-medium">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Đang chờ hệ thống xác nhận chuyển khoản...</span>
                            </div>
                        </div>

                        <div className="mt-4 space-y-2 rounded-xl border border-surface-border bg-surface-bg/60 p-3.5">
                            {transferFields.map((item) => (
                                <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                                    <span className="text-text-muted shrink-0">{item.label}</span>
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-semibold text-text-main truncate">
                                            {item.value}
                                        </span>
                                        {item.copyable && (
                                            <button
                                                type="button"
                                                onClick={() => handleCopy(item.key, item.copyValue ?? item.value)}
                                                aria-label={`Sao chép ${item.label}`}
                                                className="rounded-md p-1 text-primary hover:bg-primary-light transition-colors cursor-pointer shrink-0"
                                            >
                                                {copiedField === item.key ? (
                                                    <Check className="h-3.5 w-3.5" />
                                                ) : (
                                                    <Copy className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <p className="mt-3 text-[11px] leading-relaxed text-text-muted text-center">
                            Vui lòng giữ nguyên <strong>nội dung chuyển khoản</strong> và <strong>số tiền</strong> để hệ thống tự động xác nhận đơn hàng.
                        </p>
                    </>
                )}
            </div>
        </div>
    );
}
