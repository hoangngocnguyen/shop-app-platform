from decimal import Decimal
from types import SimpleNamespace
from uuid import uuid4

import pytest

from src.app.modules.orders.enums.order_enums import (
    CheckoutType,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
)
from src.app.modules.orders.schemas.order_requests import CreateOrderRequest
from src.app.modules.orders.services.order_service import OrderService
from src.app.modules.orders.services.admin_order_transition_service import (
    AdminOrderTransitionMixin,
)
from src.app.modules.payments.vnpay.service import VNPayService
from src.app.modules.users.model import User  # noqa: F401


class PaymentOrderRepository:
    def __init__(self):
        self.logs = []

    def add_order_log(self, **log):
        self.logs.append(log)


class AdminOrderRepository:
    def __init__(self, order):
        self.order = order

    def get_orders_by_ids(self, order_ids, for_update=False):
        return [self.order] if self.order.order_id in order_ids else []

    def add_order_log(self, **_):
        raise AssertionError("Unpaid VNPAY orders must not be confirmed")

    def commit(self):
        raise AssertionError("Unpaid VNPAY orders must not be committed")


class OrderCreationRepository:
    def __init__(self):
        self.order = None

    def exists_by_id(self, _):
        return False

    def deduct_inventory(self, **_):
        pass

    def create_order(self, order, items, log_description):
        self.order = order
        return order


@pytest.mark.parametrize(
    ("payment_method", "expected_status"),
    [
        (PaymentMethod.COD, OrderStatus.PROCESSING),
        (PaymentMethod.VNPAY, OrderStatus.PENDING),
    ],
)
def test_order_creation_routes_only_eligible_orders_to_shippers(
    payment_method, expected_status
):
    repository = OrderCreationRepository()
    request = CreateOrderRequest(
        items=[{"product_id": 1, "quantity": 1, "price": "100.00"}],
        expected_subtotal=Decimal("100.00"),
        address_id=9,
        payment_method=payment_method,
        checkout_type=CheckoutType.BUY_NOW,
    )
    response = OrderService(repository)._persist_order(
        user_id=uuid4(),
        request=request,
        address=SimpleNamespace(
            id=9,
            recipient_name="Customer",
            phone="0900000000",
            province_code="79",
            province_name="HCMC",
            ward_code="1",
            ward_name="Ward",
            address_line="1 Main Street",
        ),
        requested={1: (1, Decimal("100.00"))},
        details=[],
        subtotal=Decimal("100.00"),
        has_flash_sale=False,
        shipping_fee=Decimal("30.00"),
    )

    assert response.status == expected_status
    assert repository.order.status == expected_status.value


def test_vnpay_success_moves_order_to_shipper_queue():
    order = SimpleNamespace(
        order_id="OD-VNPAY",
        user_id=uuid4(),
        payment_method=PaymentMethod.VNPAY.value,
        payment_status=PaymentStatus.PENDING.value,
        status=OrderStatus.PENDING.value,
    )
    repository = PaymentOrderRepository()
    service = VNPayService(secret_key="test")
    service.order_repo = repository
    service.db = SimpleNamespace(commit=lambda: None)

    assert service._mark_payment_success(order, "TX-1", "IPN")

    assert order.payment_status == PaymentStatus.PAID.value
    assert order.status == OrderStatus.PROCESSING.value
    assert (
        repository.logs[0]["extra_data"]["from_status"]
        == OrderStatus.PENDING.value
    )
    assert (
        repository.logs[0]["extra_data"]["to_status"]
        == OrderStatus.PROCESSING.value
    )


def test_admin_cannot_confirm_unpaid_vnpay_order():
    order = SimpleNamespace(
        order_id="OD-VNPAY",
        status=OrderStatus.PENDING.value,
        payment_method=PaymentMethod.VNPAY.value,
        payment_status=PaymentStatus.PENDING.value,
    )
    service = AdminOrderTransitionMixin()
    service.repository = AdminOrderRepository(order)

    result = service.confirm_orders(uuid4(), [order.order_id])

    assert result.success_count == 0
    assert result.failure_count == 1
    assert order.status == OrderStatus.PENDING.value
