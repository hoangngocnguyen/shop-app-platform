'use client';

import Image from 'next/image';
import { Camera, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { validateProofImageFile } from '../utils';

interface ProofImagePickerProps {
  label: string;
  required?: boolean;
  emptyTitle: string;
  emptySubtitle?: string;
  disabled?: boolean;
  clearLabel?: string;
  previewHeightClass?: string;
  onFileChange: (file: File | null) => void;
  onValidationError: (message: string) => void;
}

export function ProofImagePicker({
  label,
  required = false,
  emptyTitle,
  emptySubtitle = 'JPG, PNG hoặc WEBP · tối đa 5MB',
  disabled = false,
  clearLabel = 'Chọn lại',
  previewHeightClass = 'h-48',
  onFileChange,
  onValidationError,
}: ProofImagePickerProps) {
  const [fileName, setFileName] = useState<string>('');
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
    };
  }, []);

  const handleClear = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setFileName('');
    setPreview(null);
    onFileChange(null);
  };

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    onValidationError('');
    if (!selected) return;

    const validationError = validateProofImageFile(selected);
    if (validationError) {
      onValidationError(validationError);
      return;
    }

    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }
    const objectUrl = URL.createObjectURL(selected);
    previewRef.current = objectUrl;
    setFileName(selected.name);
    setPreview(objectUrl);
    onFileChange(selected);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-text-main">
        {label} {required && <span className="text-status-error">*</span>}
      </label>
      {!preview ? (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-surface-border bg-surface-bg px-4 py-5 text-center transition hover:border-primary/40 hover:bg-primary-light/50">
          <Camera aria-hidden="true" className="size-7 text-primary" />
          <span className="mt-2 text-sm font-semibold text-text-main">{emptyTitle}</span>
          <span className="mt-1 text-xs text-text-sub">{emptySubtitle}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handleSelect}
            disabled={disabled}
            className="sr-only"
          />
        </label>
      ) : (
        <div className="space-y-1.5">
          <div
            className={`relative ${previewHeightClass} w-full overflow-hidden rounded-2xl border border-surface-border bg-slate-100`}
          >
            <Image
              src={preview}
              alt="Xem trước ảnh minh chứng"
              fill
              unoptimized
              className="object-cover"
            />
            <button
              type="button"
              onClick={handleClear}
              disabled={disabled}
              aria-label={clearLabel}
              className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-xl bg-slate-900/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-slate-900 disabled:opacity-50"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
              {clearLabel}
            </button>
          </div>
          {fileName && <p className="truncate text-xs text-text-sub">Tệp đã chọn: {fileName}</p>}
        </div>
      )}
    </div>
  );
}
