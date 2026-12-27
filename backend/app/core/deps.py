from uuid import UUID

import psycopg
from fastapi import Depends, HTTPException, Request, status
from jwt import InvalidTokenError

from app.config import settings
from app.core.security import decode_access_token
from app.db.session import get_db

ADMIN_ROLES = (
    "founder",
    "co_founder",
    "operations_manager",
    "catalog_admin",
    "support_agent",
)


def get_current_admin(
    request: Request,
    conn: psycopg.Connection = Depends(get_db),
) -> dict:
    token = request.cookies.get(settings.auth_cookie_name)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    try:
        payload = decode_access_token(token)
        user_id = UUID(str(payload["sub"]))
    except (InvalidTokenError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    admin = conn.execute(
        """
        SELECT id, email, full_name, role, is_active
        FROM admin_users
        WHERE id = %s
        """,
        (user_id,),
    ).fetchone()

    if not admin or not admin["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found or inactive",
        )

    return admin


def require_roles(*allowed_roles: str):
    invalid = [role for role in allowed_roles if role not in ADMIN_ROLES]
    if invalid:
        raise ValueError(f"Unknown admin role(s): {', '.join(invalid)}")

    def role_checker(admin: dict = Depends(get_current_admin)) -> dict:
        if admin["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Insufficient permissions",
            )
        return admin

    return role_checker
