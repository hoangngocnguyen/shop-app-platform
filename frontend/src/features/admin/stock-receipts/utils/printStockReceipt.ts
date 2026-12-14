import type { StockReceiptDetailResponse, StockReceiptStatus } from "../types";

const STATUS_LABELS: Record<StockReceiptStatus, string> = {
  DRAFT: "Nháp",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatVnd(amount: number | string): string {
  const num = Number(amount) || 0;
  return `${num.toLocaleString("vi-VN")} ₫`;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Mở cửa sổ in chuẩn A4 cho phiếu nhập kho với đầy đủ thông tin lô hàng và chữ ký.
 */
export function printStockReceipt(
  receipt: StockReceiptDetailResponse,
  targetWindow?: Window | null
): boolean {
  const printWindow = targetWindow ?? window.open("", "_blank", "width=920,height=720");
  if (!printWindow) {
    return false;
  }

  const statusLabel = STATUS_LABELS[receipt.status] ?? receipt.status;
  const rowsHtml = receipt.items
    .map(
      (item, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td class="center mono">#${escapeHtml(item.product_id)}</td>
        <td>${escapeHtml(item.product_name)}</td>
        <td class="right mono">${escapeHtml(item.quantity)}</td>
        <td class="right mono">${escapeHtml(formatVnd(item.import_price))}</td>
        <td class="right mono bold">${escapeHtml(formatVnd(item.subtotal))}</td>
      </tr>
    `
    )
    .join("");

  const printedAt = formatDateTime(new Date().toISOString());

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Phiếu nhập kho - ${escapeHtml(receipt.receipt_code)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 28px 32px;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f766e;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .brand {
      font-size: 15px;
      font-weight: 800;
      color: #0f766e;
      letter-spacing: 0.4px;
    }
    .brand-sub {
      font-size: 11px;
      color: #64748b;
      margin-top: 2px;
    }
    .title-block {
      text-align: center;
      margin-bottom: 18px;
    }
    .title {
      font-size: 20px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin: 0;
    }
    .code {
      font-family: Consolas, monospace;
      font-size: 13px;
      font-weight: 700;
      color: #0f766e;
      margin-top: 4px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 24px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 18px;
    }
    .info-row {
      display: flex;
      gap: 6px;
    }
    .info-label {
      color: #64748b;
      min-width: 120px;
    }
    .info-value {
      font-weight: 600;
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 8px 10px;
    }
    th {
      background: #f1f5f9;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #334155;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .mono { font-family: Consolas, monospace; }
    .bold { font-weight: 700; }
    .summary-box {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 28px;
    }
    .summary-table {
      width: 320px;
      border-collapse: collapse;
    }
    .summary-table td {
      border: none;
      padding: 4px 0;
    }
    .summary-total td {
      border-top: 1.5px solid #0f172a;
      padding-top: 8px;
      font-size: 15px;
      font-weight: 800;
      color: #b91c1c;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 48px;
      text-align: center;
      margin-top: 32px;
    }
    .sig-title {
      font-weight: 700;
      font-size: 13px;
    }
    .sig-sub {
      font-size: 11px;
      color: #64748b;
      font-style: italic;
    }
    .sig-space {
      height: 70px;
    }
    .footer-note {
      margin-top: 28px;
      font-size: 11px;
      color: #94a3b8;
      text-align: right;
    }
    @media print {
      body { padding: 0; }
      @page { size: A4; margin: 16mm; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">SHOP APP PLATFORM</div>
      <div class="brand-sub">Hệ thống Quản trị Kho hàng</div>
    </div>
    <div style="text-align: right; font-size: 12px; color: #475569;">
      <div>Trạng thái: <strong>${escapeHtml(statusLabel)}</strong></div>
      <div>In lúc: ${escapeHtml(printedAt)}</div>
    </div>
  </div>

  <div class="title-block">
    <h1 class="title">Phiếu Nhập Kho</h1>
    <div class="code">Số phiếu: ${escapeHtml(receipt.receipt_code)}</div>
  </div>

  <div class="info-grid">
    <div class="info-row">
      <span class="info-label">Nhà cung cấp:</span>
      <span class="info-value">${escapeHtml(receipt.supplier_name)}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Ngày tạo phiếu:</span>
      <span class="info-value">${escapeHtml(formatDateTime(receipt.created_at))}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Ghi chú:</span>
      <span class="info-value">${escapeHtml(receipt.note || "Không có")}</span>
    </div>
    <div class="info-row">
      <span class="info-label">Ngày nhập kho:</span>
      <span class="info-value">${escapeHtml(formatDateTime(receipt.imported_at))}</span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 44px;">STT</th>
        <th style="width: 80px;">Mã SP</th>
        <th>Tên sản phẩm</th>
        <th style="width: 80px;" class="right">Số lượng</th>
        <th style="width: 135px;" class="right">Đơn giá nhập</th>
        <th style="width: 145px;" class="right">Thành tiền</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="summary-box">
    <table class="summary-table">
      <tr>
        <td>Số mặt hàng:</td>
        <td class="right bold">${escapeHtml(receipt.total_items)}</td>
      </tr>
      <tr>
        <td>Tổng số lượng nhập:</td>
        <td class="right bold">${escapeHtml(receipt.total_quantity)}</td>
      </tr>
      <tr class="summary-total">
        <td>Tổng tiền hàng:</td>
        <td class="right mono">${escapeHtml(formatVnd(receipt.total_amount))}</td>
      </tr>
    </table>
  </div>

  <div class="signatures">
    <div>
      <div class="sig-title">Người lập phiếu</div>
      <div class="sig-sub">(Ký, ghi rõ họ tên)</div>
      <div class="sig-space"></div>
    </div>
    <div>
      <div class="sig-title">Thủ kho / Quản lý</div>
      <div class="sig-sub">(Ký, ghi rõ họ tên)</div>
      <div class="sig-space"></div>
    </div>
  </div>
  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  return true;
}
