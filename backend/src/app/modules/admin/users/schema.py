from datetime import datetime
from enum import Enum
from typing import Any, List, Optional

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    model_validator,
)

from src.app.modules.shipping_addresses.schema import ShippingAddressResponse


# ==========================================
# Enums
# ==========================================
class UserRole(str, Enum):
    ADMIN = "ADMIN"
    CUSTOMER = "CUSTOMER"
    STAFF = "STAFF"
    SHIPPER = "SHIPPER"


class UserStatus(str, Enum):
    ACTIVE = "ACTIVE"
    BLOCKED = "BLOCKED"


class SortDirection(str, Enum):
    ASC = "asc"
    DESC = "desc"


class UserBlockForm(BaseModel):
    isBlocked: bool = Field(..., description="true: Khóa tài khoản, false: Mở khóa tài khoản")
    reason: Optional[str] = Field(
        default=None,
        max_length=500,
        description="Lý do khóa tài khoản",
    )

    @model_validator(mode="after")
    def validate_reason_if_blocked(self) -> "UserBlockForm":
        if self.isBlocked and not (self.reason and self.reason.strip()):
            raise ValueError("Vui lòng nhập lý do khóa tài khoản")
        return self


class UserRoleUpdateForm(BaseModel):
    role: UserRole = Field(..., description="Vai trò hệ thống mới")


class ShipperAreaInput(BaseModel):
    province_code: str = Field(..., min_length=1, max_length=20)
    ward_code: str = Field(..., min_length=1, max_length=20)


class ShipperAreaUpdateForm(BaseModel):
    areas: list[ShipperAreaInput] = Field(
        default_factory=list,
        description="Danh sách khu vực (tỉnh/phường) phụ trách của shipper",
    )


class ShipperAreaChangeRequestResponse(BaseModel):
    id: int
    shipper_id: str
    province_code: str
    province_name: Optional[str] = None
    ward_code: str
    ward_name: Optional[str] = None
    status: str
    requested_at: datetime





class ShipperAreaResponse(BaseModel):
    id: int
    shipper_id: str
    province_code: str
    province_name: Optional[str] = None
    ward_code: str
    ward_name: Optional[str] = None
    created_at: datetime
    active_shipping_count: int = 0


class AdminDeliveryShipperResponse(BaseModel):
    userId: str
    name: Optional[str] = None
    phone: Optional[str] = None
    role: str
    status: UserStatus
    areas: list[ShipperAreaResponse] = Field(default_factory=list)
    active_shipping_count: int = 0


# ==========================================
# Query Parameters Schema
# ==========================================
class AdminUserQueryParams(BaseModel):
    page: int = Field(default=0, ge=0, description="Số trang (mặc định = 0)")
    page_size: int = Field(default=10, ge=1, le=100, description="Số lượng bản ghi mỗi trang (mặc định = 10)")
    search: Optional[str] = Field(default=None, description="Tìm kiếm theo tên, userId, hoặc số điện thoại")
    role: Optional[UserRole] = Field(default=None, description="Lọc theo vai trò (ADMIN, CUSTOMER, STAFF)")
    status: Optional[UserStatus] = Field(default=None, description="Lọc theo tình trạng tài khoản (ACTIVE, BLOCKED)")
    sortBy: Optional[str] = Field(default="createdAt", description="Trường dùng để sắp xếp (VD: createdAt, fullName)")
    sortDir: Optional[SortDirection] = Field(default=SortDirection.DESC, description="Chiều sắp xếp: asc hoặc desc")


# ==========================================
# Shipping Address Schema (Địa chỉ phân cấp - Admin Read-only)
# ==========================================
class ShippingAddressDTO(ShippingAddressResponse):
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
    )

    recipient_name: str = Field(..., exclude=True)
    province_code: str = Field(..., exclude=True)
    ward_code: str = Field(..., exclude=True)
    address_line: str = Field(..., exclude=True)
    is_default: bool = Field(..., exclude=True)
    province_name: Optional[str] = Field(default=None, exclude=True)
    ward_name: Optional[str] = Field(default=None, exclude=True)

    recipientName: Optional[str] = Field(default=None, description="Tên người nhận")
    province: Optional[str] = Field(
        default=None,
        description="Tỉnh / Thành phố",
    )
    district: Optional[str] = Field(default=None, description="Quận / Huyện")
    ward: Optional[str] = Field(default=None, description="Phường / Xã")
    detailAddress: Optional[str] = Field(
        default=None,
        description="Địa chỉ chi tiết (số nhà, tên đường)",
    )
    isDefault: bool = Field(default=False, description="Địa chỉ mặc định hay không")


# ==========================================
# Response DTO Schemas
# ==========================================
class UserDetailResponse(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
    )

    userId: str = Field(
        ..., 
        validation_alias=AliasChoices("userId", "id"), 
        description="ID duy nhất của người dùng"
    )
    fullName: str = Field(
        ..., 
        validation_alias=AliasChoices("fullName", "full_name"), 
        description="Họ và tên người dùng"
    )
    email: EmailStr = Field(..., description="Địa chỉ email")
    phone: Optional[str] = Field(default=None, description="Số điện thoại liên lạc")
    shippingAddresses: List[ShippingAddressDTO] = Field(
        default_factory=list,
        validation_alias=AliasChoices("shippingAddresses", "shipping_addresses"),
        description="Danh sách địa chỉ giao hàng phân cấp (Read-only)"
    )
    role: UserRole = Field(..., description="Vai trò người dùng (ADMIN, CUSTOMER, STAFF)")
    status: UserStatus = Field(
        default=UserStatus.ACTIVE,
        description="Trạng thái tài khoản (ACTIVE, BLOCKED)"
    )
    reason: Optional[str] = Field(
        default=None, 
        validation_alias=AliasChoices("reason", "block_reason"), 
        description="Lý do khóa tài khoản (nếu bị khóa)"
    )
    createdAt: datetime = Field(
        ..., 
        validation_alias=AliasChoices("createdAt", "created_at"), 
        description="Thời gian tạo tài khoản"
    )
    updatedAt: Optional[datetime] = Field(
        default=None, 
        validation_alias=AliasChoices("updatedAt", "updated_at"), 
        description="Thời gian cập nhật gần nhất"
    )

    @model_validator(mode="before")
    @classmethod
    def resolve_status_from_orm(cls, data: Any) -> Any:
        """Tự động tính toán status = BLOCKED nếu object DB có is_blocked = True"""
        if hasattr(data, "is_blocked"):
            status_val = UserStatus.BLOCKED if getattr(data, "is_blocked", False) else UserStatus.ACTIVE
            if isinstance(data, dict):
                data["status"] = status_val
            else:
                setattr(data, "status", status_val)
        return data


class UserListResponse(BaseModel):
    content: List[UserDetailResponse] = Field(..., description="Danh sách người dùng")
    page: int = Field(..., description="Trang hiện tại (bắt đầu từ 0)")
    page_size: int = Field(..., description="Số bản ghi mỗi trang")
    total: int = Field(..., description="Tổng số người dùng")
    total_pages: int = Field(..., description="Tổng số trang")


class UserStatsResponse(BaseModel):
    total: int = Field(..., description="Tổng số tài khoản")
    customers: int = Field(..., description="Số tài khoản khách hàng")
    admins: int = Field(..., description="Số tài khoản quản trị viên")
    staff: int = Field(..., description="Số tài khoản nhân viên")
    shippers: int = Field(..., description="Số tài khoản shipper")
    blocked: int = Field(..., description="Số tài khoản bị khóa")


# ==========================================
# User Statistics & Orders DTOs
# ==========================================
class UserOrderItemDTO(BaseModel):
    order_id: str
    recipient_name: str
    recipient_phone: Optional[str] = None
    total_amount: float
    status: str
    created_at: datetime


class UserOrdersPaginatedDTO(BaseModel):
    items: List[UserOrderItemDTO]
    total: int
    page: int
    page_size: int
    total_pages: int


class UserDetailStatisticsResponseDTO(BaseModel):
    user_id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    address: Optional[str] = None
    shipping_addresses: List[ShippingAddressDTO] = Field(default_factory=list)
    role: str
    status: str
    created_at: datetime
    total_orders: int
    total_spent: float
    orders: UserOrdersPaginatedDTO
