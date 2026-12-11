"use client";

import { useEffect } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

export interface ReviewImageViewerState {
  images: string[];
  index: number;
}

interface ReviewImageViewerModalProps {
  viewer: ReviewImageViewerState | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function ReviewImageViewerModal({
  viewer,
  onClose,
  onChangeIndex,
}: ReviewImageViewerModalProps) {
  useEffect(() => {
    if (!viewer || viewer.images.length <= 1) return;

    const total = viewer.images.length;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        onChangeIndex((viewer.index - 1 + total) % total);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onChangeIndex((viewer.index + 1) % total);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewer, onChangeIndex]);

  return (
    <Modal
      isOpen={Boolean(viewer)}
      onClose={onClose}
      title={
        viewer
          ? `Ảnh đánh giá (${viewer.index + 1}/${viewer.images.length})`
          : "Ảnh đánh giá"
      }
      maxWidth="2xl"
    >
      {viewer && (
        <div className="relative flex h-[60vh] min-h-64 w-full items-center justify-center overflow-hidden rounded-xl bg-surface-bg">
          <Image
            src={viewer.images[viewer.index]}
            alt={`Ảnh đánh giá ${viewer.index + 1}`}
            fill
            unoptimized
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-contain"
          />

          {viewer.images.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={() =>
                  onChangeIndex(
                    (viewer.index - 1 + viewer.images.length) % viewer.images.length
                  )
                }
                className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card/95 text-text-main shadow-md transition hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label="Ảnh tiếp theo"
                onClick={() =>
                  onChangeIndex((viewer.index + 1) % viewer.images.length)
                }
                className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface-card/95 text-text-main shadow-md transition hover:bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}