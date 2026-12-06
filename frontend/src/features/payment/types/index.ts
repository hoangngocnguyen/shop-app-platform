import type { PaymentMethod, Money } from "@/features/orders/types";

export interface CreatePaymentRequest { order_id: string }

export interface SepayQrData {
    qr_url: string;
    bank_code: string;
    account_number: string;
    account_name: string;
    transfer_content: string;
    amount: Money;
    expires_at?: string;
}

export interface CreatePaymentResponse {
    order_id: string;
    payment_method: PaymentMethod;
    amount: Money;
    payment_url: string | null;
    payment_expires_at?: string | null;
    qr_data?: SepayQrData | null;
    message: string;
}
