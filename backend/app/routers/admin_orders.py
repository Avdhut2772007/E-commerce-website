from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status

from app.core.audit import log_admin_audit
from app.core.deps import require_roles
from app.core.order_utils import (
    ORDER_FIELDS,
    attach_order_items,
    fetch_order,
    restore_order_inventory,
)
from app.db.session import get_db
from app.schemas.orders import (
    OrderListOut,
    OrderOut,
    OrderStatus,
    OrderStatusUpdate,
)

router = APIRouter(prefix="/api/v1/admin/orders", tags=["admin-orders"])
ORDER_READ = Depends(
    require_roles("founder", "co_founder", "operations_manager", "support_agent")
)
ORDER_WRITE = Depends(
    require_roles("founder", "co_founder", "operations_manager")
)
ALLOWED_TRANSITIONS = {
    OrderStatus.processing: {OrderStatus.shipped, OrderStatus.cancelled},
    OrderStatus.shipped: {OrderStatus.delivered},
    OrderStatus.delivered: set(),
    OrderStatus.cancelled: set(),
}


@router.get("", response_model=OrderListOut, dependencies=[ORDER_READ])
def list_admin_orders(
    order_status: OrderStatus | None = Query(default=None, alias="status"),
    customer_id: UUID | None = None,
    order_number: str | None = Query(default=None, min_length=1, max_length=32),
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
):
    clauses: list[str] = []
    params: list = []
    if order_status is not None:
        clauses.append("status = %s::order_status")
        params.append(order_status.value)
    if customer_id is not None:
        clauses.append("customer_id = %s")
        params.append(customer_id)
    if order_number is not None:
        clauses.append("order_number = %s")
        params.append(order_number.strip())
    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    total = conn.execute(
        f"SELECT count(*) AS total FROM orders {where}",
        params,
    ).fetchone()["total"]
    rows = conn.execute(
        f"""
        SELECT {ORDER_FIELDS}
        FROM orders
        {where}
        ORDER BY created_at DESC, id DESC
        LIMIT %s OFFSET %s
        """,
        [*params, limit, offset],
    ).fetchall()
    return OrderListOut(
        items=attach_order_items(conn, rows),
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/{order_id}",
    response_model=OrderOut,
    dependencies=[ORDER_READ],
)
def get_admin_order(
    order_id: UUID,
    conn: psycopg.Connection = Depends(get_db),
):
    order = fetch_order(conn, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.patch("/{order_id}/status", response_model=OrderOut)
def update_admin_order_status(
    order_id: UUID,
    body: OrderStatusUpdate,
    request: Request,
    admin: dict = ORDER_WRITE,
    conn: psycopg.Connection = Depends(get_db),
):
    order = fetch_order(conn, order_id, for_update=True)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    current_status = OrderStatus(order["status"])
    if body.status not in ALLOWED_TRANSITIONS[current_status]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order cannot transition from {current_status.value} to {body.status.value}",
        )
    if body.status is OrderStatus.cancelled:
        restore_order_inventory(conn, order_id)
    conn.execute(
        """
        UPDATE orders
        SET status = %s::order_status, updated_at = now()
        WHERE id = %s
        """,
        (body.status.value, order_id),
    )
    log_admin_audit(
        conn,
        admin["id"],
        "admin.order.status_update",
        "order",
        order_id,
        request,
        {
            "order_number": order["order_number"],
            "old_status": current_status.value,
            "new_status": body.status.value,
        },
    )
    updated = fetch_order(conn, order_id)
    conn.commit()
    return updated
