from datetime import datetime
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator


class AdminRole(str, Enum):
    founder = "founder"
    co_founder = "co_founder"
    catalog_admin = "catalog_admin"
    operations_manager = "operations_manager"
    support_agent = "support_agent"


class StaffCreate(BaseModel):
    email: str = Field(max_length=255)
    full_name: str = Field(min_length=1, max_length=120)
    role: AdminRole
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        email = value.strip().lower()
        parts = email.split("@")
        if len(parts) != 2 or not parts[0] or " " in email:
            raise ValueError("Invalid email address")
        domain = parts[1]
        if "." not in domain or any(not label for label in domain.split(".")):
            raise ValueError("Invalid email address")
        return email

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Full name cannot be empty")
        return normalized


class StaffRoleUpdate(BaseModel):
    role: AdminRole


class StaffUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    is_active: bool | None = None

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not normalized:
            raise ValueError("Full name cannot be empty")
        return normalized

    @model_validator(mode="after")
    def validate_changes(self):
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Staff fields cannot be null")
        return self


class StaffOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: AdminRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class StaffDetailOut(StaffOut):
    pass


class StaffListOut(BaseModel):
    items: list[StaffOut]
    total: int
    limit: int
    offset: int


class StaffListFilters(BaseModel):
    role: AdminRole | None = None
    is_active: bool | None = None
    search: str | None = Field(default=None, min_length=1, max_length=255)
    limit: int = Field(default=100, ge=1, le=100)
    offset: int = Field(default=0, ge=0)


class AuditLogFilters(BaseModel):
    actor_id: UUID | None = None
    action: str | None = Field(default=None, min_length=1, max_length=100)
    target_type: str | None = Field(default=None, min_length=1, max_length=50)
    created_from: datetime | None = None
    created_to: datetime | None = None
    limit: int = Field(default=100, ge=1, le=100)
    offset: int = Field(default=0, ge=0)

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.created_from and self.created_from.utcoffset() is None:
            raise ValueError("created_from must include a timezone")
        if self.created_to and self.created_to.utcoffset() is None:
            raise ValueError("created_to must include a timezone")
        if (
            self.created_from
            and self.created_to
            and self.created_from > self.created_to
        ):
            raise ValueError("created_from must be before or equal to created_to")
        return self


class AuditLogOut(BaseModel):
    id: int
    actor_id: UUID | None
    action: str
    target_type: str
    target_id: UUID | None
    details: dict
    ip_address: str | None
    created_at: datetime


class AuditLogListOut(BaseModel):
    items: list[AuditLogOut]
    total: int
    limit: int
    offset: int
