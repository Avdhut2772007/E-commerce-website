from uuid import UUID

import psycopg
from fastapi import Depends, HTTPException, Request, status
from jwt import InvalidTokenError

from app.core.security import decode_access_token
from app.db.session import get_db

CUSTOMER_COOKIE_NAME = "customer_access_token"


def get_current_customer(
    request: Request,
    conn: psycopg.Connection = Depends(get_db),
) -> dict:
    token = request.cookies.get(CUSTOMER_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )

    try:
        payload = decode_access_token(token, expected_subject_type="customer")
        if payload.get("role") != "customer":
            raise InvalidTokenError("Invalid customer token scope")
        customer_id = UUID(str(payload["sub"]))
    except (InvalidTokenError, KeyError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )

    customer = conn.execute(
        """
        SELECT id, email, full_name, phone, is_active, created_at, updated_at
        FROM customers
        WHERE id = %s
        """,
        (customer_id,),
    ).fetchone()

    if not customer or not customer["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account not found or inactive",
        )

    return customer
