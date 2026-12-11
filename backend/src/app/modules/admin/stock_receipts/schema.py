from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class StockReceiptStatus(str, Enum):
    """Trạng thái vòng đời của phiếu nhập kho."""

    DRAFT = "DRAFT"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


def _validate_non_blank_text(value: str, field_label: str) -> str:
    """Chuẩn hóa chuỗi và từ chối giá trị chỉ chứa khoảng trắng."""
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} không được để trống")
    return cleaned


def _validate_unique_product_items(
    items: list["StockReceiptItemInput"],
) -> list["StockReceiptItemInput"]:
    """Đảm bảo không có product_id trùng lặp trong cùng một phiếu nhập."""
    seen_ids: set[int] = set()
    for item in items:
        if item.product_id in seen_ids:
            raise ValueError(
                f"Sản phẩm product_id={item.product_id} bị trùng lặp trong phiếu nhập"
            )
        seen_ids.add(item.product_id)
    return items


# ==============================================================================
# 1. REQUEST SCHEMAS (INPUT DTOs)
# ==============================================================================


class StockReceiptItemInput(BaseModel):
    """Dòng sản phẩm đầu vào khi tạo hoặc cập nhật phiếu nhập kho."""

    product_id: int = Field(
        ...,
        gt=0,
        description="ID sản phẩm được nhập kho",
        examples=[1],
    )
    quantity: int = Field(
        ...,
        gt=0,
        description="Số lượng nhập vào (phải lớn hơn 0)",
        examples=[20],
    )
    import_price: Decimal = Field(
        ...,
        ge=Decimal("0"),
        max_digits=38,
        decimal_places=2,
        description="Đơn giá nhập vào / giá vốn (>= 0)",
        examples=[Decimal("15000000.00")],
    )


class StockReceiptCreate(BaseModel):
    """Schema tạo mới phiếu nhập kho (DRAFT hoặc chốt ngay COMPLETED)."""

    receipt_code: str | None = Field(
        default=None,
        max_length=50,
        description="Mã phiếu duy nhất (bỏ trống hệ thống tự sinh theo ngày)",
        examples=["PN-20261210-0001"],
    )
    supplier_name: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Tên nhà cung cấp / đối tác",
        examples=["Công ty TNHH Phân Phối ABC"],
    )
    status: Literal["DRAFT", "COMPLETED"] = Field(
        default="DRAFT",
        description="Trạng thái khởi tạo: DRAFT (nháp) hoặc COMPLETED (chốt nhập kho ngay)",
        examples=["DRAFT"],
    )
    note: str | None = Field(
        default=None,
        max_length=1000,
        description="Ghi chú lô hàng",
        examples=["Nhập bổ sung hàng tháng 12"],
    )
    items: list[StockReceiptItemInput] = Field(
        ...,
        min_length=1,
        description="Danh sách sản phẩm nhập (tối thiểu 1 dòng, không trùng product_id)",
    )

    @field_validator("receipt_code")
    @classmethod
    def normalize_receipt_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("supplier_name")
    @classmethod
    def validate_supplier_name(cls, value: str) -> str:
        return _validate_non_blank_text(value, "Tên nhà cung cấp")

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("items")
    @classmethod
    def validate_items_unique(
        cls, value: list[StockReceiptItemInput]
    ) -> list[StockReceiptItemInput]:
        return _validate_unique_product_items(value)


class StockReceiptUpdate(BaseModel):
    """Schema cập nhật toàn bộ phiếu nhập kho nháp (PUT)."""

    supplier_name: str = Field(
        ...,
        min_length=1,
        max_length=255,
        description="Tên nhà cung cấp / đối tác",
        examples=["Công ty TNHH Phân Phối ABC"],
    )
    note: str | None = Field(
        default=None,
        max_length=1000,
        description="Ghi chú lô hàng",
        examples=["Cập nhật lại số lượng thực nhận"],
    )
    items: list[StockReceiptItemInput] = Field(
        ...,
        min_length=1,
        description="Danh sách sản phẩm nhập thay thế toàn bộ (tối thiểu 1 dòng, không trùng product_id)",
    )

    @field_validator("supplier_name")
    @classmethod
    def validate_supplier_name(cls, value: str) -> str:
        return _validate_non_blank_text(value, "Tên nhà cung cấp")

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("items")
    @classmethod
    def validate_items_unique(
        cls, value: list[StockReceiptItemInput]
    ) -> list[StockReceiptItemInput]:
        return _validate_unique_product_items(value)


class StockReceiptPatch(BaseModel):
    """Schema cập nhật từng phần phiếu nhập kho nháp (PATCH)."""

    supplier_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=255,
        description="Tên nhà cung cấp mới",
        examples=["Công ty TNHH Phân Phối XYZ"],
    )
    note: str | None = Field(
        default=None,
        max_length=1000,
        description="Ghi chú mới",
    )
    items: list[StockReceiptItemInput] | None = Field(
        default=None,
        min_length=1,
        description="Danh sách sản phẩm mới (nếu truyền sẽ thay thế danh sách cũ)",
    )

    @field_validator("supplier_name")
    @classmethod
    def validate_supplier_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_non_blank_text(value, "Tên nhà cung cấp")

    @field_validator("note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("items")
    @classmethod
    def validate_items_unique(
        cls, value: list[StockReceiptItemInput] | None
    ) -> list[StockReceiptItemInput] | None:
        if value is None:
            return None
        return _validate_unique_product_items(value)


class StockReceiptFilterParams(BaseModel):
    """Tham số lọc danh sách phiếu nhập kho."""

    search: str | None = Field(
        default=None,
        description="Tìm theo mã phiếu (receipt_code) hoặc tên nhà cung cấp (supplier_name)",
    )
    status: StockReceiptStatus | None = Field(
        default=None,
        description="Lọc theo trạng thái: DRAFT, COMPLETED, CANCELLED",
    )
    from_date: date | datetime | None = Field(
        default=None,
        description="Lọc từ ngày (ISO-8601)",
    )
    to_date: date | datetime | None = Field(
        default=None,
        description="Lọc đến ngày (ISO-8601)",
    )

    @model_validator(mode="after")
    def validate_date_range(self) -> "StockReceiptFilterParams":
        if self.from_date is not None and self.to_date is not None:
            start = (
                self.from_date.date()
                if isinstance(self.from_date, datetime)
                else self.from_date
            )
            end = (
                self.to_date.date()
                if isinstance(self.to_date, datetime)
                else self.to_date
            )
            if start > end:
                raise ValueError("from_date phải nhỏ hơn hoặc bằng to_date")
        return self


# ==============================================================================
# 2. RESPONSE SCHEMAS (OUTPUT DTOs)
# ==============================================================================


class StockReceiptItemResponse(BaseModel):
    """Chi tiết từng dòng sản phẩm trong phiếu nhập kho."""

    item_id: int = Field(description="ID dòng chi tiết phiếu nhập", examples=[1])
    product_id: int = Field(description="ID sản phẩm", examples=[10])
    product_name: str = Field(
        description="Tên sản phẩm", examples=["Apple MacBook Pro 14 M3"]
    )
    image_src: str | None = Field(
        default=None,
        description="URL ảnh sản phẩm",
        examples=["https://res.cloudinary.com/.../macbook.png"],
    )
    quantity: int = Field(description="Số lượng nhập (> 0)", examples=[20])
    import_price: Decimal = Field(
        description="Đơn giá nhập (>= 0)", examples=[Decimal("15000000.00")]
    )
    subtotal: Decimal = Field(
        description="Thành tiền dòng (quantity * import_price)",
        examples=[Decimal("300000000.00")],
    )

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="before")
    @classmethod
    def extract_product_fields(cls, data: Any) -> Any:
        """Tự động lấy product_name và image_src từ relationship `product` nếu là ORM object."""
        if isinstance(data, dict):
            return data
        product = getattr(data, "product", None)
        if product is None:
            return data
        return {
            "item_id": getattr(data, "item_id", None),
            "product_id": getattr(data, "product_id", None),
            "product_name": getattr(data, "product_name", None)
            or getattr(product, "product_name", ""),
            "image_src": getattr(data, "image_src", None)
            or getattr(product, "image_src", None),
            "quantity": getattr(data, "quantity", 0),
            "import_price": getattr(data, "import_price", Decimal("0.00")),
            "subtotal": getattr(data, "subtotal", Decimal("0.00")),
        }


class StockReceiptSummaryResponse(BaseModel):
    """Thông tin tóm tắt phiếu nhập kho (dùng cho API danh sách có phân trang)."""

    receipt_id: int = Field(description="ID duy nhất của phiếu nhập kho", examples=[1])
    receipt_code: str = Field(
        description="Mã phiếu nhập kho", examples=["PN-20261210-0001"]
    )
    supplier_name: str = Field(
        description="Tên nhà cung cấp", examples=["Công ty TNHH Phân Phối ABC"]
    )
    status: StockReceiptStatus = Field(
        description="Trạng thái phiếu: DRAFT, COMPLETED, CANCELLED",
        examples=[StockReceiptStatus.DRAFT],
    )
    total_items: int = Field(
        description="Tổng số dòng sản phẩm khác nhau trong lô", examples=[3]
    )
    total_quantity: int = Field(
        description="Tổng số lượng sản phẩm nhập của cả lô", examples=[50]
    )
    total_amount: Decimal = Field(
        description="Tổng giá trị nhập của lô", examples=[Decimal("750000000.00")]
    )
    imported_at: datetime | None = Field(
        default=None,
        description="Thời điểm hoàn tất nhập kho (COMPLETED)",
    )
    created_at: datetime = Field(description="Thời gian tạo phiếu")
    updated_at: datetime = Field(description="Thời gian cập nhật gần nhất")

    model_config = ConfigDict(from_attributes=True)


class StockReceiptDetailResponse(StockReceiptSummaryResponse):
    """Thông tin chi tiết đầy đủ của một phiếu nhập kho kèm danh sách sản phẩm."""

    note: str | None = Field(default=None, description="Ghi chú lô hàng")
    items: list[StockReceiptItemResponse] = Field(
        default_factory=list,
        description="Danh sách chi tiết sản phẩm trong phiếu",
    )
