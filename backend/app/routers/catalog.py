import ipaddress
from contextlib import contextmanager
from decimal import Decimal
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from psycopg.types.json import Jsonb

from app.core.deps import require_roles
from app.db.session import get_db
from app.schemas.catalog import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    ProductCreate,
    ProductImageCreate,
    ProductImageOut,
    ProductListOut,
    ProductOut,
    ProductStatus,
    ProductUpdate,
    ProductVariantCreate,
    ProductVariantOut,
    ProductVariantUpdate,
)

router = APIRouter(tags=["catalog"])
CATALOG_ADMIN = Depends(require_roles("founder", "co_founder", "catalog_admin"))


def _safe_ip(request: Request) -> str | None:
    if not request.client or not request.client.host:
        return None
    try:
        return str(ipaddress.ip_address(request.client.host))
    except ValueError:
        return None


def _log_audit(
    conn: psycopg.Connection,
    actor_id: UUID,
    action: str,
    entity_type: str,
    entity_id: UUID,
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


@contextmanager
def _translate_constraints():
    try:
        yield
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A record with the same unique value already exists",
        ) from exc
    except psycopg.errors.ForeignKeyViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The referenced record does not exist",
        ) from exc


def _images_by_product(conn: psycopg.Connection, product_ids: list[UUID]) -> dict:
    if not product_ids:
        return {}
    rows = conn.execute(
        """
        SELECT id, product_id, url, alt_text, is_primary, sort_order
        FROM product_images
        WHERE product_id = ANY(%s)
        ORDER BY sort_order, id
        """,
        (product_ids,),
    ).fetchall()
    grouped: dict[UUID, list[dict]] = {product_id: [] for product_id in product_ids}
    for row in rows:
        grouped[row["product_id"]].append(row)
    return grouped


def _variants_by_product(conn: psycopg.Connection, product_ids: list[UUID]) -> dict:
    if not product_ids:
        return {}
    rows = conn.execute(
        """
        SELECT id, product_id, size, color, sku, stock_qty, price_override
        FROM product_variants
        WHERE product_id = ANY(%s)
        ORDER BY id
        """,
        (product_ids,),
    ).fetchall()
    grouped: dict[UUID, list[dict]] = {product_id: [] for product_id in product_ids}
    for row in rows:
        grouped[row["product_id"]].append(row)
    return grouped


def _product_data(row: dict, images: dict, variants: dict | None = None) -> dict:
    return {
        **row,
        "images": images.get(row["id"], []),
        "variants": (variants or {}).get(row["id"], []),
    }


def _require_product(conn: psycopg.Connection, product_id: UUID) -> None:
    if not conn.execute("SELECT id FROM products WHERE id = %s", (product_id,)).fetchone():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")


@router.get("/api/v1/categories", response_model=list[CategoryOut])
def list_categories(conn: psycopg.Connection = Depends(get_db)):
    return conn.execute(
        "SELECT id, name, slug, created_at FROM categories ORDER BY name"
    ).fetchall()


@router.get("/api/v1/products", response_model=ProductListOut)
def list_products(
    search: str | None = None,
    category_id: UUID | None = None,
    category_slug: str | None = None,
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    sort: str = Query(default="newest", pattern="^(newest|price_asc|price_desc)$"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
):
    if category_id is not None and category_slug is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Specify category_id or category_slug, not both",
        )
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="min_price cannot be greater than max_price",
        )

    filters = ["p.status = %s"]
    params: list = ["active"]
    if search:
        filters.append(
            "(p.name ILIKE %s OR p.description ILIKE %s OR p.sku ILIKE %s)"
        )
        term = f"%{search.strip()}%"
        params.extend([term, term, term])
    if category_id is not None:
        filters.append("p.category_id = %s")
        params.append(category_id)
    if category_slug is not None:
        filters.append("c.slug = %s")
        params.append(category_slug)
    if min_price is not None:
        filters.append("p.price >= %s")
        params.append(min_price)
    if max_price is not None:
        filters.append("p.price <= %s")
        params.append(max_price)
    where_sql = " AND ".join(filters)
    order_sql = {
        "newest": "p.created_at DESC",
        "price_asc": "p.price ASC",
        "price_desc": "p.price DESC",
    }[sort]
    from_sql = "products p LEFT JOIN categories c ON c.id = p.category_id"
    total = conn.execute(
        f"SELECT count(*) AS total FROM {from_sql} WHERE {where_sql}",
        params,
    ).fetchone()["total"]
    rows = conn.execute(
        f"""
        SELECT p.*, c.name AS category_name
        FROM {from_sql}
        WHERE {where_sql}
        ORDER BY {order_sql}
        LIMIT %s OFFSET %s
        """,
        [*params, limit, offset],
    ).fetchall()
    images = _images_by_product(conn, [row["id"] for row in rows])
    return ProductListOut(
        items=[_product_data(row, images) for row in rows],
        total=total,
    )


@router.get("/api/v1/products/{product_id_or_slug}", response_model=ProductOut)
def get_product(product_id_or_slug: str, conn: psycopg.Connection = Depends(get_db)):
    try:
        product_id = UUID(product_id_or_slug)
    except ValueError:
        product_id = None
    row = conn.execute(
        """
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE p.status = %s AND (p.id = %s OR p.slug = %s)
        """,
        ("active", product_id, product_id_or_slug),
    ).fetchone()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    images = _images_by_product(conn, [row["id"]])
    variants = _variants_by_product(conn, [row["id"]])
    return _product_data(row, images, variants)


@router.post(
    "/api/v1/admin/categories",
    response_model=CategoryOut,
    status_code=status.HTTP_201_CREATED,
)
def create_category(
    body: CategoryCreate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        row = conn.execute(
            """
            INSERT INTO categories (name, slug)
            VALUES (%s, %s)
            RETURNING id, name, slug, created_at
            """,
            (body.name, body.slug),
        ).fetchone()
        _log_audit(
            conn, admin["id"], "catalog.category.create", "category",
            row["id"], request, body.model_dump(mode="json"),
        )
        conn.commit()
    return row


@router.patch("/api/v1/admin/categories/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: UUID,
    body: CategoryUpdate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    values = body.model_dump(exclude_unset=True)
    if not values or any(value is None for value in values.values()):
        raise HTTPException(status_code=400, detail="At least one non-null field is required")
    with _translate_constraints():
        assignments = ", ".join(f"{column} = %s" for column in values)
        row = conn.execute(
            f"""
            UPDATE categories SET {assignments}
            WHERE id = %s
            RETURNING id, name, slug, created_at
            """,
            [*values.values(), category_id],
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Category not found")
        _log_audit(
            conn, admin["id"], "catalog.category.update", "category",
            category_id, request, body.model_dump(mode="json", exclude_unset=True),
        )
        conn.commit()
    return row


@router.delete(
    "/api/v1/admin/categories/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_category(
    category_id: UUID,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        row = conn.execute(
            "DELETE FROM categories WHERE id = %s RETURNING id, name, slug",
            (category_id,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Category not found")
        _log_audit(
            conn, admin["id"], "catalog.category.delete", "category",
            category_id, request, {"name": row["name"], "slug": row["slug"]},
        )
        conn.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/api/v1/admin/products", response_model=ProductListOut)
def list_admin_products(
    conn: psycopg.Connection = Depends(get_db),
    admin: dict = CATALOG_ADMIN,
):
    rows = conn.execute(
        """
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        ORDER BY p.created_at DESC
        """
    ).fetchall()
    ids = [row["id"] for row in rows]
    images = _images_by_product(conn, ids)
    variants = _variants_by_product(conn, ids)
    return ProductListOut(
        items=[_product_data(row, images, variants) for row in rows],
        total=len(rows),
    )


@router.post(
    "/api/v1/admin/products",
    response_model=ProductOut,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    body: ProductCreate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        row = conn.execute(
            """
            INSERT INTO products (
                category_id, name, slug, description, price, sku, stock_qty,
                min_stock_threshold, status, specs
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING *
            """,
            (
                body.category_id,
                body.name,
                body.slug,
                body.description,
                body.price,
                body.sku,
                body.stock_qty,
                body.min_stock_threshold,
                body.status.value,
                Jsonb(body.specs),
            ),
        ).fetchone()
        _log_audit(
            conn, admin["id"], "catalog.product.create", "product",
            row["id"], request, body.model_dump(mode="json"),
        )
        category = conn.execute(
            "SELECT name FROM categories WHERE id = %s",
            (row["category_id"],),
        ).fetchone() if row["category_id"] else None
        conn.commit()
    return _product_data({**row, "category_name": category["name"] if category else None}, {})


@router.patch("/api/v1/admin/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: UUID,
    body: ProductUpdate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    values = body.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(status_code=400, detail="At least one field is required")
    if "status" in values and values["status"] is not None:
        values["status"] = values["status"].value
    if "specs" in values and values["specs"] is not None:
        values["specs"] = Jsonb(values["specs"])
    with _translate_constraints():
        assignments = ", ".join(f"{column} = %s" for column in values)
        row = conn.execute(
            f"""
            UPDATE products SET {assignments}, updated_at = now()
            WHERE id = %s
            RETURNING *
            """,
            [*values.values(), product_id],
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product not found")
        category = conn.execute(
            "SELECT name FROM categories WHERE id = %s",
            (row["category_id"],),
        ).fetchone() if row["category_id"] else None
        _log_audit(
            conn, admin["id"], "catalog.product.update", "product",
            product_id, request, body.model_dump(mode="json", exclude_unset=True),
        )
        conn.commit()
    product = {**row, "category_name": category["name"] if category else None}
    images = _images_by_product(conn, [product_id])
    variants = _variants_by_product(conn, [product_id])
    return _product_data(product, images, variants)


@router.delete("/api/v1/admin/products/{product_id}", response_model=ProductOut)
def archive_product(
    product_id: UUID,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        row = conn.execute(
            """
            UPDATE products SET status = %s, updated_at = now()
            WHERE id = %s
            RETURNING *
            """,
            ("archived", product_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product not found")
        category = conn.execute(
            "SELECT name FROM categories WHERE id = %s",
            (row["category_id"],),
        ).fetchone() if row["category_id"] else None
        _log_audit(
            conn, admin["id"], "catalog.product.archive", "product",
            product_id, request,
        )
        conn.commit()
    product = {**row, "category_name": category["name"] if category else None}
    images = _images_by_product(conn, [product_id])
    variants = _variants_by_product(conn, [product_id])
    return _product_data(product, images, variants)


@router.post(
    "/api/v1/admin/products/{product_id}/images",
    response_model=ProductImageOut,
    status_code=status.HTTP_201_CREATED,
)
def create_product_image(
    product_id: UUID,
    body: ProductImageCreate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        _require_product(conn, product_id)
        row = conn.execute(
            """
            INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id, product_id, url, alt_text, is_primary, sort_order
            """,
            (product_id, body.url, body.alt_text, body.is_primary, body.sort_order),
        ).fetchone()
        _log_audit(
            conn, admin["id"], "catalog.product_image.create", "product_image",
            row["id"], request, body.model_dump(mode="json"),
        )
        conn.commit()
    return row


@router.delete(
    "/api/v1/admin/products/{product_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_product_image(
    product_id: UUID,
    image_id: UUID,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        row = conn.execute(
            """
            DELETE FROM product_images
            WHERE product_id = %s AND id = %s
            RETURNING id
            """,
            (product_id, image_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product image not found")
        _log_audit(
            conn, admin["id"], "catalog.product_image.delete", "product_image",
            row["id"], request, {"product_id": str(product_id)},
        )
        conn.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/api/v1/admin/products/{product_id}/variants",
    response_model=ProductVariantOut,
    status_code=status.HTTP_201_CREATED,
)
def create_product_variant(
    product_id: UUID,
    body: ProductVariantCreate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        _require_product(conn, product_id)
        row = conn.execute(
            """
            INSERT INTO product_variants (
                product_id, size, color, sku, stock_qty, price_override
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id, product_id, size, color, sku, stock_qty, price_override
            """,
            (
                product_id,
                body.size,
                body.color,
                body.sku,
                body.stock_qty,
                body.price_override,
            ),
        ).fetchone()
        _log_audit(
            conn, admin["id"], "catalog.product_variant.create", "product_variant",
            row["id"], request, body.model_dump(mode="json"),
        )
        conn.commit()
    return row


@router.patch(
    "/api/v1/admin/products/{product_id}/variants/{variant_id}",
    response_model=ProductVariantOut,
)
def update_product_variant(
    product_id: UUID,
    variant_id: UUID,
    body: ProductVariantUpdate,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    values = body.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(status_code=400, detail="At least one field is required")
    with _translate_constraints():
        assignments = ", ".join(f"{column} = %s" for column in values)
        row = conn.execute(
            f"""
            UPDATE product_variants SET {assignments}
            WHERE product_id = %s AND id = %s
            RETURNING id, product_id, size, color, sku, stock_qty, price_override
            """,
            [*values.values(), product_id, variant_id],
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product variant not found")
        _log_audit(
            conn, admin["id"], "catalog.product_variant.update", "product_variant",
            variant_id, request, {
                "product_id": str(product_id),
                **body.model_dump(mode="json", exclude_unset=True),
            },
        )
        conn.commit()
    return row


@router.delete(
    "/api/v1/admin/products/{product_id}/variants/{variant_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_product_variant(
    product_id: UUID,
    variant_id: UUID,
    request: Request,
    admin: dict = CATALOG_ADMIN,
    conn: psycopg.Connection = Depends(get_db),
):
    with _translate_constraints():
        row = conn.execute(
            """
            DELETE FROM product_variants
            WHERE product_id = %s AND id = %s
            RETURNING id
            """,
            (product_id, variant_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Product variant not found")
        _log_audit(
            conn, admin["id"], "catalog.product_variant.delete", "product_variant",
            row["id"], request, {"product_id": str(product_id)},
        )
        conn.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
