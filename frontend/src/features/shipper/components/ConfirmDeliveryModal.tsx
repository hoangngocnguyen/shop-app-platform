'use client';

import Image from 'next/image';
import { CheckCircle2, ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ShipperOrder } from '../types';

interface Props {
  order: ShipperOrder | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (orderId: string, file: File) => Promise<void>;
}

export function ConfirmDeliveryModal({ order, submitting, onClose, onConfirm }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    };
  }, []);

  if (!order) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    setError('');
    if (!selected) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) {
      setError('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.');
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setError('Dung lượng ảnh tối đa 5MB.');
      return;
    }

    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }
    const objectUrl = URL.createObjectURL(selected);
    previewRef.current = objectUrl;
    setFile(selected);
    setPreview(objectUrl);
  };

  const handleSubmit = async () => {
    if (!file) {
      setError('Vui lòng chụp hoặc tải lên ảnh minh chứng giao hàng.');
      return;
    }
    try {
      await onConfirm(order.id, file);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Xác nhận giao thất bại');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-delivery-title"
        className="w-full max-w-lg space-y-5 rounded-3xl border border-surface-border bg-surface-card p-5 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-primary-light text-primary">
              <CheckCircle2 aria-hidden="true" className="size-5" />
            </span>
            <h3 id="confirm-delivery-title" className="mt-4 text-lg font-bold text-text-main">
              Xác nhận giao hàng
            </h3>
            <p className="mt-1 text-sm text-text-sub">Đơn hàng #{order.order_code}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Đóng hộp thoại"
            className="rounded-xl p-2 text-text-muted transition hover:bg-surface-hover hover:text-text-main focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:opacity-50"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="rounded-2xl bg-surface-bg p-4 text-sm">
          <p className="font-semibold text-text-main">{order.recipient_name}</p>
          <p className="mt-1 text-text-sub">{order.recipient_phone}</p>
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-semibold text-text-main">
            Ảnh minh chứng giao hàng <span className="text-status-error">*</span>
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-surface-border bg-surface-bg px-4 py-6 text-center transition hover:border-primary/40 hover:bg-primary-light/50">
            <ImagePlus aria-hidden="true" className="size-7 text-primary" />
            <span className="mt-2 text-sm font-semibold text-text-main">
              {file ? file.name : 'Chọn ảnh minh chứng'}
            </span>
            <span className="mt-1 text-xs text-text-sub">JPG, PNG hoặc WEBP · tối đa 5MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
          {preview && (
            <div className="relative mt-3 h-48 w-full overflow-hidden rounded-2xl border border-surface-border">
              <Image
                src={preview}
                alt="Ảnh minh chứng giao hàng"
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-status-error">{error}</p>}
        </div>

        <div className="flex flex-col-reverse justify-end gap-2 pt-1 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="h-11 rounded-xl border border-surface-border px-5 text-sm font-semibold text-text-sub transition hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!file || submitting}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 aria-hidden="true" className="size-4" />
            {submitting ? 'Đang tải ảnh...' : 'Hoàn tất giao hàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
