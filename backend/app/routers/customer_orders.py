from decimal import Decimal
from uuid import UUID, uuid4

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, status
from psycopg.types.json import Jsonb

from app.core.customer_deps import get_current_customer
from app.core.order_utils import (
    attach_order_items,
    calculate_discount,
    fetch_order,
    load_cart,
    promo_failure_reason,
    restore_order_inventory,
)
from app.db.session import get_db
from app.schemas.orders import CheckoutRequest, OrderListOut, OrderOut

router = APIRouter(prefix="/api/v1/customer/orders", tags=["customer-orders"])
SHIPPING_FEE = Decimal("0.00")


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def checkout(
    body: CheckoutRequest,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    address = conn.execute(
        """
        SELECT id, label, recipient_name, phone, line1, line2, city, state,
               postal_code, country
        FROM customer_addresses
        WHERE id = %s AND customer_id = %s
        FOR SHARE
        """,
        (body.shipping_address_id, customer["id"]),
    ).fetchone()
    if not address:
        raise HTTPException(status_code=404, detail="Shipping address not found")

    cart, subtotal = load_cart(conn, body.items, lock=True)
    promo_id = None
    discount_amount = Decimal("0.00")
    if body.promo_code is not None:
        promo = conn.execute(
            """
            SELECT id, code, discount_type, discount_value, min_order_amount,
                   expires_at, usage_limit, used_count, is_active
            FROM promo_codes
            WHERE code = %s
            FOR UPDATE
            """,
            (body.promo_code,),
        ).fetchone()
        failure = promo_failure_reason(promo, subtotal)
        if failure:
            raise HTTPException(status_code=409, detail=failure)
        promo_id = promo["id"]
        discount_amount = calculate_discount(promo, subtotal)
        conn.execute(
            "UPDATE promo_codes SET used_count = used_count + 1 WHERE id = %s",
            (promo_id,),
        )

    for item in cart:
        table = "product_variants" if item["inventory_type"] == "variant" else "products"
        row = conn.execute(
            f"""
            UPDATE {table}
            SET stock_qty = stock_qty - %s
            WHERE id = %s AND stock_qty >= %s
            RETURNING id
            """,
            (item["quantity"], item["inventory_id"], item["quantity"]),
        ).fetchone()
        if not row:
            raise HTTPException(
                status_code=409,
                detail="Insufficient stock for an item in the order",
            )

    total = (subtotal - discount_amount + SHIPPING_FEE).quantize(Decimal("0.01"))
    shipping_snapshot = {
        field: str(value) if isinstance(value, UUID) else value
        for field, value in address.items()
    }
    order = conn.execute(
        """
        INSERT INTO orders (
            order_number, customer_id, shipping_address, promo_code_id,
            subtotal, discount_amount, shipping_fee, total_amount
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING id
        """,
        (
            f"ORD-{uuid4().hex[:24].upper()}",
            customer["id"],
            Jsonb(shipping_snapshot),
            promo_id,
            subtotal,
            discount_amount,
            SHIPPING_FEE,
            total,
        ),
    ).fetchone()
    for item in cart:
        variant = item["variant"]
        conn.execute(
            """
            INSERT INTO order_items (
                order_id, product_id, variant_id, variant_id_snapshot,
                product_name_snapshot, sku_snapshot, unit_price, quantity
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                order["id"],
                item["product"]["id"],
                variant["id"] if variant else None,
                variant["id"] if variant else None,
                item["product"]["name"],
                item["sku"],
                item["unit_price"],
                item["quantity"],
            ),
        )
    result = fetch_order(conn, order["id"])
    conn.commit()
    return result


@router.get("", response_model=OrderListOut)
def list_customer_orders(
    customer: dict = Depends(get_current_customer),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
):
    total = conn.execute(
        "SELECT count(*) AS total FROM orders WHERE customer_id = %s",
        (customer["id"],),
    ).fetchone()["total"]
    rows = conn.execute(
        """
        SELECT id, order_number, customer_id, shipping_address, delivery_method,
               promo_code_id, subtotal, discount_amount, shipping_fee,
               total_amount, status, payment_status, created_at, updated_at
        FROM orders
        WHERE customer_id = %s
        ORDER BY created_at DESC, id DESC
        LIMIT %s OFFSET %s
        """,
        (customer["id"], limit, offset),
    ).fetchall()
    return OrderListOut(
        items=attach_order_items(conn, rows),
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{order_id}", response_model=OrderOut)
def get_customer_order(
    order_id: UUID,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    order = fetch_order(conn, order_id, customer_id=customer["id"])
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_customer_order(
    order_id: UUID,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    order = fetch_order(
        conn,
        order_id,
        customer_id=customer["id"],
        for_update=True,
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    if order["status"] != "processing":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only processing orders can be cancelled",
        )
    restore_order_inventory(conn, order_id)
    conn.execute(
        """
        UPDATE orders
        SET status = 'cancelled', updated_at = now()
        WHERE id = %s AND customer_id = %s AND status = 'processing'
        """,
        (order_id, customer["id"]),
    )
    result = fetch_order(conn, order_id, customer_id=customer["id"])
    conn.commit()
    return result
