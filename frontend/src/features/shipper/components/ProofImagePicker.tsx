'use client';

import Image from 'next/image';
import { Camera, ImagePlus, Trash2, Upload } from 'lucide-react';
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
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const previewRef = useRef<string | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraRequestRef = useRef(0);

  useEffect(() => {
    return () => {
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
      cameraRequestRef.current += 1;
      cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream]);

  const closeCamera = () => {
    cameraRequestRef.current += 1;
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    setCameraStream(null);
    setCameraError('');
    setCameraLoading(false);
    setIsCameraOpen(false);
  };

  const openCamera = async () => {
    const requestId = cameraRequestRef.current + 1;
    cameraRequestRef.current = requestId;
    setIsCameraOpen(true);
    setCameraError('');
    setCameraLoading(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ mở camera. Bạn có thể chọn ảnh từ thiết bị.');
      setCameraLoading(false);
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { exact: 'environment' } },
        });
      } catch (error) {
        const rearCameraUnavailable =
          error instanceof Error &&
          (error.name === 'OverconstrainedError' || error.name === 'ConstraintNotSatisfiedError');
        if (!rearCameraUnavailable) throw error;

        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        });
      }

      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      cameraStreamRef.current = stream;
      setCameraStream(stream);
    } catch (error) {
      if (requestId !== cameraRequestRef.current) return;

      const errorName = error instanceof Error ? error.name : '';
      if (errorName === 'NotAllowedError' || errorName === 'SecurityError') {
        setCameraError('Bạn chưa cấp quyền camera cho trình duyệt. Hãy cho phép truy cập camera rồi thử lại.');
      } else if (errorName === 'NotFoundError' || errorName === 'OverconstrainedError') {
        setCameraError('Không tìm thấy camera phù hợp trên thiết bị này.');
      } else if (errorName === 'NotReadableError') {
        setCameraError('Camera đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó rồi thử lại.');
      } else {
        setCameraError('Không thể mở camera. Hãy kiểm tra quyền truy cập và thử lại.');
      }
    } finally {
      if (requestId === cameraRequestRef.current) {
        setCameraLoading(false);
      }
    }
  };

  const handleClear = () => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setFileName('');
    setPreview(null);
    onFileChange(null);
  };

  const acceptFile = (selected: File) => {
    onValidationError('');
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

  const handleSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    e.target.value = '';
    if (selected) acceptFile(selected);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (
      !video ||
      video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      !video.videoWidth ||
      !video.videoHeight
    ) {
      setCameraError('Camera chưa sẵn sàng. Vui lòng đợi một chút rồi chụp lại.');
      return;
    }

    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');

    if (!context) {
      setCameraError('Không thể xử lý ảnh từ camera. Vui lòng thử lại.');
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('Không thể tạo ảnh. Vui lòng chụp lại.');
        return;
      }

      const file = new File([blob], `delivery-proof-${Date.now()}.jpg`, {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });
      acceptFile(file);
      closeCamera();
    }, 'image/jpeg', 0.82);
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-text-main">
        {label} {required && <span className="text-status-error">*</span>}
      </label>
      {isCameraOpen ? (
        <div className="space-y-3">
          <div className={`relative ${previewHeightClass} w-full overflow-hidden rounded-2xl bg-slate-950`}>
            {cameraStream && (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                aria-label="Khung xem trước camera"
                className="size-full object-cover"
              />
            )}
            {(cameraLoading || !cameraStream) && (
              <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-white">
                {cameraLoading
                  ? 'Đang mở camera...'
                  : cameraError
                    ? 'Camera chưa sẵn sàng'
                    : 'Đang chờ camera...'}
              </div>
            )}
          </div>
          {cameraError && (
            <p
              role="alert"
              className="rounded-xl border border-status-error/25 bg-status-error-bg px-3.5 py-3 text-sm text-red-700"
            >
              {cameraError}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={closeCamera}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-surface-border bg-white px-3 text-sm font-semibold text-text-sub transition hover:bg-surface-hover"
            >
              Đóng camera
            </button>
            <button
              type="button"
              onClick={capturePhoto}
              disabled={!cameraStream || cameraLoading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera aria-hidden="true" className="size-4" />
              Chụp ảnh
            </button>
          </div>
        </div>
      ) : !preview ? (
        <div className="rounded-xl border border-dashed border-surface-border bg-surface-bg p-3.5 sm:p-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
              <ImagePlus aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text-main">{emptyTitle}</p>
              <p className="mt-1 text-xs text-text-sub">{emptySubtitle}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void openCamera()}
              disabled={disabled}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-contrast shadow-brand-sm transition hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera aria-hidden="true" className="size-4" />
              Chụp ảnh
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={disabled}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-surface-border bg-white px-3.5 text-sm font-semibold text-text-main transition hover:border-primary/40 hover:bg-primary-light/50 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring-brand disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload aria-hidden="true" className="size-4" />
              Chọn ảnh từ thiết bị
            </button>
          </div>
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleSelect}
            disabled={disabled}
            className="sr-only"
          />
        </div>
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
