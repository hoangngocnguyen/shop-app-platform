"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowUpDown, CheckCircle2, ChevronDown, Plus, Search, Trash2 } from "lucide-react";

import { useCategoryStore } from "@/features/admin/category/stores";
import {
  CategoryDeleteModal,
  CategoryFormModal,
  CategoryTable,
  type CategoryFormTarget,
  type CategoryFormValues,
} from "@/features/admin/category";
import { toast } from "@/common/stores/useToastStore";

type CategorySortBy = "id_desc" | "name_asc" | "name_desc";

const SORT_OPTIONS: { value: CategorySortBy; label: string }[] = [
  { value: "id_desc", label: "Mới nhất" },
  { value: "name_asc", label: "Tên A → Z" },
  { value: "name_desc", label: "Tên Z → A" },
];

export default function AdminCategoryPage() {
  const {
    categories,
    adminCategories,
    total,
    totalPages,
    page,
    pageSize,
    search,
    sortBy,
    isLoading,
    isSubmitting,
    fetchCategories,
    fetchAdminCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    bulkDeleteCategories,
    setSearch,
    setSortBy,
    setPage,
    setPageSize,
  } = useCategoryStore();

  const [searchInput, setSearchInput] = useState(search);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [formTarget, setFormTarget] = useState<CategoryFormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    ids: number[];
    label: string;
  } | null>(null);

  useEffect(() => {
    fetchAdminCategories();
  }, [page, pageSize, sortBy, search, fetchAdminCategories]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== search) {
        setSearch(trimmed);
        setSelected(new Set());
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, search, setSearch]);

  const parentNameById = useMemo(
    () => new Map(categories.map((c) => [c.category_id, c.category_name])),
    [categories],
  );

  const safeAdminCategories = adminCategories ?? [];
  const allSelected =
    safeAdminCategories.length > 0 &&
    safeAdminCategories.every((c) => selected.has(c.category_id));

  const toggleAll = () =>
    setSelected(
      allSelected
        ? new Set()
        : new Set(safeAdminCategories.map((c) => c.category_id)),
    );

  const toggleOne = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const errorMessage = (fallback: string) =>
    useCategoryStore.getState().error ?? fallback;

  const handleSubmitForm = async (values: CategoryFormValues) => {
    if (!formTarget) return;
    const parentId = values.parent_id === "" ? null : Number(values.parent_id);
    try {
      if (formTarget.mode === "create") {
        await createCategory({
          category_name: values.category_name,
          parent_id: parentId,
        });
        toast.success("Đã thêm danh mục mới thành công");
      } else {
        await updateCategory(formTarget.category.category_id, {
          category_name: values.category_name,
          parent_id: parentId,
        });
        toast.success("Đã cập nhật danh mục thành công");
      }
      fetchCategories();
      setFormTarget(null);
    } catch {
      toast.error(errorMessage("Không thể lưu danh mục"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.ids.length === 1) {
        await deleteCategory(deleteTarget.ids[0]);
      } else {
        await bulkDeleteCategories(deleteTarget.ids);
      }
      toast.success(`Đã xóa thành công ${deleteTarget.ids.length} danh mục`);
      fetchCategories();
      setSelected(new Set());
    } catch {
      toast.error(errorMessage("Không thể xóa danh mục"));
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="w-full space-y-5 text-text-main antialiased animate-in fade-in duration-300">
      {/* Thanh công cụ: Tìm kiếm + Sắp xếp + Thêm mới */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm sm:flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên danh mục..."
              aria-label="Tìm theo tên danh mục"
              className="h-10 w-full rounded-xl border border-surface-border bg-surface-card pl-10 pr-3.5 text-sm text-text-main placeholder:text-text-muted outline-none transition-colors focus:border-primary"
            />
          </div>

          <div className="relative w-full sm:w-auto">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as CategorySortBy);
                setSelected(new Set());
              }}
              aria-label="Sắp xếp danh mục"
              className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-surface-border bg-surface-card pl-9 pr-8 text-sm text-text-main outline-none transition-colors focus:border-primary sm:w-40"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFormTarget({ mode: "create" })}
          className="inline-flex h-10 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-contrast transition hover:bg-primary-hover sm:w-auto"
        >
          <Plus className="size-4 shrink-0" aria-hidden="true" />
          <span>Thêm danh mục</span>
        </button>
      </div>

      {/* Thanh thao tác hàng loạt */}
      {selected.size > 0 && (
        <div
          role="region"
          aria-live="polite"
          aria-label="Thao tác hàng loạt danh mục"
          className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary-light px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <span className="flex items-center gap-2 font-semibold text-primary">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Đã chọn <b className="underline decoration-2">{selected.size}</b> danh mục
            </span>
          </span>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              disabled={isSubmitting}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-xl border border-primary/20 bg-surface-card px-3.5 text-xs font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:text-sm"
            >
              Bỏ chọn
            </button>

            <button
              type="button"
              onClick={() =>
                setDeleteTarget({
                  ids: Array.from(selected),
                  label: `${selected.size} danh mục đã chọn`,
                })
              }
              disabled={isSubmitting}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-status-error px-3.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-4 sm:text-sm"
            >
              <Trash2 className="size-4 shrink-0" aria-hidden="true" />
              <span>Xóa đã chọn</span>
            </button>
          </div>
        </div>
      )}

      {/* Bảng dữ liệu */}
      <CategoryTable
        items={adminCategories}
        isLoading={isLoading}
        search={search}
        selected={selected}
        parentNameById={parentNameById}
        onToggleAll={toggleAll}
        onToggleOne={toggleOne}
        onEdit={(category) => setFormTarget({ mode: "edit", category })}
        onDelete={(c) =>
          setDeleteTarget({
            ids: [c.category_id],
            label: `danh mục “${c.category_name}”`,
          })
        }
        total={total}
        page={page}
        pageSize={pageSize}
        totalPages={totalPages}
        onPageChange={(nextPage) => {
          setPage(nextPage);
          setSelected(new Set());
        }}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setSelected(new Set());
        }}
      />

      {/* Modal thêm/sửa */}
      {formTarget && (
        <CategoryFormModal
          key={
            formTarget.mode === "edit"
              ? formTarget.category.category_id
              : "create"
          }
          target={formTarget}
          parentOptions={categories}
          isSubmitting={isSubmitting}
          onSubmit={handleSubmitForm}
          onClose={() => setFormTarget(null)}
        />
      )}

      {/* Modal xóa */}
      {deleteTarget && (
        <CategoryDeleteModal
          label={deleteTarget.label}
          isSubmitting={isSubmitting}
          onConfirm={handleConfirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}