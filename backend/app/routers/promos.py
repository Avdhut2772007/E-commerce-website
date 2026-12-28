from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.core.audit import log_admin_audit
from app.core.customer_deps import get_current_customer
from app.core.deps import require_roles
from app.core.order_utils import (
    calculate_discount,
    load_cart,
    promo_failure_reason,
)
from app.db.session import get_db
from app.schemas.orders import (
    PromoCreate,
    PromoOut,
    PromoUpdate,
    PromoValidationOut,
    PromoValidationRequest,
)

router = APIRouter(tags=["promos"])
PROMO_ADMIN = Depends(
    require_roles("founder", "co_founder", "operations_manager")
)
PROMO_FIELDS = """
    id, code, discount_type, discount_value, min_order_amount, expires_at,
    usage_limit, used_count, is_active, created_at
"""


@router.post(
    "/api/v1/customer/promos/validate",
    response_model=PromoValidationOut,
)
def validate_customer_promo(
    body: PromoValidationRequest,
    _customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    _, subtotal = load_cart(conn, body.items)
    promo = conn.execute(
        f"SELECT {PROMO_FIELDS} FROM promo_codes WHERE code = %s",
        (body.code,),
    ).fetchone()
    failure = promo_failure_reason(promo, subtotal)
    if failure:
        return PromoValidationOut(
            valid=False,
            code=body.code,
            subtotal=subtotal,
            message=failure,
        )
    return PromoValidationOut(
        valid=True,
        code=body.code,
        subtotal=subtotal,
        discount_amount=calculate_discount(promo, subtotal),
        message="Promo code is valid",
    )


@router.get(
    "/api/v1/admin/promos",
    response_model=list[PromoOut],
    dependencies=[PROMO_ADMIN],
)
def list_promos(
    is_active: bool | None = None,
    search: str | None = Query(default=None, min_length=1, max_length=40),
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
):
    clauses: list[str] = []
    params: list = []
    if is_active is not None:
        clauses.append("is_active = %s")
        params.append(is_active)
    if search is not None:
        clauses.append("code ILIKE %s")
        params.append(f"%{search.strip().upper()}%")
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    return conn.execute(
        f"""
        SELECT {PROMO_FIELDS}
        FROM promo_codes
        {where}
        ORDER BY created_at DESC, id
        LIMIT %s OFFSET %s
        """,
        [*params, limit, offset],
    ).fetchall()


@router.get(
    "/api/v1/admin/promos/{promo_id}",
    response_model=PromoOut,
    dependencies=[PROMO_ADMIN],
)
def get_promo(
    promo_id: UUID,
    conn: psycopg.Connection = Depends(get_db),
):
    promo = conn.execute(
        f"SELECT {PROMO_FIELDS} FROM promo_codes WHERE id = %s",
        (promo_id,),
    ).fetchone()
    if not promo:
        raise HTTPException(status_code=404, detail="Promo code not found")
    return promo


@router.post(
    "/api/v1/admin/promos",
    response_model=PromoOut,
    status_code=status.HTTP_201_CREATED,
)
def create_promo(
    body: PromoCreate,
    request: Request,
    admin: dict = PROMO_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    try:
        promo = conn.execute(
            """
            INSERT INTO promo_codes (
                code, discount_type, discount_value, min_order_amount,
                expires_at, usage_limit, is_active
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id, code, discount_type, discount_value,
                      min_order_amount, expires_at, usage_limit, used_count,
                      is_active, created_at
            """,
            (
                body.code,
                body.discount_type,
                body.discount_value,
                body.min_order_amount,
                body.expires_at,
                body.usage_limit,
                body.is_active,
            ),
        ).fetchone()
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A promo code with that code already exists",
        ) from exc
    log_admin_audit(
        conn,
        admin["id"],
        "admin.promo.create",
        "promo_code",
        promo["id"],
        request,
        {"code": promo["code"], "discount_type": promo["discount_type"]},
    )
    conn.commit()
    return promo


@router.patch(
    "/api/v1/admin/promos/{promo_id}",
    response_model=PromoOut,
)
def update_promo(
    promo_id: UUID,
    body: PromoUpdate,
    request: Request,
    admin: dict = PROMO_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    current = conn.execute(
        f"SELECT {PROMO_FIELDS} FROM promo_codes WHERE id = %s FOR UPDATE",
        (promo_id,),
    ).fetchone()
    if not current:
        raise HTTPException(status_code=404, detail="Promo code not found")
    values = body.model_dump(exclude_unset=True)
    new_type = values.get("discount_type", current["discount_type"])
    new_value = values.get("discount_value", current["discount_value"])
    if new_type == "percent" and new_value > 100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Percentage discount cannot exceed 100",
        )
    assignments = ", ".join(f"{field} = %s" for field in values)
    try:
        promo = conn.execute(
            f"""
            UPDATE promo_codes
            SET {assignments}
            WHERE id = %s
            RETURNING id, code, discount_type, discount_value,
                      min_order_amount, expires_at, usage_limit, used_count,
                      is_active, created_at
            """,
            [*values.values(), promo_id],
        ).fetchone()
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A promo code with that code already exists",
        ) from exc
    log_admin_audit(
        conn,
        admin["id"],
        "admin.promo.update",
        "promo_code",
        promo_id,
        request,
        body.model_dump(mode="json", exclude_unset=True),
    )
    conn.commit()
    return promo


@router.post(
    "/api/v1/admin/promos/{promo_id}/deactivate",
    response_model=PromoOut,
)
def deactivate_promo(
    promo_id: UUID,
    request: Request,
    admin: dict = PROMO_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    current = conn.execute(
        f"SELECT {PROMO_FIELDS} FROM promo_codes WHERE id = %s FOR UPDATE",
        (promo_id,),
    ).fetchone()
    if not current:
        raise HTTPException(status_code=404, detail="Promo code not found")
    if not current["is_active"]:
        raise HTTPException(status_code=409, detail="Promo code is already inactive")
    promo = conn.execute(
        f"""
        UPDATE promo_codes
        SET is_active = FALSE
        WHERE id = %s
        RETURNING id, code, discount_type, discount_value,
                  min_order_amount, expires_at, usage_limit, used_count,
                  is_active, created_at
        """,
        (promo_id,),
    ).fetchone()
    log_admin_audit(
        conn,
        admin["id"],
        "admin.promo.deactivate",
        "promo_code",
        promo_id,
        request,
        {"code": promo["code"]},
    )
    conn.commit()
    return promo
