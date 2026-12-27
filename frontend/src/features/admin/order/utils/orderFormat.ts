import { PAYMENT_METHOD, type PaymentMethod } from "@/features/orders/types";

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  [PAYMENT_METHOD.BANK_TRANSFER]: "Chuyển khoản",
  [PAYMENT_METHOD.VNPAY]: "VNPAY",
  [PAYMENT_METHOD.COD]: "COD",
};

export function getPaymentMethodLabel(method?: string | null): string {
  if (!method) return "—";
  const normalized = method.trim().toUpperCase();
  if (!normalized) return "—";
  if (normalized === "SEPAY") return "SePay";
  return Object.hasOwn(PAYMENT_METHOD_LABEL, normalized)
    ? PAYMENT_METHOD_LABEL[normalized as PaymentMethod]
    : method;
}
