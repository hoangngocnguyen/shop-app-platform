"use client";

import React from "react";
import { ArrowLeft, ArrowRight, FolderTree, Pencil, Trash2 } from "lucide-react";
import type { CategoryStats } from "../types";

const PAGE_SIZES = [10, 20, 50];

interface CategoryTableProps {
  items?: CategoryStats[];
  isLoading: boolean;
  search: string;
  selected: Set<number>;
  parentNameById: Map<number, string>;
  onToggleAll: () => void;
  onToggleOne: (id: number) => void;
  onEdit: (category: CategoryStats) => void;
  onDelete: (category: CategoryStats) => void;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

function CategoryActionButtons({
  category,
  onEdit,
  onDelete,
}: {
  category: CategoryStats;
  onEdit: (category: CategoryStats) => void;
  onDelete: (category: CategoryStats) => void;
}) {
  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={() => onEdit(category)}
        title="Chỉnh sửa danh mục"
        aria-label={`Sửa ${category.category_name}`}
        className="cursor-pointer rounded-lg p-2 text-text-sub transition hover:bg-surface-hover hover:text-primary"
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => onDelete(category)}
        title="Xóa danh mục"
        aria-label={`Xóa ${category.category_name}`}
        className="cursor-pointer rounded-lg p-2 text-text-sub transition hover:bg-status-error-bg hover:text-status-error"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function CategoryTable({
  items = [],
  isLoading,
  search,
  selected,
  parentNameById,
  onToggleAll,
  onToggleOne,
  onEdit,
  onDelete,
  total,
  page,
  pageSize,
  totalPages,
  onPageChange,
  onPageSizeChange,
}: CategoryTableProps) {
  const safeItems = items ?? [];
  const allSelected =
    safeItems.length > 0 && safeItems.every((c) => selected.has(c.category_id));
  const displayTotalPages = Math.max(1, totalPages);
  const isInitialLoading = isLoading && safeItems.length === 0;
  const isEmpty = !isLoading && safeItems.length === 0;

  return (
    <section className="w-full overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs">
      {isInitialLoading ? (
        <div className="px-4 py-12 text-center text-sm text-text-sub">
          Đang tải danh sách danh mục...
        </div>
      ) : isEmpty ? (
        <div className="px-4 py-12 text-center text-sm">
          <FolderTree className="mx-auto mb-2 size-8 text-text-muted" aria-hidden="true" />
          <p className="font-medium text-text-sub">
            {search ? "Không tìm thấy danh mục phù hợp" : "Chưa có danh mục nào"}
          </p>
        </div>
      ) : (
        <div
          className={
            isLoading ? "pointer-events-none opacity-60 transition-opacity" : "transition-opacity"
          }
        >
          {/* Mobile: Danh sách Card (< md) */}
          <div className="divide-y divide-surface-border md:hidden">
            <div className="flex items-center justify-between bg-surface-bg/70 px-4 py-2.5 text-xs text-text-sub">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  className="size-4 cursor-pointer rounded accent-primary"
                />
                <span>Chọn tất cả trang này</span>
              </label>
              {selected.size > 0 && (
                <span className="font-semibold text-primary">
                  Đã chọn {selected.size}
                </span>
              )}
            </div>

            {safeItems.map((cat) => {
              const isSelected = selected.has(cat.category_id);
              const parentName =
                cat.parent_id == null
                  ? null
                  : (parentNameById.get(cat.parent_id) ?? `ID ${cat.parent_id}`);

              return (
                <article
                  key={cat.category_id}
                  className={`space-y-2.5 p-4 transition ${
                    isSelected ? "bg-primary-light/20" : "hover:bg-surface-hover/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleOne(cat.category_id)}
                        aria-label={`Chọn ${cat.category_name}`}
                        className="size-4 cursor-pointer rounded accent-primary"
                      />
                      <span className="font-mono text-xs text-text-muted">
                        #{cat.category_id}
                      </span>
                    </div>
                    <span className="text-xs text-text-sub">
                      <b className="text-text-main">{cat.product_count}</b> sản phẩm
                    </span>
                  </div>

                  <div className="pl-6.5">
                    <p className="truncate text-sm font-semibold text-text-main">
                      {cat.category_name}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs text-text-muted">
                      /{cat.slug}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-surface-border/60 pt-2">
                    <span className="truncate text-xs">
                      {parentName ? (
                        <span className="text-text-sub">Cha: {parentName}</span>
                      ) : (
                        <span className="italic text-text-muted">Danh mục gốc</span>
                      )}
                    </span>

                    <CategoryActionButtons
                      category={cat}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop: Bảng đầy đủ (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full table-fixed divide-y divide-surface-border text-left text-sm">
              <thead className="bg-surface-bg text-xs font-semibold uppercase tracking-wider text-text-sub">
                <tr>
                  <th className="w-12 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={onToggleAll}
                      aria-label="Chọn tất cả danh mục trong trang"
                      className="size-4 cursor-pointer rounded accent-primary"
                    />
                  </th>
                  <th className="w-20 px-3 py-3.5">ID</th>
                  <th className="w-[34%] px-4 py-3.5">Tên danh mục</th>
                  <th className="w-[26%] px-4 py-3.5">Danh mục cha</th>
                  <th className="w-[14%] px-4 py-3.5 text-right">Sản phẩm</th>
                  <th className="w-28 px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {safeItems.map((cat) => {
                  const isSelected = selected.has(cat.category_id);
                  const parentName =
                    cat.parent_id == null
                      ? null
                      : (parentNameById.get(cat.parent_id) ?? `ID ${cat.parent_id}`);

                  return (
                    <tr
                      key={cat.category_id}
                      className={`transition ${
                        isSelected
                          ? "bg-primary-light/25"
                          : "hover:bg-surface-hover/60"
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleOne(cat.category_id)}
                          aria-label={`Chọn ${cat.category_name}`}
                          className="size-4 cursor-pointer rounded accent-primary"
                        />
                      </td>
                      <td className="px-3 py-3.5 font-mono text-xs text-text-muted">
                        #{cat.category_id}
                      </td>
                      <td className="px-4 py-3.5">
                        <p
                          title={cat.category_name}
                          className="truncate font-semibold text-text-main"
                        >
                          {cat.category_name}
                        </p>
                        <p
                          title={`/${cat.slug}`}
                          className="mt-0.5 truncate font-mono text-xs text-text-muted"
                        >
                          /{cat.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        {parentName ? (
                          <span title={parentName} className="block truncate text-text-sub">
                            {parentName}
                          </span>
                        ) : (
                          <span className="inline-block pr-1 text-xs italic text-text-muted">
                            Danh mục gốc
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <span
                          className={`font-semibold ${
                            cat.product_count > 0 ? "text-text-main" : "text-text-muted"
                          }`}
                        >
                          {cat.product_count}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <CategoryActionButtons
                          category={cat}
                          onEdit={onEdit}
                          onDelete={onDelete}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Footer phân trang */}
      <footer className="flex flex-col items-center justify-between gap-3 border-t border-surface-border bg-surface-bg px-4 py-3 text-xs text-text-sub sm:flex-row">
        <span>
          Trang <b className="text-text-main">{page}</b> /{" "}
          <b className="text-text-main">{displayTotalPages}</b> · Tổng{" "}
          <b className="text-text-main">{total}</b> danh mục
        </span>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2">
            Mỗi trang
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="cursor-pointer rounded-lg border border-surface-border bg-surface-card px-2 py-1.5 text-text-main outline-none focus:border-primary"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isLoading || page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Trước
            </button>
            <button
              type="button"
              disabled={isLoading || page >= displayTotalPages}
              onClick={() => onPageChange(page + 1)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-surface-border bg-surface-card px-3 py-1.5 font-medium transition hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sau <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}

export default CategoryTable;