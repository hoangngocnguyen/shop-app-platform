'use client';

import { CheckCircle2, X } from 'lucide-react';
import { useState } from 'react';
import { ShipperOrder } from '../types';
import { CodCollectionBadge } from './CodCollectionBadge';
import { ProofImagePicker } from './ProofImagePicker';

interface Props {
  order: ShipperOrder | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (orderId: string, file: File, note?: string) => Promise<unknown>;
}

export function ConfirmDeliveryModal({ order, submitting, onClose, onConfirm }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState<string>('');
  const [error, setError] = useState<string>('');

  if (!order) return null;

  const handleSubmit = async () => {
    if (!file) {
      setError('Vui lòng chụp hoặc tải lên ảnh minh chứng giao hàng.');
      return;
    }
    setError('');
    try {
      await onConfirm(order.id, file, note);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Xác nhận giao thất bại');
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
        aria-labelledby="confirm-delivery-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-surface-border bg-surface-card shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-surface-border px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h3 id="confirm-delivery-title" className="text-base font-bold text-text-main sm:text-lg">
                Xác nhận giao thành công
              </h3>
              <p className="text-xs text-text-sub sm:text-sm">Đơn hàng #{order.order_code}</p>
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
          <CodCollectionBadge order={order} />

          <div className="rounded-2xl bg-surface-bg p-3.5 text-sm">
            <p className="font-semibold text-text-main">{order.recipient_name}</p>
            <p className="mt-0.5 text-xs text-text-sub">{order.recipient_phone}</p>
            <p className="mt-1 text-xs text-text-sub">{order.shipping_address}</p>
          </div>

          <ProofImagePicker
            label="Ảnh minh chứng giao hàng (POD)"
            required
            emptyTitle="Chụp hoặc chọn ảnh giao hàng"
            disabled={submitting}
            previewHeightClass="h-52"
            onFileChange={setFile}
            onValidationError={setError}
          />

          <div className="space-y-1.5">
            <label htmlFor="deliver-note" className="block text-sm font-semibold text-text-main">
              Ghi chú giao hàng (không bắt buộc)
            </label>
            <textarea
              id="deliver-note"
              rows={2}
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              placeholder="VD: Đã giao tận tay người nhận / Gửi bảo vệ sảnh..."
              className="w-full rounded-xl border border-surface-border bg-surface-bg px-3.5 py-2.5 text-sm text-text-main outline-none transition placeholder:text-text-muted focus:border-primary focus:bg-white focus:ring-4 focus:ring-primary/10 disabled:opacity-60"
            />
          </div>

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
            disabled={!file || submitting}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:h-11"
          >
            <CheckCircle2 aria-hidden="true" className="size-4" />
            {submitting ? 'Đang tải ảnh & xác nhận...' : 'Hoàn tất giao hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
