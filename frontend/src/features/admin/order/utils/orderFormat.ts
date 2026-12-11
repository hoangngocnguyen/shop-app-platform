export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  BANK_TRANSFER: "Chuyển khoản",
  VNPAY: "VNPAY",
  COD: "COD",
};

export function getPaymentMethodLabel(method?: string | null): string {
  if (!method) return "—";
  return PAYMENT_METHOD_LABEL[method] ?? method;
}
