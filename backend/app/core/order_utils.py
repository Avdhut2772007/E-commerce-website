from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID

import psycopg
from fastapi import HTTPException, status

from app.schemas.orders import OrderLine

CENT = Decimal("0.01")
ORDER_FIELDS = """
    id, order_number, customer_id, shipping_address, delivery_method,
    promo_code_id, subtotal, discount_amount, shipping_fee, total_amount,
    status, payment_status, created_at, updated_at
"""
ORDER_ITEM_FIELDS = """
    id, order_id, product_id, variant_id, product_name_snapshot,
    sku_snapshot, unit_price, quantity
"""


def load_cart(
    conn: psycopg.Connection,
    items: list[OrderLine],
    *,
    lock: bool = False,
) -> tuple[list[dict], Decimal]:
    product_ids = sorted({item.product_id for item in items})
    product_lock = "FOR UPDATE" if lock else ""
    products = conn.execute(
        f"""
        SELECT id, name, sku, price, stock_qty, status
        FROM products
        WHERE id = ANY(%s)
        ORDER BY id
        {product_lock}
        """,
        (product_ids,),
    ).fetchall()
    products_by_id = {product["id"]: product for product in products}
    if len(products_by_id) != len(product_ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found",
        )

    variant_ids = sorted(
        {item.variant_id for item in items if item.variant_id is not None}
    )
    variants_by_id: dict[UUID, dict] = {}
    if variant_ids:
        variant_lock = "FOR UPDATE" if lock else ""
        variants = conn.execute(
            f"""
            SELECT id, product_id, sku, stock_qty, price_override
            FROM product_variants
            WHERE id = ANY(%s)
            ORDER BY id
            {variant_lock}
            """,
            (variant_ids,),
        ).fetchall()
        variants_by_id = {variant["id"]: variant for variant in variants}
        if len(variants_by_id) != len(variant_ids):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product variant not found",
            )

    prepared: list[dict] = []
    subtotal = Decimal("0.00")
    for item in items:
        product = products_by_id[item.product_id]
        if product["status"] != "active":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A product is no longer available",
            )
        variant = None
        if item.variant_id is not None:
            variant = variants_by_id[item.variant_id]
            if variant["product_id"] != item.product_id:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Product variant not found",
                )
            available = variant["stock_qty"]
            unit_price = (
                variant["price_override"]
                if variant["price_override"] is not None
                else product["price"]
            )
            sku = variant["sku"]
        else:
            available = product["stock_qty"]
            unit_price = product["price"]
            sku = product["sku"]
        if available < item.quantity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Insufficient stock for an item in the order",
            )
        prepared_item = {
            "product": product,
            "variant": variant,
            "inventory_id": variant["id"] if variant else product["id"],
            "inventory_type": "variant" if variant else "product",
            "sku": sku,
            "unit_price": unit_price,
            "quantity": item.quantity,
        }
        prepared.append(prepared_item)
        subtotal += unit_price * item.quantity
    return prepared, subtotal.quantize(CENT)


def promo_failure_reason(promo: dict | None, subtotal: Decimal) -> str | None:
    if not promo:
        return "Promo code not found"
    if not promo["is_active"]:
        return "Promo code is inactive"
    if (
        promo["discount_type"] == "percent"
        and promo["discount_value"] > Decimal("100")
    ):
        return "Promo code has an invalid discount configuration"
    now = datetime.now(timezone.utc)
    expires_at = promo["expires_at"]
    if expires_at is not None and expires_at <= now:
        return "Promo code has expired"
    if subtotal < promo["min_order_amount"]:
        return "Order subtotal does not meet the promo minimum"
    if (
        promo["usage_limit"] is not None
        and promo["used_count"] >= promo["usage_limit"]
    ):
        return "Promo code has reached its usage limit"
    return None


def calculate_discount(promo: dict, subtotal: Decimal) -> Decimal:
    if promo["discount_type"] == "percent":
        discount = (
            subtotal * promo["discount_value"] / Decimal("100")
        ).quantize(CENT, rounding=ROUND_HALF_UP)
    else:
        discount = min(promo["discount_value"], subtotal)
    return min(discount, subtotal).quantize(CENT)


def fetch_order(
    conn: psycopg.Connection,
    order_id: UUID,
    *,
    customer_id: UUID | None = None,
    for_update: bool = False,
) -> dict | None:
    clauses = ["id = %s"]
    params: list = [order_id]
    if customer_id is not None:
        clauses.append("customer_id = %s")
        params.append(customer_id)
    lock = "FOR UPDATE" if for_update else ""
    order = conn.execute(
        f"""
        SELECT {ORDER_FIELDS}
        FROM orders
        WHERE {" AND ".join(clauses)}
        {lock}
        """,
        params,
    ).fetchone()
    if not order:
        return None
    items = conn.execute(
        f"""
        SELECT {ORDER_ITEM_FIELDS}
        FROM order_items
        WHERE order_id = %s
        ORDER BY id
        """,
        (order_id,),
    ).fetchall()
    return {**order, "items": items}


def attach_order_items(
    conn: psycopg.Connection,
    orders: list[dict],
) -> list[dict]:
    if not orders:
        return []
    order_ids = [order["id"] for order in orders]
    items = conn.execute(
        f"""
        SELECT {ORDER_ITEM_FIELDS}
        FROM order_items
        WHERE order_id = ANY(%s)
        ORDER BY order_id, id
        """,
        (order_ids,),
    ).fetchall()
    grouped: dict[UUID, list[dict]] = {order_id: [] for order_id in order_ids}
    for item in items:
        grouped[item["order_id"]].append(item)
    return [{**order, "items": grouped[order["id"]]} for order in orders]


def restore_order_inventory(conn: psycopg.Connection, order_id: UUID) -> None:
    items = conn.execute(
        """
        SELECT product_id, variant_id, variant_id_snapshot, quantity
        FROM order_items
        WHERE order_id = %s
        ORDER BY product_id, variant_id_snapshot, id
        """,
        (order_id,),
    ).fetchall()
    product_quantities: dict[UUID, int] = {}
    variant_quantities: dict[UUID, int] = {}
    for item in items:
        variant_id = item["variant_id_snapshot"] or item["variant_id"]
        if variant_id is not None:
            variant_quantities[variant_id] = (
                variant_quantities.get(variant_id, 0) + item["quantity"]
            )
        elif item["product_id"] is not None:
            product_quantities[item["product_id"]] = (
                product_quantities.get(item["product_id"], 0) + item["quantity"]
            )

    product_ids = sorted(product_quantities)
    if product_ids:
        conn.execute(
            """
            SELECT id
            FROM products
            WHERE id = ANY(%s)
            ORDER BY id
            FOR UPDATE
            """,
            (product_ids,),
        ).fetchall()
        for product_id in product_ids:
            conn.execute(
                "UPDATE products SET stock_qty = stock_qty + %s WHERE id = %s",
                (product_quantities[product_id], product_id),
            )

    variant_ids = sorted(variant_quantities)
    if variant_ids:
        existing = conn.execute(
            """
            SELECT id
            FROM product_variants
            WHERE id = ANY(%s)
            ORDER BY id
            FOR UPDATE
            """,
            (variant_ids,),
        ).fetchall()
        existing_ids = {row["id"] for row in existing}
        for variant_id in sorted(existing_ids):
            conn.execute(
                """
                UPDATE product_variants
                SET stock_qty = stock_qty + %s
                WHERE id = %s
                """,
                (variant_quantities[variant_id], variant_id),
            )
