'use client';

import { AlertTriangle, X, XCircle } from 'lucide-react';
import { useState } from 'react';
import {
  DELIVERY_FAIL_REASONS,
  DeliveryFailReasonCode,
  ReportDeliveryFailurePayload,
  ShipperOrder,
} from '../types';
import { ProofImagePicker } from './ProofImagePicker';

interface FailDeliveryModalProps {
  order: ShipperOrder | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (orderId: string, payload: ReportDeliveryFailurePayload) => Promise<unknown>;
}

export function FailDeliveryModal({
  order,
  submitting,
  onClose,
  onSubmit,
}: FailDeliveryModalProps) {
  const [reasonCode, setReasonCode] = useState<DeliveryFailReasonCode | ''>('');
  const [note, setNote] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>('');

  if (!order) return null;

  const nextAttempt = (order.failed_delivery_count ?? 0) + 1;
  const isFinalAttempt = nextAttempt >= 3;

  const handleSubmit = async () => {
    if (!reasonCode) {
      setError('Vui lòng chọn lý do giao hàng thất bại.');
      return;
    }
    setError('');
    try {
      await onSubmit(order.id, {
        reason_code: reasonCode,
        note,
        proofImage: file,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Không thể báo cáo giao thất bại');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fail-delivery-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-surface-border bg-surface-card shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-surface-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
              <XCircle aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h3 id="fail-delivery-title" className="text-base font-bold text-text-main sm:text-lg">
                Báo giao hàng thất bại
              </h3>
              <p className="text-xs text-text-sub sm:text-sm">
                Đơn #{order.order_code} · Lần thử {nextAttempt}/3
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng hộp thoại"
            className="rounded-xl p-2 text-text-muted transition hover:bg-surface-hover hover:text-text-main disabled:opacity-50"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
          <div
            className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
              isFinalAttempt
                ? 'border-rose-300 bg-rose-50 text-rose-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <AlertTriangle
              aria-hidden="true"
              className={`mt-0.5 size-4 shrink-0 ${
                isFinalAttempt ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <div>
              <p className="font-bold">
                {isFinalAttempt
                  ? 'Cảnh báo: Đây là lần giao thất bại thứ 3/3'
                  : `Lần giao thất bại ${nextAttempt}/3`}
              </p>
              <p className="mt-0.5 leading-relaxed">
                {isFinalAttempt
                  ? 'Sau khi xác nhận, hệ thống sẽ tự động chuyển đơn sang trạng thái Hoàn trả.'
                  : 'Đơn hàng sẽ được trả về danh sách chờ giao lại để hẹn giao lần tiếp theo.'}
              </p>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-text-main">
              Chọn lý do thất bại <span className="text-status-error">*</span>
            </legend>
            <div className="grid gap-2">
              {DELIVERY_FAIL_REASONS.map((option) => {
                const selected = reasonCode === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition ${
                      selected
                        ? 'border-rose-400 bg-rose-50/70 ring-2 ring-rose-200'
                        : 'border-surface-border bg-white hover:border-rose-200 hover:bg-surface-bg'
                    }`}
                  >
                    <input
                      type="radio"
                      name="fail_reason"
                      value={option.value}
                      checked={selected}
                      onChange={() => {
                        setReasonCode(option.value);
                        setError('');
                      }}
                      disabled={submitting}
                      className="mt-1 size-4 accent-rose-600"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-text-main">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-text-sub">
                        {option.helper}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="fail-detail-note" className="block text-sm font-semibold text-text-main">
              Ghi chú chi tiết (tùy chọn)
            </label>
            <textarea
              id="fail-detail-note"
              rows={2}
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              placeholder="VD: Đã gọi 3 lần lúc 14h20 không bắt máy, khách hẹn giao lại sáng mai..."
              className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-sm text-text-main outline-none transition placeholder:text-text-muted focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10 disabled:opacity-60"
            />
          </div>

          <ProofImagePicker
            label="Ảnh minh chứng (lịch sử cuộc gọi / trước cửa nhà)"
            emptyTitle="Đính kèm ảnh minh chứng (không bắt buộc)"
            disabled={submitting}
            clearLabel="Xóa ảnh"
            previewHeightClass="h-44"
            onFileChange={setFile}
            onValidationError={setError}
          />

          {error && (
            <p role="alert" className="rounded-xl border border-status-error/25 bg-status-error-bg px-3.5 py-2.5 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-surface-border bg-surface-bg/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-12 rounded-xl border border-surface-border bg-white px-5 text-sm font-semibold text-text-sub transition hover:bg-surface-hover disabled:opacity-50 sm:h-11"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={!reasonCode || submitting}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 sm:h-11"
          >
            <XCircle aria-hidden="true" className="size-4" />
            {submitting ? 'Đang gửi báo cáo...' : 'Xác nhận giao thất bại'}
          </button>
        </div>
      </div>
    </div>
  );
}
