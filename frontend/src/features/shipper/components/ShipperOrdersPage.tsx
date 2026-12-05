"use client";

import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, LoaderCircle, PackageSearch, RefreshCw, Search, Truck } from "lucide-react";
import { confirm } from "@/common/stores/useConfirmStore";
import { toast } from "@/common/stores/useToastStore";
import { parseErrorMessage } from "@/lib/axios/parseError";
import { shipperOrderApi } from "../api";
import type { ShipperOrder, ShipperOrdersPage as OrdersResult, ShipperOrderStatus } from "../types";
import { ShipperOrderCard } from "./ShipperOrderCard";

type OrdersTab = "available" | "mine";

export function ShipperOrdersPage() {
  const [tab, setTab] = useState<OrdersTab>("available");
  const [statusFilter, setStatusFilter] = useState<ShipperOrderStatus>("SHIPPING");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState<OrdersResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const fetchOrders = async () => {
      setIsLoading(true);
      try {
        const params = {
          page,
          page_size: 10,
          search: search || undefined,
          ...(tab === "mine" ? { status: statusFilter } : {}),
        };
        const result = tab === "available"
          ? await shipperOrderApi.getAvailable(params)
          : await shipperOrderApi.getMine(params);
        if (isCurrent) setOrders(result);
      } catch (error) {
        if (isCurrent) {
          toast.error(parseErrorMessage(error, "Không thể tải danh sách đơn hàng."));
        }
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    };

    void fetchOrders();
    return () => { isCurrent = false; };
  }, [page, refreshKey, search, statusFilter, tab]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const runAction = async (order: ShipperOrder, action: "pickup" | "deliver") => {
    if (action === "deliver") {
      const accepted = await confirm({
        title: "Xác nhận giao hàng",
        message: `Xác nhận đơn #${order.order_id} đã được giao thành công? Đơn COD sẽ được ghi nhận đã thu tiền.`,
        confirmText: "Đã giao",
        variant: "info",
      });
      if (!accepted) return;
    }

    setBusyOrderId(order.order_id);
    try {
      if (action === "pickup") await shipperOrderApi.pickup(order.order_id);
      else await shipperOrderApi.deliver(order.order_id);
      toast.success(action === "pickup" ? "Đã nhận đơn đi giao." : "Đã xác nhận giao hàng.");
      setRefreshKey((value) => value + 1);
    } catch (error) {
      toast.error(parseErrorMessage(error, "Không thể cập nhật đơn hàng."));
      setRefreshKey((value) => value + 1);
    } finally {
      setBusyOrderId(null);
    }
  };

  const totalPages = orders?.total_pages ?? 1;

  return (
    <section className="mx-auto w-full max-w-6xl space-y-6 pb-10">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-teal-700 to-cyan-600 p-6 text-white shadow-xl shadow-primary/20 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-20 size-64 rounded-full border-[28px] border-white/10" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wider text-white/90 backdrop-blur">
              <Truck className="size-4" aria-hidden />
              TRUNG TÂM GIAO HÀNG
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Đơn giao hàng</h1>
            <p className="mt-2 text-sm text-white/80 sm:text-base">
              Nhận đơn chờ giao và theo dõi các đơn bạn phụ trách.
            </p>
            <div className="mt-5 inline-flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 px-4 py-2 backdrop-blur">
              <span className="text-2xl font-black">{isLoading ? "…" : orders?.total ?? 0}</span>
              <span className="text-xs font-medium leading-tight text-white/80">
                đơn hàng<br />trong danh sách
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((value) => value + 1)}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-lg transition hover:-translate-y-0.5 hover:bg-white/90 disabled:opacity-60"
          >
            <RefreshCw className={`size-4 ${isLoading ? "animate-spin" : ""}`} aria-hidden />
            Làm mới
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-2 rounded-2xl border border-surface-border bg-surface-card p-3 shadow-sm sm:flex-row sm:items-center sm:gap-4">
        <span className="shrink-0 text-[11px] font-black uppercase tracking-wider text-text-muted">Quy trình giao</span>
        <div className="grid flex-1 grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2 text-center text-xs font-bold">
          <span className="rounded-lg bg-amber-50 px-2 py-2 text-amber-700">01 · Chờ giao</span>
          <ArrowRight className="size-4 text-text-muted" aria-hidden />
          <span className="rounded-lg bg-blue-50 px-2 py-2 text-blue-700">02 · Đang giao</span>
          <ArrowRight className="size-4 text-text-muted" aria-hidden />
          <span className="rounded-lg bg-emerald-50 px-2 py-2 text-emerald-700">03 · Đã giao</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface-card p-3 shadow-sm sm:p-4">
        <div className="flex rounded-xl bg-surface-bg p-1">
          <button
            type="button"
            onClick={() => { setTab("available"); setPage(1); }}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${tab === "available" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-sub hover:bg-white"}`}
          >
            Đơn chờ giao
          </button>
          <button
            type="button"
            onClick={() => { setTab("mine"); setPage(1); }}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${tab === "mine" ? "bg-primary text-white shadow-md shadow-primary/20" : "text-text-sub hover:bg-white"}`}
          >
            Đơn của tôi
          </button>
        </div>
        <form onSubmit={handleSearch} className="flex w-full gap-2 sm:w-auto">
          {tab === "mine" && (
            <select
              aria-label="Lọc trạng thái đơn của tôi"
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value as ShipperOrderStatus); setPage(1); }}
              className="rounded-xl border border-surface-border bg-surface-bg px-3 text-sm font-medium outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="SHIPPING">Đang giao</option>
              <option value="DELIVERED">Đã giao</option>
            </select>
          )}
          <label className="relative min-w-0 flex-1 sm:w-72">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Tìm mã đơn hoặc địa chỉ"
              aria-label="Tìm đơn hàng"
              className="w-full rounded-xl border border-surface-border bg-surface-bg py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <button className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-primary-hover" type="submit">
            Tìm
          </button>
        </form>
      </div>

      {isLoading ? (
        <div className="flex justify-center rounded-2xl border border-surface-border bg-surface-card py-16">
          <LoaderCircle className="size-8 animate-spin text-primary" aria-label="Đang tải đơn hàng" />
        </div>
      ) : orders?.items.length ? (
        <div className="space-y-4">
          {orders.items.map((order) => (
            <ShipperOrderCard
              key={order.order_id}
              order={order}
              tab={tab}
              isBusy={busyOrderId === order.order_id}
              onPickup={(selected) => void runAction(selected, "pickup")}
              onDeliver={(selected) => void runAction(selected, "deliver")}
            />
          ))}
          <div className="flex items-center justify-between text-sm text-text-muted">
            <span>{orders.total} đơn hàng</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
                className="rounded-lg border border-surface-border px-3 py-1.5 disabled:opacity-40"
              >
                Trước
              </button>
              <span>{page} / {totalPages}</span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
                className="rounded-lg border border-surface-border px-3 py-1.5 disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface-card px-6 py-16 text-center">
          <PackageSearch className="mx-auto size-10 text-text-muted" aria-hidden />
          <p className="mt-3 font-semibold text-text-main">Không có đơn hàng phù hợp</p>
          <p className="mt-1 text-sm text-text-muted">
            {tab === "available"
              ? "Đơn mới cần được Admin xác nhận sang trạng thái chờ giao trước khi shipper nhận."
              : statusFilter === "SHIPPING"
                ? "Đơn đang giao sẽ xuất hiện sau khi bạn nhận đơn ở tab Đơn chờ giao."
                : "Chưa có đơn nào ở trạng thái đã giao."}
          </p>
        </div>
      )}
    </section>
  );
}
