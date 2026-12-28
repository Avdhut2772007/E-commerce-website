from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PromoCreate(StrictModel):
    code: str = Field(min_length=1, max_length=40)
    discount_type: Literal["percent", "fixed"]
    discount_value: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    min_order_amount: Decimal = Field(
        default=Decimal("0"), ge=0, max_digits=12, decimal_places=2
    )
    expires_at: datetime | None = None
    usage_limit: int | None = Field(default=None, gt=0)
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Promo code cannot be empty")
        return normalized

    @field_validator("expires_at")
    @classmethod
    def normalize_expiration(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("expires_at must include a timezone")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def validate_discount(self):
        if self.discount_type == "percent" and self.discount_value > 100:
            raise ValueError("Percentage discount cannot exceed 100")
        return self


class PromoUpdate(StrictModel):
    code: str | None = Field(default=None, min_length=1, max_length=40)
    discount_type: Literal["percent", "fixed"] | None = None
    discount_value: Decimal | None = Field(
        default=None, gt=0, max_digits=10, decimal_places=2
    )
    min_order_amount: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    expires_at: datetime | None = None
    usage_limit: int | None = Field(default=None, gt=0)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Promo code cannot be empty")
        return normalized

    @field_validator("expires_at")
    @classmethod
    def normalize_expiration(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("expires_at must include a timezone")
        return value.astimezone(timezone.utc)

    @model_validator(mode="after")
    def validate_changes(self):
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        for field in self.model_fields_set - {"expires_at", "usage_limit"}:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        effective_type = self.discount_type
        effective_value = self.discount_value
        if effective_type == "percent" and effective_value is not None:
            if effective_value > 100:
                raise ValueError("Percentage discount cannot exceed 100")
        return self


class PromoOut(BaseModel):
    id: UUID
    code: str
    discount_type: str
    discount_value: Decimal
    min_order_amount: Decimal
    expires_at: datetime | None
    usage_limit: int | None
    used_count: int
    is_active: bool
    created_at: datetime


class OrderLine(StrictModel):
    product_id: UUID
    variant_id: UUID | None = None
    quantity: int = Field(ge=1, le=1000)


class PromoValidationRequest(StrictModel):
    code: str = Field(min_length=1, max_length=40)
    items: list[OrderLine] = Field(min_length=1, max_length=100)

    @field_validator("code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Promo code cannot be empty")
        return normalized

    @model_validator(mode="after")
    def reject_duplicate_lines(self):
        _reject_duplicate_lines(self.items)
        return self


class CheckoutRequest(StrictModel):
    shipping_address_id: UUID
    items: list[OrderLine] = Field(min_length=1, max_length=100)
    promo_code: str | None = Field(default=None, min_length=1, max_length=40)

    @field_validator("promo_code")
    @classmethod
    def normalize_code(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Promo code cannot be empty")
        return normalized

    @model_validator(mode="after")
    def reject_duplicate_lines(self):
        _reject_duplicate_lines(self.items)
        return self


def _reject_duplicate_lines(items: list[OrderLine]) -> None:
    line_keys = [(item.product_id, item.variant_id) for item in items]
    if len(line_keys) != len(set(line_keys)):
        raise ValueError("Duplicate product/variant lines are not allowed")


class PromoValidationOut(BaseModel):
    valid: bool
    code: str
    subtotal: Decimal
    discount_amount: Decimal = Decimal("0.00")
    message: str


class OrderStatus(str, Enum):
    processing = "processing"
    shipped = "shipped"
    delivered = "delivered"
    cancelled = "cancelled"


class OrderStatusUpdate(StrictModel):
    status: OrderStatus


class OrderItemOut(BaseModel):
    id: UUID
    product_id: UUID | None
    variant_id: UUID | None
    product_name_snapshot: str
    sku_snapshot: str
    unit_price: Decimal
    quantity: int


class OrderOut(BaseModel):
    id: UUID
    order_number: str
    customer_id: UUID | None
    shipping_address: dict
    delivery_method: str
    promo_code_id: UUID | None
    subtotal: Decimal
    discount_amount: Decimal
    shipping_fee: Decimal
    total_amount: Decimal
    status: OrderStatus
    payment_status: str
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemOut]


class OrderListOut(BaseModel):
    items: list[OrderOut]
    total: int
    limit: int
    offset: int
