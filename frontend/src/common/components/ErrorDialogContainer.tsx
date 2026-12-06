"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useErrorDialogStore } from "../stores/useErrorDialogStore";

export default function ErrorDialogContainer() {
  const options = useErrorDialogStore((state) => state.options);
  const close = useErrorDialogStore((state) => state.close);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!options) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [close, options]);

  if (!options) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="global-error-dialog-title"
        aria-describedby="global-error-dialog-message"
        className="flex max-h-[min(88vh,800px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-brand-md animate-in fade-in zoom-in-95 duration-200"
      >
        <header className="flex items-start gap-3 border-b border-surface-border px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id="global-error-dialog-title" className="text-base font-bold text-text-main sm:text-lg">
              {options.title}
            </h2>
            <p id="global-error-dialog-message" className="mt-1 text-sm leading-6 text-text-sub">
              {options.message}
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={close}
            aria-label="Đóng thông báo"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-text-muted transition hover:bg-surface-hover hover:text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-4 sm:px-6">
          {options.children ?? (options.sections && options.sections.length > 0 && (
            <section aria-label="Chi tiết sản phẩm bị trùng">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-text-main">Sản phẩm và lịch đang xung đột</h3>
                <span className="rounded-full bg-status-error-bg px-2.5 py-1 text-xs font-semibold text-status-error">
                  {options.sections.length} sản phẩm
                </span>
              </div>
              <div className="space-y-3">
                {options.sections.map((section, index) => (
                  <article key={`${section.heading}-${index}`} className="rounded-xl border border-surface-border bg-surface-bg p-4">
                    <h4 className="font-semibold text-text-main">{section.heading}</h4>
                    <ul className="mt-2 space-y-1.5">
                      {section.details.map((detail) => (
                        <li key={detail} className="text-sm leading-5 text-text-sub">{detail}</li>
                      ))}
                    </ul>
                    {section.href && (
                      <a
                        href={section.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex min-h-9 items-center rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        {section.linkLabel || "Mở chiến dịch"}
                      </a>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}

          {options.suggestions && options.suggestions.length > 0 && (
            <section className="rounded-xl border border-status-warning/40 bg-status-warning-bg p-4" aria-label="Gợi ý xử lý">
              <h3 className="text-sm font-semibold text-text-main">Gợi ý xử lý</h3>
              <ul className="mt-2 list-inside list-disc space-y-2 text-text-sub marker:text-status-warning">
                {options.suggestions.map((suggestion) => (
                  <li key={suggestion} className="text-sm leading-5">
                    {suggestion}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <footer className="flex justify-end border-t border-surface-border bg-surface-bg px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={close}
            className="min-h-10 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2"
          >
            Đã hiểu
          </button>
        </footer>
      </section>
    </div>
  );
}
