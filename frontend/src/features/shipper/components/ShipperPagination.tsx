'use client';

interface ShipperPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  loading: boolean;
  ariaLabel: string;
  onPageChange: (page: number) => void;
}

export function ShipperPagination({
  page,
  pageSize,
  total,
  loading,
  ariaLabel,
  onPageChange,
}: ShipperPaginationProps) {
  if (total <= pageSize) return null;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-4"
    >
      <p className="text-sm text-text-sub">
        Trang {page} / {totalPages} · {total} đơn
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={loading || page <= 1}
          className="h-10 rounded-xl border border-surface-border px-3.5 text-sm font-semibold text-text-sub disabled:cursor-not-allowed disabled:opacity-50"
        >
          Trang trước
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={loading || page >= totalPages}
          className="h-10 rounded-xl border border-surface-border px-3.5 text-sm font-semibold text-text-sub disabled:cursor-not-allowed disabled:opacity-50"
        >
          Trang sau
        </button>
      </div>
    </nav>
  );
}
