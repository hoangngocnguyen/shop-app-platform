"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
    AlertCircle,
    ArrowLeft,
    Check,
    CheckCircle2,
    Clock,
    Copy,
    Loader2,
    QrCode,
    RefreshCw,
    ShieldCheck,
} from "lucide-react";
import { toast } from "@/common/stores/useToastStore";
import { orderApi } from "@/features/orders/api";
import { PAYMENT_STATUS } from "@/features/orders/types";
import { paymentApi } from "@/features/payment/api";
import type { SepayQrData } from "@/features/payment/types";
import { parseErrorMessage } from "@/lib/axios/parseError";

const PAYMENT_SESSION_SECONDS = 5 * 60;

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

function SepayPaymentContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const orderId = searchParams.get("order_id") ?? "";

    const [qrData, setQrData] = useState<SepayQrData | null>(null);
    const [isLoading, setIsLoading] = useState(Boolean(orderId));
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(
        orderId ? null : "Không tìm thấy mã đơn hàng để thanh toán.",
    );
    const [isPaid, setIsPaid] = useState(false);
    const [copiedField, setCopiedField] = useState<string | null>(null);
    const [remainingSeconds, setRemainingSeconds] = useState(PAYMENT_SESSION_SECONDS);

    const isExpired = !isLoading && !isPaid && qrData !== null && remainingSeconds <= 0;

    const fetchSessionData = useCallback(async () => {
        const order = await orderApi.getOrderById(orderId);
        if (order?.payment_status === PAYMENT_STATUS.PAID) {
            return { paid: true as const, qrData: null };
        }
        const payment = await paymentApi.createPayment({ order_id: orderId });
        if (!payment?.qr_data) {
            throw new Error("Không thể khởi tạo mã QR SePay cho đơn hàng này.");
        }
        return { paid: false as const, qrData: payment.qr_data };
    }, [orderId]);

    const handleRefreshSession = useCallback(async () => {
        if (!orderId) return;
        setIsRefreshing(true);
        setErrorMessage(null);
        try {
            const result = await fetchSessionData();
            if (result.paid) {
                setIsPaid(true);
                router.replace(`/checkout/success?order_id=${encodeURIComponent(orderId)}`);
                return;
            }
            setQrData(result.qrData);
            setRemainingSeconds(getRemainingSecondsFromExpiresAt(result.qrData.expires_at));
        } catch (err) {
            setErrorMessage(
                parseErrorMessage(err, "Không thể tải thông tin thanh toán SePay VietQR."),
            );
        } finally {
            setIsRefreshing(false);
        }
    }, [fetchSessionData, orderId, router]);

    useEffect(() => {
        if (!orderId) return;
        let isCancelled = false;

        const initSession = async () => {
            try {
                const result = await fetchSessionData();
                if (isCancelled) return;
                if (result.paid) {
                    setIsPaid(true);
                    router.replace(`/checkout/success?order_id=${encodeURIComponent(orderId)}`);
                    return;
                }
                setQrData(result.qrData);
                setRemainingSeconds(getRemainingSecondsFromExpiresAt(result.qrData.expires_at));
            } catch (err) {
                if (isCancelled) return;
                setErrorMessage(
                    parseErrorMessage(err, "Không thể tải thông tin thanh toán SePay VietQR."),
                );
            } finally {
                if (!isCancelled) {
                    setIsLoading(false);
                }
            }
        };

        void initSession();
        return () => {
            isCancelled = true;
        };
    }, [fetchSessionData, orderId, router]);

    // Đếm ngược phiên thanh toán 5 phút
    useEffect(() => {
        if (isLoading || isPaid || isExpired || !qrData) {
            return;
        }

        const timerId = window.setInterval(() => {
            setRemainingSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);

        return () => window.clearInterval(timerId);
    }, [isExpired, isLoading, isPaid, qrData]);

    // Tự động polling trạng thái thanh toán mỗi 3 giây
    useEffect(() => {
        if (!orderId || isLoading || isPaid || isExpired || !qrData) {
            return;
        }

        let isCancelled = false;
        const intervalId = window.setInterval(async () => {
            try {
                const updatedOrder = await orderApi.getOrderById(orderId);
                if (!isCancelled && updatedOrder?.payment_status === PAYMENT_STATUS.PAID) {
                    setIsPaid(true);
                    toast.success("Thanh toán SePay VietQR thành công!");
                    router.replace(`/checkout/success?order_id=${encodeURIComponent(orderId)}`);
                }
            } catch {
                // Bỏ qua lỗi polling tạm thời
            }
        }, 3000);

        return () => {
            isCancelled = true;
            window.clearInterval(intervalId);
        };
    }, [isExpired, isLoading, isPaid, orderId, qrData, router]);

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

    if (isLoading) {
        return (
            <main className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-4 py-12">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="mt-3 text-sm font-medium text-text-sub">
                    Đang khởi tạo phiên thanh toán SePay VietQR...
                </p>
            </main>
        );
    }

    if (errorMessage || !qrData) {
        return (
            <main className="mx-auto max-w-xl px-4 py-14">
                <div className="rounded-2xl border border-surface-border bg-surface-card p-6 text-center shadow-brand-sm">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-error-bg text-status-error">
                        <AlertCircle className="h-6 w-6" />
                    </div>
                    <h1 className="mt-4 text-lg font-bold text-text-main">
                        Không thể mở trang thanh toán VietQR
                    </h1>
                    <p className="mt-1.5 text-sm text-text-sub">
                        {errorMessage || "Phiên thanh toán không hợp lệ hoặc đơn hàng không tồn tại."}
                    </p>
                    <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                        {orderId && (
                            <button
                                type="button"
                                onClick={() => void handleRefreshSession()}
                                disabled={isRefreshing}
                                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover disabled:opacity-60"
                            >
                                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                                <span>Thử lại</span>
                            </button>
                        )}
                        <Link
                            href="/user/orders"
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-surface-border bg-surface-card px-4 py-2.5 text-sm font-medium text-text-main transition hover:bg-surface-hover"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span>Về Lịch sử đơn hàng</span>
                        </Link>
                    </div>
                </div>
            </main>
        );
    }

    const transferFields = [
        { key: "bank", label: "Ngân hàng", value: qrData.bank_code, copyable: false },
        { key: "account_number", label: "Số tài khoản", value: qrData.account_number, copyable: true },
        { key: "account_name", label: "Chủ tài khoản", value: qrData.account_name || "-", copyable: false },
        {
            key: "amount",
            label: "Số tiền",
            value: formatMoney(qrData.amount),
            copyValue: String(Number(qrData.amount)),
            copyable: true,
        },
        { key: "content", label: "Nội dung chuyển khoản", value: qrData.transfer_content, copyable: true },
    ];

    return (
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:py-10">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary">
                        <QrCode className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="text-xl font-bold text-text-main sm:text-2xl">
                            Thanh toán SePay VietQR
                        </h1>
                        <p className="mt-0.5 text-xs text-text-sub sm:text-sm">
                            Đơn hàng{" "}
                            <span className="font-mono font-semibold text-text-main">{orderId}</span>{" "}
                            - Quét mã bằng ứng dụng ngân hàng để thanh toán
                        </p>
                    </div>
                </div>

                <Link
                    href="/user/orders"
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-surface-border bg-surface-card px-3.5 py-2 text-xs font-medium text-text-main transition hover:bg-surface-hover sm:text-sm"
                >
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                    <span>Lịch sử đơn hàng</span>
                </Link>
            </div>

            {isPaid ? (
                <div className="rounded-2xl border border-status-success/30 bg-status-success-bg p-8 text-center">
                    <CheckCircle2 className="mx-auto h-12 w-12 text-status-success" />
                    <h2 className="mt-3 text-lg font-bold text-text-main">
                        Đã nhận thanh toán thành công!
                    </h2>
                    <p className="mt-1 text-sm text-text-sub">
                        Đang chuyển hướng sang trang xác nhận đơn hàng...
                    </p>
                </div>
            ) : isExpired ? (
                <div className="rounded-2xl border border-status-warning/30 bg-status-warning-bg p-8 text-center">
                    <Clock className="mx-auto h-12 w-12 text-status-warning" />
                    <h2 className="mt-3 text-lg font-bold text-text-main">
                        Phiên chờ thanh toán đã hết hạn (5 phút)
                    </h2>
                    <p className="mt-1.5 text-sm text-text-sub">
                        Bấm làm mới để tạo phiên QR mới, hoặc quay lại Lịch sử đơn hàng để thanh toán sau.
                    </p>
                    <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                        <button
                            type="button"
                            disabled={isRefreshing}
                            onClick={() => void handleRefreshSession()}
                            className="inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover disabled:opacity-50"
                        >
                            <RefreshCw className={`h-4 w-4 shrink-0 ${isRefreshing ? "animate-spin" : ""}`} />
                            <span>{isRefreshing ? "Đang làm mới..." : "Làm mới mã QR"}</span>
                        </button>
                        <Link
                            href="/user/orders"
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-surface-border bg-surface-card px-5 py-2.5 text-sm font-medium text-text-main transition hover:bg-surface-hover"
                        >
                            Để sau, về Lịch sử đơn hàng
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                    {/* Cột trái: Mã QR & Đếm ngược */}
                    <section className="flex flex-col items-center justify-center rounded-2xl border border-surface-border bg-surface-card p-6 shadow-brand-sm lg:col-span-5">
                        <div
                            className={`mb-5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${remainingSeconds <= 60
                                    ? "bg-status-warning-bg text-status-warning"
                                    : "bg-primary-light text-primary"
                                }`}
                        >
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            <span>Thời gian còn lại: {formatCountdown(remainingSeconds)}</span>
                        </div>

                        <div className="rounded-2xl border border-surface-border bg-white p-3 shadow-xs">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={qrData.qr_url}
                                alt={`Mã VietQR thanh toán đơn ${orderId}`}
                                className="h-64 w-64 object-contain sm:h-72 sm:w-72"
                            />
                        </div>

                        <div className="mt-5 flex items-center justify-center gap-2 text-center text-xs font-medium text-primary sm:text-sm">
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                            <span>Đang chờ xác nhận chuyển khoản tự động...</span>
                        </div>
                    </section>

                    {/* Cột phải: Thông tin chuyển khoản thủ công & Hướng dẫn */}
                    <section className="flex flex-col justify-between gap-5 rounded-2xl border border-surface-border bg-surface-card p-6 shadow-brand-sm lg:col-span-7">
                        <div>
                            <h2 className="text-base font-bold text-text-main">
                                Thông tin chuyển khoản
                            </h2>
                            <p className="mt-1 text-xs text-text-sub sm:text-sm">
                                Nếu không quét được mã QR, vui lòng chuyển khoản thủ công theo đúng thông tin bên dưới:
                            </p>

                            <div className="mt-4 divide-y divide-surface-border/70 rounded-xl border border-surface-border bg-surface-bg/60 px-4">
                                {transferFields.map((item) => {
                                    const isContent = item.key === "content";
                                    return (
                                        <div
                                            key={item.key}
                                            className={`flex gap-3 py-3 text-sm ${isContent
                                                    ? "flex-col items-start gap-1 sm:flex-row sm:items-center sm:justify-between"
                                                    : "items-center justify-between"
                                                }`}
                                        >
                                            <span className="shrink-0 text-text-muted">
                                                {item.label}
                                            </span>
                                            <div className="flex w-full min-w-0 items-center justify-end gap-2 sm:w-auto">
                                                <span
                                                    className={`font-semibold text-text-main ${isContent
                                                            ? "break-all font-mono text-primary"
                                                            : "text-right"
                                                        }`}
                                                >
                                                    {item.value}
                                                </span>
                                                {item.copyable && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleCopy(
                                                                item.key,
                                                                item.copyValue ?? item.value,
                                                            )
                                                        }
                                                        aria-label={`Sao chép ${item.label}`}
                                                        className="shrink-0 cursor-pointer rounded-md p-1.5 text-primary transition hover:bg-primary-light"
                                                    >
                                                        {copiedField === item.key ? (
                                                            <Check className="h-4 w-4" />
                                                        ) : (
                                                            <Copy className="h-4 w-4" />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary-light/40 p-3.5 text-xs text-text-sub sm:text-sm">
                                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                                <p className="leading-relaxed">
                                    Vui lòng giữ nguyên <strong>nội dung chuyển khoản</strong> và{" "}
                                    <strong>số tiền</strong>. Hệ thống sẽ tự động chuyển trang ngay khi nhận được tiền.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                <button
                                    type="button"
                                    disabled={isRefreshing}
                                    onClick={() => void handleRefreshSession()}
                                    className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-surface-border bg-surface-card px-4 text-sm font-medium text-text-main transition hover:bg-surface-hover disabled:opacity-50"
                                >
                                    <RefreshCw className={`h-4 w-4 shrink-0 ${isRefreshing ? "animate-spin" : ""}`} />
                                    <span>{isRefreshing ? "Đang làm mới..." : "Làm mới mã QR"}</span>
                                </button>
                                <Link
                                    href="/user/orders"
                                    className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-surface-hover px-4 text-sm font-medium text-text-main transition hover:bg-surface-border/40"
                                >
                                    Thanh toán sau
                                </Link>
                            </div>
                        </div>
                    </section>
                </div>
            )}
        </main>
    );
}

export default function SepayPaymentPage() {
    return (
        <Suspense
            fallback={
                <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-12">
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                </main>
            }
        >
            <SepayPaymentContent />
        </Suspense>
    );
}
