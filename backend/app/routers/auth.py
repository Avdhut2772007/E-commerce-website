import ipaddress
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from jwt import InvalidTokenError
from psycopg.types.json import Jsonb

from app.config import settings
from app.core.deps import get_current_admin
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    needs_rehash,
    verify_dummy_password,
    verify_password,
)
from app.db.session import get_db
from app.schemas.auth import AdminUserOut, LoginRequest, LoginResponse, MessageResponse

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _safe_ip(request: Request) -> str | None:
    if not request.client or not request.client.host:
        return None
    try:
        return str(ipaddress.ip_address(request.client.host))
    except ValueError:
        return None


def _log_audit(
    conn: psycopg.Connection,
    actor_id,
    action: str,
    entity_type: str,
    entity_id,
    request: Request,
    details: dict | None = None,
) -> None:
    conn.execute(
        """
        INSERT INTO admin_audit_logs (
            actor_id, action, entity_type, entity_id, details, ip_address
        )
        VALUES (%s, %s, %s, %s, %s, %s::inet)
        """,
        (
            actor_id,
            action,
            entity_type,
            entity_id,
            Jsonb(details or {}),
            _safe_ip(request),
        ),
    )


@router.post("/login", response_model=LoginResponse)
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    conn: psycopg.Connection = Depends(get_db),
):
    admin = conn.execute(
        """
        SELECT id, email, full_name, password_hash, role, is_active
        FROM admin_users
        WHERE email = %s
        """,
        (body.email,),
    ).fetchone()

    if not admin:
        verify_dummy_password(body.password)
        _log_audit(
            conn,
            actor_id=None,
            action="auth.login_failed",
            entity_type="admin_user",
            entity_id=None,
            request=request,
            details={"email": body.email, "reason": "unknown_email"},
        )
        conn.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not verify_password(body.password, admin["password_hash"]):
        _log_audit(
            conn,
            actor_id=admin["id"],
            action="auth.login_failed",
            entity_type="admin_user",
            entity_id=admin["id"],
            request=request,
            details={"reason": "invalid_password"},
        )
        conn.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not admin["is_active"]:
        _log_audit(
            conn,
            actor_id=admin["id"],
            action="auth.login_failed",
            entity_type="admin_user",
            entity_id=admin["id"],
            request=request,
            details={"reason": "inactive"},
        )
        conn.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    if needs_rehash(admin["password_hash"]):
        conn.execute(
            """
            UPDATE admin_users
            SET password_hash = %s, updated_at = now()
            WHERE id = %s
            """,
            (hash_password(body.password), admin["id"]),
        )

    token = create_access_token(str(admin["id"]), admin["role"])
    _log_audit(
        conn,
        actor_id=admin["id"],
        action="auth.login_success",
        entity_type="admin_user",
        entity_id=admin["id"],
        request=request,
        details={"role": admin["role"]},
    )
    conn.commit()

    response.set_cookie(
        key=settings.auth_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.effective_cookie_secure,
        max_age=settings.access_token_expire_minutes * 60,
        path="/api/v1",
    )

    return LoginResponse(
        message="Login successful",
        user=AdminUserOut(
            id=admin["id"],
            email=admin["email"],
            full_name=admin["full_name"],
            role=admin["role"],
            is_active=admin["is_active"],
        ),
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    response: Response,
    conn: psycopg.Connection = Depends(get_db),
):
    token = request.cookies.get(settings.auth_cookie_name)
    if token:
        try:
            payload = decode_access_token(token)
            user_id = UUID(str(payload["sub"]))
            row = conn.execute(
                "SELECT id FROM admin_users WHERE id = %s",
                (user_id,),
            ).fetchone()
            if row:
                _log_audit(
                    conn,
                    actor_id=row["id"],
                    action="auth.logout",
                    entity_type="admin_user",
                    entity_id=row["id"],
                    request=request,
                )
                conn.commit()
        except (InvalidTokenError, KeyError, ValueError):
            pass

    response.delete_cookie(
        key=settings.auth_cookie_name,
        path="/api/v1",
        httponly=True,
        samesite="lax",
        secure=settings.effective_cookie_secure,
    )
    return MessageResponse(message="Logged out")


@router.get("/me", response_model=AdminUserOut)
def me(admin: dict = Depends(get_current_admin)):
    return AdminUserOut(
        id=admin["id"],
        email=admin["email"],
        full_name=admin["full_name"],
        role=admin["role"],
        is_active=admin["is_active"],
    )
