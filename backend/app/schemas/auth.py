from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class LoginRequest(BaseModel):
    email: str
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


class AdminUserOut(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    is_active: bool


class LoginResponse(BaseModel):
    message: str
    user: AdminUserOut


class MessageResponse(BaseModel):
    message: str
