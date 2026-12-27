from datetime import datetime
from decimal import Decimal
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class ProductStatus(str, Enum):
    draft = "draft"
    active = "active"
    archived = "archived"


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    slug: str = Field(min_length=1, max_length=90)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    slug: str | None = Field(default=None, min_length=1, max_length=90)

    @model_validator(mode="after")
    def reject_null_values(self):
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Category fields cannot be null")
        return self


class CategoryOut(BaseModel):
    id: UUID
    name: str
    slug: str
    created_at: datetime


class ProductCreate(BaseModel):
    category_id: UUID | None = None
    name: str = Field(min_length=1, max_length=200)
    slug: str = Field(min_length=1, max_length=220)
    description: str = ""
    price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    sku: str = Field(min_length=1, max_length=64)
    stock_qty: int = Field(default=0, ge=0)
    min_stock_threshold: int = Field(default=10, ge=0)
    status: ProductStatus = ProductStatus.draft
    specs: dict = Field(default_factory=dict)


class ProductUpdate(BaseModel):
    category_id: UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=200)
    slug: str | None = Field(default=None, min_length=1, max_length=220)
    description: str | None = None
    price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    sku: str | None = Field(default=None, min_length=1, max_length=64)
    stock_qty: int | None = Field(default=None, ge=0)
    min_stock_threshold: int | None = Field(default=None, ge=0)
    status: ProductStatus | None = None
    specs: dict | None = None

    @model_validator(mode="after")
    def reject_null_values(self):
        non_nullable = self.model_fields_set - {"category_id"}
        if any(getattr(self, field) is None for field in non_nullable):
            raise ValueError("Product fields cannot be null")
        return self


class ProductImageCreate(BaseModel):
    url: str = Field(min_length=1)
    alt_text: str = Field(default="", max_length=200)
    is_primary: bool = False
    sort_order: int = 0


class ProductImageOut(BaseModel):
    id: UUID
    product_id: UUID
    url: str
    alt_text: str
    is_primary: bool
    sort_order: int


class ProductVariantCreate(BaseModel):
    size: str | None = Field(default=None, max_length=40)
    color: str | None = Field(default=None, max_length=40)
    sku: str = Field(min_length=1, max_length=64)
    stock_qty: int = Field(default=0, ge=0)
    price_override: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )


class ProductVariantUpdate(BaseModel):
    size: str | None = Field(default=None, max_length=40)
    color: str | None = Field(default=None, max_length=40)
    sku: str | None = Field(default=None, min_length=1, max_length=64)
    stock_qty: int | None = Field(default=None, ge=0)
    price_override: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )

    @model_validator(mode="after")
    def reject_null_values(self):
        for field in self.model_fields_set & {"sku", "stock_qty"}:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class ProductVariantOut(BaseModel):
    id: UUID
    product_id: UUID
    size: str | None
    color: str | None
    sku: str
    stock_qty: int
    price_override: Decimal | None


class ProductOut(BaseModel):
    id: UUID
    category_id: UUID | None
    category_name: str | None = None
    name: str
    slug: str
    description: str
    price: Decimal
    sku: str
    stock_qty: int
    min_stock_threshold: int
    status: ProductStatus
    specs: dict
    created_at: datetime
    updated_at: datetime
    images: list[ProductImageOut] = Field(default_factory=list)
    variants: list[ProductVariantOut] = Field(default_factory=list)


class ProductListOut(BaseModel):
    items: list[ProductOut]
    total: int
