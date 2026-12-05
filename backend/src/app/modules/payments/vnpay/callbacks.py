from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from src.app.core.exceptions import BadRequestException
from src.app.modules.orders.enums.order_enums import (
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)


class VNPayCallbacksMixin:
    def _mark_payment_success(
        self,
        order: Any,
        transaction_no: str,
        source: str,
    ) -> bool:
        if order.payment_status == PaymentStatus.PAID.value:
            return False

        now = datetime.now(UTC)
        previous_status = order.status
        order.payment_status = PaymentStatus.PAID.value
        order.payment_date = now
        if (
            order.payment_method == PaymentMethod.VNPAY.value
            and previous_status == OrderStatus.PENDING.value
        ):
            order.status = OrderStatus.PROCESSING.value
            order.updated_at = now

        if self.order_repo:
            extra_data = {
                "gateway": "VNPAY",
                "source": source,
                "transaction_no": transaction_no,
                "payment_status": PaymentStatus.PAID.value,
            }
            if order.status != previous_status:
                extra_data.update(
                    {
                        "from_status": previous_status,
                        "to_status": order.status,
                    }
                )
            self.order_repo.add_order_log(
                order_id=order.order_id,
                status=order.status,
                description=f"Thanh toán thành công qua VNPAY (Mã GD: {transaction_no})",
                user_id=order.user_id,
                extra_data=extra_data,
            )

        if self.db:
            self.db.commit()
        return True

    def handle_ipn(self, params: dict[str, str]) -> dict[str, str]:
        if not self.validate_response(params):
            return {"RspCode": "97", "Message": "Invalid Checksum"}
        txn_ref = params.get("vnp_TxnRef", "")
        order_id = txn_ref.split("_")[0] if "_" in txn_ref else txn_ref
        if not self.order_repo:
            return {"RspCode": "99", "Message": "Database connection not initialized"}

        order = self.order_repo.get_order_by_id(order_id, for_update=True)
        if not order:
            return {"RspCode": "01", "Message": "Order not found"}
        vnp_amount = Decimal(int(params.get("vnp_Amount", "0")) / 100)
        if vnp_amount != order.total:
            return {"RspCode": "04", "Message": "Invalid Amount"}
        if order.payment_status == PaymentStatus.PAID.value:
            return {"RspCode": "02", "Message": "Order already confirmed"}

        response_code = params.get("vnp_ResponseCode", "")
        transaction_no = params.get("vnp_TransactionNo", "N/A")
        if response_code == "00":
            self._mark_payment_success(order, transaction_no, source="IPN")
        else:
            order.payment_status = PaymentStatus.FAILED.value
            self.order_repo.add_order_log(
                order_id=order.order_id,
                status=order.status,
                description="Thanh toán qua VNPAY không thành công",
                user_id=order.user_id,
                extra_data={
                    "gateway": "VNPAY",
                    "source": "IPN",
                    "response_code": response_code,
                    "transaction_no": transaction_no,
                    "payment_status": PaymentStatus.FAILED.value,
                },
            )
            if self.db:
                self.db.commit()
        return {"RspCode": "00", "Message": "Confirm Success"}

    def handle_return(self, params: dict[str, str]) -> dict[str, Any]:
        if not self.validate_response(params):
            raise BadRequestException(
                message="Checksum VNPay không hợp lệ",
                error_code="INVALID_VNPAY_CHECKSUM",
            )
        txn_ref = params.get("vnp_TxnRef", "")
        order_id = txn_ref.split("_")[0] if "_" in txn_ref else txn_ref
        response_code = params.get("vnp_ResponseCode", "")
        amount = float(int(params.get("vnp_Amount", "0")) / 100)
        transaction_no = params.get("vnp_TransactionNo", "N/A")

        if not self.order_repo:
            raise BadRequestException(message="Database session not found")
        order = self.order_repo.get_order_by_id(order_id, for_update=True)
        if order and response_code == "00":
            vnp_amount = Decimal(int(params.get("vnp_Amount", "0")) / 100)
            if vnp_amount == order.total:
                self._mark_payment_success(order, transaction_no, source="Return URL")

        payload: dict[str, Any] = {
            "status": "Success" if response_code == "00" else "Failed",
            "order_id": order_id,
            "amount": amount,
            "response_code": response_code,
        }
        if response_code != "00":
            payload["message"] = "Giao dịch thanh toán không thành công"
        return payload
