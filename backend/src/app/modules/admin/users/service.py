import math
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import String, asc, case, cast, desc, func, or_
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload, selectinload

from src.app.modules.admin.users.schema import (
    ShipperAreaResponse,
    ShipperAreaUpdateForm,
    ShippingAddressDTO,
    SortDirection,
    UserBlockForm,
    UserDetailResponse,
    UserDetailStatisticsResponseDTO,
    UserListResponse,
    UserOrderItemDTO,
    UserOrdersPaginatedDTO,
    UserRole,
    UserRoleUpdateForm,
    UserStatsResponse,
    UserStatus,
)
from src.app.modules.locations.model import Province, Ward
from src.app.modules.orders.model import Order, OrderDetail
from src.app.modules.products.model import Product
from src.app.modules.roles.model import Role
from src.app.modules.shipper.model import ShipperArea, ShipperAreaChangeRequest
from src.app.modules.shipping_addresses.model import ShippingAddress
from src.app.modules.users.model import User


def _parse_user_id(user_id: str) -> UUID:
    try:
        return UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy người dùng với ID: {user_id}")


def _get_role_code(role: UserRole) -> str:
    return "USER" if role == UserRole.CUSTOMER else role.value


def _map_user_to_response(user: User) -> UserDetailResponse:
    role_code = user.role.code.upper() if (user.role and user.role.code) else "USER"
    response_role = UserRole.CUSTOMER if role_code in ("USER", "CUSTOMER") else UserRole(role_code)

    return UserDetailResponse(
        userId=str(user.user_id),
        fullName=user.name or "",
        email=user.email or "",
        phone=user.phone,
        shippingAddresses=[
            ShippingAddressDTO(
                id=a.id, recipient_name=a.recipient_name, province_code=a.province_code,
                ward_code=a.ward_code, address_line=a.address_line, is_default=a.is_default,
                province_name=a.province_name, ward_name=a.ward_name, recipientName=a.recipient_name,
                phone=a.phone, province=a.province_name, ward=a.ward_name, detailAddress=a.address_line,
                isDefault=a.is_default,
            )
            for a in user.shipping_addresses
        ],
        role=response_role,
        status=UserStatus.BLOCKED if getattr(user, "is_blocked", False) else UserStatus.ACTIVE,
        reason=getattr(user, "block_reason", None),
        createdAt=user.created_at,
        updatedAt=user.updated_at,
    )


def get_users_paginated(
    db: Session,
    page: int = 0,
    page_size: int = 10,
    search: str | None = None,
    role: str | None = None,
    status_filter: str | None = None,
    sort_by: str = "createdAt",
    sort_dir: str = "desc",
) -> UserListResponse:
    query = db.query(User).options(
        joinedload(User.role),
        selectinload(User.shipping_addresses).joinedload(ShippingAddress.province),
        selectinload(User.shipping_addresses).joinedload(ShippingAddress.ward),
    )

    if search and search.strip():
        fmt = f"%{search.strip()}%"
        filters = [User.name.ilike(fmt), User.email.ilike(fmt), User.phone.ilike(fmt), cast(User.user_id, String).ilike(fmt)]
        if hasattr(User, "username"):
            filters.append(getattr(User, "username").ilike(fmt))
        query = query.filter(or_(*filters))

    if role:
        role_code = _get_role_code(UserRole(role.upper()))
        query = query.join(User.role).filter(Role.code == role_code)

    if status_filter:
        norm_status = status_filter.upper()
        if norm_status == UserStatus.BLOCKED.value:
            query = query.filter(User.is_blocked.is_(True))
        elif norm_status == UserStatus.ACTIVE.value:
            query = query.filter(User.is_blocked.is_(False))

    sort_cols = {"createdAt": User.created_at, "fullName": User.name, "email": User.email}
    sort_col = sort_cols.get(sort_by, User.created_at)
    query = query.order_by(asc(sort_col) if sort_dir.lower() == "asc" else desc(sort_col))

    total = query.count()
    users = query.offset(page * page_size).limit(page_size).all()
    return UserListResponse(
        content=[_map_user_to_response(u) for u in users],
        page=page,
        page_size=page_size,
        total=total,
        total_pages=math.ceil(total / page_size) if total > 0 else 0,
    )


def get_user_stats(db: Session) -> UserStatsResponse:
    total, customers, admins, staff, shippers, blocked = (
        db.query(
            func.count(User.user_id),
            func.coalesce(func.sum(case((func.upper(Role.code).in_(("USER", "CUSTOMER")), 1), else_=0)), 0),
            func.coalesce(func.sum(case((func.upper(Role.code) == "ADMIN", 1), else_=0)), 0),
            func.coalesce(func.sum(case((func.upper(Role.code) == "STAFF", 1), else_=0)), 0),
            func.coalesce(func.sum(case((func.upper(Role.code) == "SHIPPER", 1), else_=0)), 0),
            func.coalesce(func.sum(case((User.is_blocked.is_(True), 1), else_=0)), 0),
        )
        .join(Role, User.role_id == Role.id)
        .one()
    )
    return UserStatsResponse(
        total=total,
        customers=customers,
        admins=admins,
        staff=staff,
        shippers=shippers,
        blocked=blocked,
    )


def _get_user_or_404(db: Session, user_id: str) -> User:
    user = (
        db.query(User)
        .options(
            joinedload(User.role),
            selectinload(User.shipping_addresses).joinedload(ShippingAddress.province),
            selectinload(User.shipping_addresses).joinedload(ShippingAddress.ward),
        )
        .filter(User.user_id == _parse_user_id(user_id))
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy người dùng với ID: {user_id}")
    return user


def get_user_by_id(db: Session, user_id: str) -> UserDetailResponse:
    user = _get_user_or_404(db, user_id)
    return _map_user_to_response(user)


def block_user(db: Session, user_id: str, form: UserBlockForm) -> UserDetailResponse:
    user = _get_user_or_404(db, user_id)
    user.is_blocked = form.isBlocked
    user.block_reason = form.reason.strip() if form.isBlocked and form.reason else None
    try:
        db.commit()
        db.refresh(user)
        return _map_user_to_response(user)
    except SQLAlchemyError as error:
        db.rollback()
        raise HTTPException(status_code=500, detail="Không thể thay đổi trạng thái tài khoản") from error


def update_user_role(
    db: Session,
    user_id: str,
    form: UserRoleUpdateForm,
) -> UserDetailResponse:
    user = _get_user_or_404(db, user_id)
    role_code = _get_role_code(form.role)
    role = db.query(Role).filter(Role.code == role_code).first()
    if not role:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy vai trò: {role_code}")

    current_role_code = user.role.code.upper() if user.role and user.role.code else ""
    if current_role_code == "SHIPPER" and role_code != "SHIPPER":
        active_shipping_count = (
            db.query(func.count(Order.order_id))
            .filter(
                Order.shipper_id == user.user_id,
                Order.status.in_(("PROCESSING", "SHIPPING")),
            )
            .scalar()
            or 0
        )
        if active_shipping_count:
            raise HTTPException(
                status_code=409,
                detail="Không thể gỡ vai trò Shipper khi tài khoản vẫn đang giữ đơn. Hãy chuyển đơn cho shipper khác trước.",
            )

    user.role = role
    try:
        db.commit()
        db.refresh(user)
        return _map_user_to_response(user)
    except SQLAlchemyError as error:
        db.rollback()
        raise HTTPException(status_code=500, detail="Không thể cập nhật vai trò người dùng") from error


def get_user_statistics(
    db: Session,
    user_id: str,
    page: int = 1,
    page_size: int = 10,
    status: str | None = None,
    search: str | None = None,
) -> UserDetailStatisticsResponseDTO:
    uid = _parse_user_id(user_id)
    user = _get_user_or_404(db, user_id)

    total_orders = db.query(func.count(Order.order_id)).filter(Order.user_id == uid).scalar() or 0
    total_spent = (
        db.query(func.coalesce(func.sum(Order.total), 0))
        .filter(Order.user_id == uid, Order.status != "CANCELLED")
        .scalar()
        or 0
    )

    query = db.query(Order).filter(Order.user_id == uid)
    if status and status.strip():
        query = query.filter(Order.status == status.strip().upper())
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Order.order_id.ilike(term),
                Order.shipping_recipient_name.ilike(term),
                Order.order_details.any(OrderDetail.product.has(Product.product_name.ilike(term))),
            )
        )

    orders_count = query.count()
    offset = max(0, (page - 1) * page_size)
    orders = query.order_by(desc(Order.order_date)).offset(offset).limit(page_size).all()

    default_addr = next((a for a in user.shipping_addresses if a.is_default), None)
    if not default_addr and user.shipping_addresses:
        default_addr = user.shipping_addresses[0]
    address_str = (
        ", ".join(p for p in [default_addr.address_line, default_addr.ward_name, default_addr.province_name] if p)
        if default_addr
        else None
    )

    role_code = user.role.code.upper() if (user.role and user.role.code) else "CUSTOMER"

    shipping_dtos = [
        ShippingAddressDTO(
            id=a.id, recipient_name=a.recipient_name, province_code=a.province_code,
            ward_code=a.ward_code, address_line=a.address_line, is_default=a.is_default,
            province_name=a.province_name, ward_name=a.ward_name, recipientName=a.recipient_name,
            phone=a.phone, province=a.province_name, ward=a.ward_name, detailAddress=a.address_line,
            isDefault=a.is_default,
        )
        for a in user.shipping_addresses
    ]

    return UserDetailStatisticsResponseDTO(
        user_id=str(user.user_id),
        full_name=user.name or "",
        email=user.email or "",
        phone=user.phone,
        address=address_str,
        shipping_addresses=shipping_dtos,
        role="CUSTOMER" if role_code in ("USER", "CUSTOMER") else role_code,
        status="BLOCKED" if getattr(user, "is_blocked", False) else "ACTIVE",
        created_at=user.created_at,
        total_orders=total_orders,
        total_spent=float(total_spent),
        orders=UserOrdersPaginatedDTO(
            items=[
                UserOrderItemDTO(
                    order_id=o.order_id,
                    recipient_name=o.shipping_recipient_name,
                    recipient_phone=o.shipping_phone,
                    total_amount=float(o.total),
                    status=o.status,
                    created_at=o.order_date,
                )
                for o in orders
            ],
            total=orders_count,
            page=page,
            page_size=page_size,
            total_pages=math.ceil(orders_count / page_size) if orders_count > 0 else 0,
        ),
    )



def delete_user(db: Session, user_id: str) -> None:
    uid = _parse_user_id(user_id)
    user = db.query(User).filter(User.user_id == uid).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy người dùng với ID: {user_id}")

    if db.query(Order).filter(Order.user_id == uid).first():
        raise HTTPException(status_code=409, detail="Không thể xóa người dùng đã có đơn hàng")

    db.delete(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Không thể xóa người dùng do còn dữ liệu liên quan") from None


def _ensure_shipper_user(db: Session, user_id: str) -> User:
    user = _get_user_or_404(db, user_id)
    role_code = user.role.code.upper() if (user.role and user.role.code) else ""
    if role_code != "SHIPPER":
        raise HTTPException(
            status_code=400,
            detail="Chỉ có thể gán khu vực giao hàng cho tài khoản có vai trò Shipper",
        )
    return user


def _map_shipper_area(area: ShipperArea) -> ShipperAreaResponse:
    return ShipperAreaResponse(
        id=area.id,
        shipper_id=str(area.shipper_id),
        province_code=area.province_code,
        province_name=area.province.name if area.province else None,
        ward_code=area.ward_code,
        ward_name=area.ward.name if area.ward else None,
        created_at=area.created_at,
    )


def get_shipper_areas(db: Session, user_id: str) -> list[ShipperAreaResponse]:
    user = _get_user_or_404(db, user_id)
    active_shipping_count = (
        db.query(func.count(Order.order_id))
        .filter(
            Order.shipper_id == user.user_id,
            Order.status.in_(("PROCESSING", "SHIPPING")),
        )
        .scalar()
        or 0
    )
    areas = (
        db.query(ShipperArea)
        .options(joinedload(ShipperArea.province), joinedload(ShipperArea.ward))
        .filter(ShipperArea.shipper_id == user.user_id)
        .order_by(ShipperArea.province_code.asc(), ShipperArea.ward_code.asc())
        .all()
    )
    return [
        ShipperAreaResponse(
            id=area.id,
            shipper_id=str(area.shipper_id),
            province_code=area.province_code,
            province_name=area.province.name if area.province else None,
            ward_code=area.ward_code,
            ward_name=area.ward.name if area.ward else None,
            created_at=area.created_at,
            active_shipping_count=active_shipping_count,
        )
        for area in areas
    ]


def replace_shipper_areas(
    db: Session,
    user_id: str,
    form: ShipperAreaUpdateForm,
) -> list[ShipperAreaResponse]:
    user = _ensure_shipper_user(db, user_id)

    unique_pairs: list[tuple[str, str]] = []
    seen: set[tuple[str, str]] = set()
    for item in form.areas:
        pair = (item.province_code.strip(), item.ward_code.strip())
        if not pair[0] or not pair[1]:
            raise HTTPException(
                status_code=400,
                detail="Mã tỉnh/thành và phường/xã không được để trống",
            )
        if pair not in seen:
            seen.add(pair)
            unique_pairs.append(pair)

    if unique_pairs:
        ward_codes = [ward_code for _, ward_code in unique_pairs]
        wards = (
            db.query(Ward)
            .filter(Ward.code.in_(ward_codes))
            .all()
        )
        ward_map = {w.code: w for w in wards}
        province_codes = {province_code for province_code, _ in unique_pairs}
        valid_provinces = {
            p.code
            for p in db.query(Province.code).filter(Province.code.in_(province_codes)).all()
        }

        for province_code, ward_code in unique_pairs:
            if province_code not in valid_provinces:
                raise HTTPException(
                    status_code=400,
                    detail=f"Mã tỉnh/thành không hợp lệ: {province_code}",
                )
            ward = ward_map.get(ward_code)
            if not ward or ward.province_code != province_code:
                raise HTTPException(
                    status_code=400,
                    detail=f"Phường/xã '{ward_code}' không thuộc tỉnh/thành '{province_code}'",
                )

    try:
        db.query(ShipperArea).filter(ShipperArea.shipper_id == user.user_id).delete(
            synchronize_session=False
        )
        for province_code, ward_code in unique_pairs:
            db.add(
                ShipperArea(
                    shipper_id=user.user_id,
                    province_code=province_code,
                    ward_code=ward_code,
                )
            )
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Không thể cập nhật khu vực phụ trách cho shipper",
        ) from error

    return get_shipper_areas(db=db, user_id=user_id)


def delete_shipper_area(db: Session, user_id: str, area_id: int) -> None:
    user = _ensure_shipper_user(db, user_id)
    area = (
        db.query(ShipperArea)
        .filter(ShipperArea.id == area_id, ShipperArea.shipper_id == user.user_id)
        .first()
    )
    if not area:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy khu vực phụ trách của shipper này",
        )
    db.delete(area)
    try:
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Không thể gỡ khu vực phụ trách của shipper",
        ) from error


def get_pending_shipper_area_requests(
    db: Session,
) -> list[dict[str, Any]]:
    rows = (
        db.query(ShipperAreaChangeRequest)
        .options(
            joinedload(ShipperAreaChangeRequest.province),
            joinedload(ShipperAreaChangeRequest.ward),
        )
        .filter(ShipperAreaChangeRequest.status == "PENDING")
        .order_by(ShipperAreaChangeRequest.requested_at.asc())
        .all()
    )
    return [
        {
            "id": row.id,
            "shipper_id": str(row.shipper_id),
            "province_code": row.province_code,
            "province_name": row.province.name if row.province else None,
            "ward_code": row.ward_code,
            "ward_name": row.ward.name if row.ward else None,
            "status": row.status,
            "requested_at": row.requested_at,
        }
        for row in rows
    ]


def get_delivery_shippers(db: Session) -> list[dict[str, Any]]:
    shippers = (
        db.query(User)
        .join(Role, User.role_id == Role.id)
        .filter(func.upper(Role.code) == "SHIPPER")
        .order_by(User.name.asc())
        .all()
    )
    return [
        {
            "userId": str(shipper.user_id),
            "name": shipper.name,
            "phone": shipper.phone,
            "role": "SHIPPER",
            "status": "BLOCKED" if shipper.is_blocked else "ACTIVE",
            "areas": [
                {
                    "id": area.id,
                    "shipper_id": str(area.shipper_id),
                    "province_code": area.province_code,
                    "province_name": area.province.name if area.province else None,
                    "ward_code": area.ward_code,
                    "ward_name": area.ward.name if area.ward else None,
                    "created_at": area.created_at,
                    "active_shipping_count": 0,
                }
                for area in db.query(ShipperArea)
                .options(joinedload(ShipperArea.province), joinedload(ShipperArea.ward))
                .filter(ShipperArea.shipper_id == shipper.user_id)
                .all()
            ],
            "active_shipping_count": db.query(func.count(Order.order_id))
            .filter(
                Order.shipper_id == shipper.user_id,
                Order.status.in_(("PROCESSING", "SHIPPING")),
            )
            .scalar()
            or 0,
        }
        for shipper in shippers
    ]


def approve_shipper_area_request(db: Session, request_id: int) -> list[ShipperAreaResponse]:
    request = db.get(ShipperAreaChangeRequest, request_id)
    if not request or request.status != "PENDING":
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu đang chờ duyệt")
    existing = (
        db.query(ShipperArea)
        .filter(
            ShipperArea.shipper_id == request.shipper_id,
            ShipperArea.province_code == request.province_code,
            ShipperArea.ward_code == request.ward_code,
        )
        .first()
    )
    if not existing:
        db.add(
            ShipperArea(
                shipper_id=request.shipper_id,
                province_code=request.province_code,
                ward_code=request.ward_code,
            )
        )
    request.status = "APPROVED"
    request.reviewed_at = datetime.now(UTC)
    db.commit()
    return get_shipper_areas(db, str(request.shipper_id))


def reject_shipper_area_request(db: Session, request_id: int) -> None:
    request = db.get(ShipperAreaChangeRequest, request_id)
    if not request or request.status != "PENDING":
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu đang chờ duyệt")
    request.status = "REJECTED"
    request.reviewed_at = datetime.now(UTC)
    db.commit()


def request_shipper_area_changes(
    db: Session,
    user_id: UUID,
    form: ShipperAreaUpdateForm,
) -> None:
    user = _get_user_or_404(db, str(user_id))
    if not user.role or user.role.code.upper() != "SHIPPER":
        raise HTTPException(status_code=400, detail="Chỉ shipper mới được đề xuất khu vực")

    requested_pairs = {
        (item.province_code.strip(), item.ward_code.strip())
        for item in form.areas
    }
    if len(requested_pairs) > 10:
        raise HTTPException(status_code=400, detail="Tối đa 10 phường/xã cho mỗi shipper")

    existing_pairs = {
        (area.province_code, area.ward_code)
        for area in db.query(ShipperArea)
        .filter(ShipperArea.shipper_id == user.user_id)
        .all()
    }
    pending_pairs = {
        (row.province_code, row.ward_code)
        for row in db.query(ShipperAreaChangeRequest)
        .filter(
            ShipperAreaChangeRequest.shipper_id == user.user_id,
            ShipperAreaChangeRequest.status == "PENDING",
        )
        .all()
    }
    for pair in requested_pairs:
        if pair in existing_pairs or pair in pending_pairs:
            continue
        db.add(
            ShipperAreaChangeRequest(
                shipper_id=user.user_id,
                province_code=pair[0],
                ward_code=pair[1],
            )
        )
    db.commit()