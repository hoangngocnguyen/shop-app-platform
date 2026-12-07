export const ALLOWED_PROOF_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
export const MAX_PROOF_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

export function validateProofImageFile(file: File): string | null {
  if (!ALLOWED_PROOF_MIME_TYPES.has(file.type)) {
    return 'Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.';
  }
  if (file.size <= 0 || file.size > MAX_PROOF_IMAGE_SIZE) {
    return 'Dung lượng ảnh tối đa 5MB.';
  }
  return null;
}

export function formatShipperDateTime(value?: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const time = date.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
  const formattedDate = date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  });

  return `${time}, ${formattedDate}`;
}

export function formatPaymentMethodLabel(paymentMethod: string): string {
  switch (paymentMethod.toUpperCase()) {
    case 'COD':
      return 'COD';
    case 'VNPAY':
      return 'VNPAY';
    case 'BANK_TRANSFER':
      return 'Chuyển khoản / SePay';
    case 'SEPAY':
      return 'SePay';
    default:
      return paymentMethod;
  }
}

export function extractRouteKeyword(address: string): string | null {
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  // Lấy tên phường/xã hoặc quận/tỉnh để shipper gom tuyến nhanh
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return parts[0] ?? null;
}
