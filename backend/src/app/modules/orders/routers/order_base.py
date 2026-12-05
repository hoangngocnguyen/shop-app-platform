from fastapi import APIRouter


def create_order_router() -> APIRouter:
    return APIRouter(prefix="/orders", tags=["Order Management"])
