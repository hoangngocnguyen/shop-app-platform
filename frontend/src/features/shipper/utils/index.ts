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

export function buildGoogleMapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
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
