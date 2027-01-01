"use client";

import { useEffect, useMemo, useState } from "react";
import { Truck, Users } from "lucide-react";
import { adminDeliveryApi } from "@/features/admin/delivery/api";
import type {
  AdminDeliveryOrder,
  AdminDeliveryShipper,
  PendingAreaRequest,
} from "@/features/admin/delivery/types";

type DeliveryTab = "orders" | "shippers";
type DeliveryStatus = "PROCESSING" | "SHIPPING" | "DELIVERED";

const STATUS_LABELS: Record<DeliveryStatus, string> = {
  PROCESSING: "Chờ nhận",
  SHIPPING: "Đang giao",
  DELIVERED: "Đã giao",
};

export default function AdminDeliveryPage() {
  const [tab, setTab] = useState<DeliveryTab>("orders");
  const [status, setStatus] = useState<DeliveryStatus>("PROCESSING");
  const [orders, setOrders] = useState<AdminDeliveryOrder[]>([]);
  const [shippers, setShippers] = useState<AdminDeliveryShipper[]>([]);
  const [shipperId, setShipperId] = useState("");
  const [provinceCode, setProvinceCode] = useState("");
  const [wardCode, setWardCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingAreas, setPendingAreas] = useState<PendingAreaRequest[]>([]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      setOrders(await adminDeliveryApi.getOrders({
        status,
        shipper_id: shipperId || undefined,
        province_code: provinceCode || undefined,
        ward_code: wardCode || undefined,
      }));
    } finally {
      setLoading(false);
    }
  };

  const loadShippers = async () => {
    setLoading(true);
    try {
      setShippers(await adminDeliveryApi.getShippers());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "orders") void loadOrders();
  }, [tab, status, shipperId, provinceCode, wardCode]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "shippers") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadShippers();
      void adminDeliveryApi.getPendingAreaRequests().then(setPendingAreas);
    }
  }, [tab]);

  const filteredShippers = useMemo(() => {
    if (!shipperId) return shippers;
    return shippers.filter((shipper) => shipper.userId === shipperId);
  }, [shipperId, shippers]);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 rounded-xl border border-surface-border bg-surface-card p-1.5">
        <button type="button" onClick={() => setTab("orders")} className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-bold ${tab === "orders" ? "bg-primary text-primary-contrast" : "text-text-sub"}`}>
          <Truck className="size-4" /> Đơn giao
        </button>
        <button type="button" onClick={() => setTab("shippers")} className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-bold ${tab === "shippers" ? "bg-primary text-primary-contrast" : "text-text-sub"}`}>
          <Users className="size-4" /> Shipper
        </button>
      </div>

      {tab === "orders" ? (
        <section className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-4">
            <select value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatus)} className="h-10 rounded-xl border border-surface-border bg-surface-card px-3 text-sm">
              {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <input value={shipperId} onChange={(e) => setShipperId(e.target.value)} placeholder="Lọc theo ID shipper" className="h-10 rounded-xl border border-surface-border bg-surface-card px-3 text-sm" />
            <input value={provinceCode} onChange={(e) => setProvinceCode(e.target.value)} placeholder="Mã tỉnh/thành" className="h-10 rounded-xl border border-surface-border bg-surface-card px-3 text-sm" />
            <input value={wardCode} onChange={(e) => setWardCode(e.target.value)} placeholder="Mã phường/xã" className="h-10 rounded-xl border border-surface-border bg-surface-card px-3 text-sm" />
          </div>
          <div className="overflow-x-auto rounded-2xl border border-surface-border bg-surface-card">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-surface-bg text-xs uppercase text-text-muted">
                <tr><th className="px-4 py-3">Mã đơn</th><th>Khu vực</th><th>Shipper</th><th>Tiền COD</th><th>Trạng thái</th><th>Thời gian nhận</th></tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.order_id} className="border-t border-surface-border">
                    <td className="px-4 py-3 font-bold">#{order.order_id}</td>
                    <td>{order.shipping_ward_name || order.shipping_ward_code} · {order.shipping_province_name || order.shipping_province_code}</td>
                    <td>{order.shipper_name || order.shipper_id || "Chưa có"}</td>
                    <td>{order.total_amount.toLocaleString("vi-VN")}đ</td>
                    <td>{STATUS_LABELS[order.status]}</td>
                    <td>{order.shipping_at ? new Date(order.shipping_at).toLocaleString("vi-VN") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!loading && orders.length === 0 && <p className="p-8 text-center text-sm text-text-sub">Không có đơn giao phù hợp.</p>}
          </div>
        </section>
      ) : (
        <section className="overflow-x-auto rounded-2xl border border-surface-border bg-surface-card">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-surface-bg text-xs uppercase text-text-muted">
              <tr><th className="px-4 py-3">Tên</th><th>SĐT</th><th>Khu vực</th><th>Đơn đang giữ</th><th>Trạng thái nhận</th><th>Thao tác</th></tr>
            </thead>
            <tbody>
              {filteredShippers.map((shipper) => (
                <tr key={shipper.userId} className="border-t border-surface-border">
                  <td className="px-4 py-3 font-bold">{shipper.name || "Chưa có tên"}</td>
                  <td>{shipper.phone || "—"}</td>
                  <td>{shipper.areas?.map((area) => `${area.ward_name || area.ward_code}, ${area.province_name || area.province_code}`).join("; ") || "Chưa gán"}</td>
                  <td>{shipper.active_shipping_count ?? 0}</td>
                  <td>{shipper.status === "ACTIVE" ? "Đang nhận" : "Đã khóa"}</td>
                  <td>
                    <button
                      type="button"
                      onClick={async () => {
                        const reason = window.prompt("Nhập lý do khóa/mở nhận đơn:");
                        if (!reason?.trim()) return;
                        await adminDeliveryApi.setShipperReceiving(
                          shipper.userId,
                          shipper.status === "ACTIVE",
                          reason.trim(),
                        );
                        await loadShippers();
                      }}
                      className="rounded-lg border border-surface-border px-3 py-1.5 text-xs font-bold"
                    >
                      {shipper.status === "ACTIVE" ? "Khóa nhận" : "Mở nhận"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pendingAreas.length > 0 && (
            <div className="border-t border-surface-border p-4">
              <p className="mb-2 text-sm font-bold">Yêu cầu khu vực chờ duyệt</p>
              {pendingAreas.map((request) => (
                <div key={request.id} className="flex items-center justify-between gap-3 rounded-xl bg-surface-bg p-3 text-sm">
                  <span>{request.ward_name || request.ward_code} · {request.province_name || request.province_code}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeliveryApi.approveAreaRequest(request.id);
                        await loadShippers();
                        setPendingAreas(await adminDeliveryApi.getPendingAreaRequests());
                      }}
                      className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-contrast"
                    >
                      Duyệt
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeliveryApi.rejectAreaRequest(request.id);
                        setPendingAreas(await adminDeliveryApi.getPendingAreaRequests());
                      }}
                      className="rounded-lg border border-status-error px-3 py-1.5 text-xs font-bold text-status-error"
                    >
                      Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
