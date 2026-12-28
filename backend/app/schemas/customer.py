from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator


def _normalize_email(value: str) -> str:
    email = value.strip().lower()
    parts = email.split("@")
    if len(parts) != 2 or not parts[0] or " " in email:
        raise ValueError("Invalid email address")
    domain = parts[1]
    if "." not in domain or any(not label for label in domain.split(".")):
        raise ValueError("Invalid email address")
    return email


def _normalize_required_text(value: str) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError("Field cannot be empty")
    return normalized


class CustomerRegister(BaseModel):
    email: str = Field(max_length=255)
    full_name: str = Field(min_length=1, max_length=120)
    phone: str | None = Field(default=None, max_length=20)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return _normalize_email(value)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        return _normalize_required_text(value)

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class CustomerLogin(BaseModel):
    email: str = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return _normalize_email(value)


class CustomerOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    phone: str | None
    created_at: datetime


class CustomerAuthResponse(BaseModel):
    message: str
    customer: CustomerOut


class MessageResponse(BaseModel):
    message: str


class AddressCreate(BaseModel):
    label: str = Field(default="Home", min_length=1, max_length=40)
    recipient_name: str = Field(min_length=1, max_length=120)
    phone: str = Field(min_length=1, max_length=20)
    line1: str = Field(min_length=1, max_length=200)
    line2: str | None = Field(default=None, max_length=200)
    city: str = Field(min_length=1, max_length=100)
    state: str = Field(min_length=1, max_length=100)
    postal_code: str = Field(min_length=1, max_length=20)
    country: str = Field(default="India", min_length=1, max_length=60)
    is_default: bool = False

    @field_validator(
        "label", "recipient_name", "phone", "line1", "city", "state",
        "postal_code", "country",
    )
    @classmethod
    def normalize_text(cls, value: str) -> str:
        return _normalize_required_text(value)

    @field_validator("line2")
    @classmethod
    def normalize_line2(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class AddressUpdate(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=40)
    recipient_name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = Field(default=None, min_length=1, max_length=20)
    line1: str | None = Field(default=None, min_length=1, max_length=200)
    line2: str | None = Field(default=None, max_length=200)
    city: str | None = Field(default=None, min_length=1, max_length=100)
    state: str | None = Field(default=None, min_length=1, max_length=100)
    postal_code: str | None = Field(default=None, min_length=1, max_length=20)
    country: str | None = Field(default=None, min_length=1, max_length=60)
    is_default: bool | None = None

    @field_validator(
        "label", "recipient_name", "phone", "line1", "city", "state",
        "postal_code", "country",
    )
    @classmethod
    def normalize_text(cls, value: str | None) -> str | None:
        return _normalize_required_text(value) if value is not None else None

    @field_validator("line2")
    @classmethod
    def normalize_line2(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @model_validator(mode="after")
    def validate_changes(self):
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        if any(
            getattr(self, field) is None
            for field in self.model_fields_set - {"line2"}
        ):
            raise ValueError("Address fields cannot be null")
        return self


class AddressOut(BaseModel):
    id: UUID
    label: str
    recipient_name: str
    phone: str
    line1: str
    line2: str | None
    city: str
    state: str
    postal_code: str
    country: str
    is_default: bool
    created_at: datetime
