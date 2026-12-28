import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from jwt import InvalidTokenError

from app.config import settings

JWT_ALGORITHM = "HS256"

# Explicit Argon2id (memory-hard against GPU/ASIC cracking)
_ph = PasswordHasher(type=Type.ID)

# Computed once per process for constant-work checks on unknown emails
_DUMMY_HASH: str | None = None


def _get_dummy_hash() -> str:
    global _DUMMY_HASH
    if _DUMMY_HASH is None:
        _DUMMY_HASH = _ph.hash(secrets.token_hex(32))
    return _DUMMY_HASH


def _apply_pepper(password: str) -> str:
    if not settings.pepper_key:
        raise RuntimeError("PEPPER_KEY must be set in backend/.env")
    return hmac.new(
        key=settings.pepper_key.encode("utf-8"),
        msg=password.encode("utf-8"),
        digestmod=hashlib.sha256,
    ).hexdigest()


def hash_password(password: str) -> str:
    peppered = _apply_pepper(password)
    return _ph.hash(peppered)


def verify_password(password: str, stored_hash: str) -> bool:
    peppered = _apply_pepper(password)
    try:
        return _ph.verify(stored_hash, peppered)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(password: str) -> None:
    peppered = _apply_pepper(password)
    try:
        _ph.verify(_get_dummy_hash(), peppered)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        pass


def needs_rehash(stored_hash: str) -> bool:
    return _ph.check_needs_rehash(stored_hash)


def create_access_token(
    user_id: str,
    role: str,
    subject_type: str = "admin",
) -> str:
    if not settings.jwt_secret:
        raise RuntimeError("JWT_SECRET must be set in backend/.env")

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload = {
        "sub": str(user_id),
        "role": role,
        "subject_type": subject_type,
        "type": "access",
        "iat": now,
        "exp": expires_at,
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str, expected_subject_type: str = "admin") -> dict:
    if not settings.jwt_secret:
        raise RuntimeError("JWT_SECRET must be set in backend/.env")

    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[JWT_ALGORITHM],
        options={
            "require": ["sub", "role", "subject_type", "type", "iat", "exp"]
        },
    )
    if payload.get("type") != "access":
        raise InvalidTokenError("Invalid token type")
    if payload.get("subject_type") != expected_subject_type:
        raise InvalidTokenError("Invalid token subject type")
    return payload
