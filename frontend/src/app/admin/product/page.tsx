"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";
import { useProductStore } from "@/features/admin/product/stores";
import {
  ProductCreate,
  ProductResponse,
  ProductUpdate,
  StockStatus,
} from "@/features/admin/product/types";
import {
  DeleteConfirmModal,
  ProductDetailModal,
  ProductFilters,
  ProductGrid,
  ProductModal,
  ProductStats,
  ProductTable,
} from "@/features/admin/product/components";
import { Pagination } from "@/components/ui/Pagination";
import { toast } from "@/common/stores/useToastStore";
import { syncChatProducts } from "@/features/chat/api";

export default function ProductManagementPage() {
  const {
    adminProducts,
    stockStats,
    categories,
    isLoading,
    fetchAdminProducts,
    fetchStockStats,
    fetchCategories,
    createProduct,
    updateProduct,
    deleteProduct,
    bulkDeleteProducts,
  } = useProductStore();

  // Search & Filtering State
  const [search, setSearch] = useState("");
  const [stockStatus, setStockStatus] = useState<StockStatus>("all");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<string>("id_desc");
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  // Selection State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<ProductResponse | null>(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [productForDetail, setProductForDetail] = useState<ProductResponse | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<ProductResponse | null>(null);
  const [isBulkDelete, setIsBulkDelete] = useState(false);
  const [isSyncingAi, setIsSyncingAi] = useState(false);

  const handleSyncAi = useCallback(async () => {
    if (isSyncingAi) return;
    setIsSyncingAi(true);
    try {
      const result = await syncChatProducts();
      toast.success(
        `Đồng bộ AI thành công: ${result.synced} cập nhật, ${result.skipped} giữ nguyên (tổng ${result.total_products} sản phẩm).`,
      );
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Không thể đồng bộ dữ liệu sản phẩm sang AI.";
      toast.error(message);
    } finally {
      setIsSyncingAi(false);
    }
  }, [isSyncingAi]);

  // Fetch categories & stock stats on mount
  useEffect(() => {
    void fetchCategories(true).then((options) => {
      if (options === null) toast.error("Không thể tải danh sách danh mục.");
    });
    fetchStockStats();
  }, [fetchCategories, fetchStockStats]);

  // Load products when query parameters change
  const loadProducts = useCallback(() => {
    fetchAdminProducts({
      search: search.trim() || undefined,
      stock_status: stockStatus,
      category_id: categoryId,
      sort_by: sortBy,
      page,
      page_size: pageSize,
    });
  }, [search, stockStatus, categoryId, sortBy, page, pageSize, fetchAdminProducts]);

  const refreshProducts = () => {
    loadProducts();
    fetchStockStats();
  };

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Reset page & selection when filters change
  const handleSearchChange = (val: string) => {
    setSearch(val);
    setPage(1);
    setSelectedIds([]);
  };

  const handleStockStatusChange = (status: StockStatus) => {
    setStockStatus(status);
    setPage(1);
    setSelectedIds([]);
  };

  const handleCategoryChange = (catId: number | null) => {
    setCategoryId(catId);
    setPage(1);
    setSelectedIds([]);
  };

  const handleSortChange = (sort: string) => {
    setSortBy(sort);
    setPage(1);
    setSelectedIds([]);
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setPage(1);
    setSelectedIds([]);
  };

  const handleResetFilters = () => {
    setSearch("");
    setStockStatus("all");
    setCategoryId(null);
    setSortBy("id_desc");
    setPage(1);
    setSelectedIds([]);
  };

  // Selection handlers
  const productsList = adminProducts?.items || [];

  const handleToggleSelectAll = () => {
    if (selectedIds.length === productsList.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(productsList.map((p) => p.product_id));
    }
  };

  const handleToggleSelectOne = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  // Form submit (Add or Edit)
  const handleFormSubmit = async (
    data: ProductCreate | ProductUpdate,
    file?: File | null,
  ) => {
    try {
      if (productToEdit) {
        const result = await updateProduct(productToEdit.product_id, data, file);
        if (result) {
          toast.success("Cập nhật thông tin sản phẩm thành công!");
          setIsModalOpen(false);
          setProductToEdit(null);
          refreshProducts();
        } else {
          toast.error("Không thể cập nhật sản phẩm. Vui lòng thử lại!");
        }
      } else {
        const result = await createProduct(data as ProductCreate, file);
        if (result) {
          toast.success("Thêm sản phẩm mới thành công!");
          setIsModalOpen(false);
          setProductToEdit(null);
          refreshProducts();
        } else {
          toast.error("Không thể thêm sản phẩm. Vui lòng thử lại!");
        }
      }
    } catch {
      toast.error("Đã xảy ra lỗi trong quá trình xử lý.");
    }
  };

  // Confirm delete handler (Single or Bulk)
  const handleConfirmDelete = async () => {
    try {
      if (isBulkDelete) {
        const result = await bulkDeleteProducts({ product_ids: selectedIds });
        if (result) {
          toast.success(`Đã xóa ${result.deleted_count} sản phẩm đã chọn!`);
          setSelectedIds([]);
          setIsBulkDelete(false);
          setIsDeleteModalOpen(false);
          refreshProducts();
        } else {
          toast.error("Không thể xóa các sản phẩm đã chọn.");
        }
      } else if (productToDelete) {
        const result = await deleteProduct(productToDelete.product_id);
        if (result) {
          toast.success(`Đã xóa sản phẩm "${productToDelete.product_name}"!`);
          setProductToDelete(null);
          setIsDeleteModalOpen(false);
          refreshProducts();
        } else {
          toast.error("Không thể xóa sản phẩm.");
        }
      }
    } catch {
      toast.error("Đã xảy ra lỗi khi xóa sản phẩm.");
    }
  };

  const hasActiveFilters = Boolean(
    search || stockStatus !== "all" || categoryId !== null || sortBy !== "id_desc",
  );

  return (
    <div className="w-full space-y-5 text-text-main antialiased animate-in fade-in duration-300">

      {/* 1. Thống kê tồn kho nhanh */}
      <ProductStats
        data={adminProducts}
        stockStats={stockStats}
        activeStockStatus={stockStatus}
        onSelectStockStatus={handleStockStatusChange}
      />

      {/* 2. Thanh tìm kiếm, bộ lọc & hành động gộp 1 hàng */}
      <ProductFilters
        search={search}
        onSearchChange={handleSearchChange}
        stockStatus={stockStatus}
        onStockStatusChange={handleStockStatusChange}
        categoryId={categoryId}
        onCategoryChange={handleCategoryChange}
        categories={categories}
        sortBy={sortBy}
        onSortChange={handleSortChange}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onResetFilters={handleResetFilters}
        isLoading={isLoading}
        onRefresh={refreshProducts}
        onSyncAi={handleSyncAi}
        isSyncingAi={isSyncingAi}
        onAddNew={() => {
          setProductToEdit(null);
          setIsModalOpen(true);
        }}
      />

      {/* 3. Thanh thao tác hàng loạt */}
      {selectedIds.length > 0 && (
        <div
          role="region"
          aria-live="polite"
          aria-label="Thao tác hàng loạt sản phẩm"
          className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary-light px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
          <span className="flex items-center gap-2 font-semibold text-primary">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Đã chọn <b className="underline decoration-2">{selectedIds.length}</b> sản phẩm
            </span>
          </span>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center rounded-xl border border-primary/20 bg-surface-card px-3.5 text-xs font-semibold text-text-sub transition hover:bg-surface-hover hover:text-text-main sm:w-auto sm:text-sm"
            >
              Bỏ chọn
            </button>

            <button
              type="button"
              onClick={() => {
                setIsBulkDelete(true);
                setIsDeleteModalOpen(true);
              }}
              className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-status-error px-3.5 text-xs font-semibold text-white transition hover:bg-red-700 sm:w-auto sm:px-4 sm:text-sm"
            >
              <Trash2 className="size-4 shrink-0" aria-hidden="true" />
              <span>Xóa đã chọn</span>
            </button>
          </div>
        </div>
      )}

      {/* 4. Nội dung Bảng / Lưới */}
      {viewMode === "table" ? (
        <section className="w-full overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs">
          <ProductTable
            products={productsList}
            isLoading={isLoading}
            selectedIds={selectedIds}
            categories={categories}
            onToggleSelectAll={handleToggleSelectAll}
            onToggleSelectOne={handleToggleSelectOne}
            onViewDetail={(prod: ProductResponse) => {
              setProductForDetail(prod);
              setIsDetailModalOpen(true);
            }}
            onEdit={(prod: ProductResponse) => {
              setProductToEdit(prod);
              setIsModalOpen(true);
            }}
            onDelete={(prod: ProductResponse) => {
              setIsBulkDelete(false);
              setProductToDelete(prod);
              setIsDeleteModalOpen(true);
            }}
            onOpenAddModal={() => {
              setProductToEdit(null);
              setIsModalOpen(true);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
          />

          {adminProducts && adminProducts.total > 0 && (
            <Pagination
              currentPage={adminProducts.page}
              pageSize={adminProducts.page_size}
              totalItems={adminProducts.total}
              totalPages={adminProducts.total_pages}
              onPageChange={(newPage) => {
                setPage(newPage);
                setSelectedIds([]);
              }}
              onPageSizeChange={handlePageSizeChange}
              itemLabel="sản phẩm"
              isLoading={isLoading}
            />
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <ProductGrid
            products={productsList}
            isLoading={isLoading}
            selectedIds={selectedIds}
            categories={categories}
            onToggleSelectOne={handleToggleSelectOne}
            onViewDetail={(prod: ProductResponse) => {
              setProductForDetail(prod);
              setIsDetailModalOpen(true);
            }}
            onEdit={(prod: ProductResponse) => {
              setProductToEdit(prod);
              setIsModalOpen(true);
            }}
            onDelete={(prod: ProductResponse) => {
              setIsBulkDelete(false);
              setProductToDelete(prod);
              setIsDeleteModalOpen(true);
            }}
            onOpenAddModal={() => {
              setProductToEdit(null);
              setIsModalOpen(true);
            }}
            onResetFilters={handleResetFilters}
            hasActiveFilters={hasActiveFilters}
          />

          {adminProducts && adminProducts.total > 0 && (
            <div className="w-full overflow-hidden rounded-2xl border border-surface-border bg-surface-card shadow-xs">
              <Pagination
                currentPage={adminProducts.page}
                pageSize={adminProducts.page_size}
                totalItems={adminProducts.total}
                totalPages={adminProducts.total_pages}
                onPageChange={(newPage) => {
                  setPage(newPage);
                  setSelectedIds([]);
                }}
                onPageSizeChange={handlePageSizeChange}
                itemLabel="sản phẩm"
                isLoading={isLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* 5. Modal Thêm / Sửa sản phẩm */}
      <ProductModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setProductToEdit(null);
        }}
        onSubmit={handleFormSubmit}
        productToEdit={productToEdit}
        categories={categories}
      />

      {/* 6. Modal Xem chi tiết sản phẩm */}
      <ProductDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setProductForDetail(null);
        }}
        product={productForDetail}
        categories={categories}
        onEdit={(prod) => {
          setProductToEdit(prod);
          setIsModalOpen(true);
        }}
      />

      {/* 7. Modal Xác nhận xóa */}
      <DeleteConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setProductToDelete(null);
          setIsBulkDelete(false);
        }}
        onConfirm={handleConfirmDelete}
        title={isBulkDelete ? "Xóa hàng loạt sản phẩm" : "Xóa sản phẩm"}
        message={
          isBulkDelete
            ? `Bạn có chắc chắn muốn xóa vĩnh viễn ${selectedIds.length} sản phẩm đã chọn khỏi cơ sở dữ liệu?`
            : `Bạn có chắc chắn muốn xóa sản phẩm "${productToDelete?.product_name}"?`
        }
        product={isBulkDelete ? null : productToDelete}
      />
    </div>
  );
}