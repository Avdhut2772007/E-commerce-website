from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.customer_deps import get_current_customer
from app.db.session import get_db
from app.schemas.customer import AddressCreate, AddressOut, AddressUpdate

router = APIRouter(prefix="/api/v1/customer/addresses", tags=["customer-addresses"])
ADDRESS_FIELDS = """
    id, label, recipient_name, phone, line1, line2, city, state,
    postal_code, country, is_default, created_at
"""


def _lock_customer(conn: psycopg.Connection, customer_id: UUID) -> None:
    conn.execute(
        "SELECT id FROM customers WHERE id = %s FOR UPDATE",
        (customer_id,),
    )


def _address_or_404(
    conn: psycopg.Connection,
    address_id: UUID,
    customer_id: UUID,
    *,
    for_update: bool = False,
) -> dict:
    lock_clause = "FOR UPDATE" if for_update else ""
    address = conn.execute(
        f"""
        SELECT {ADDRESS_FIELDS}
        FROM customer_addresses
        WHERE id = %s AND customer_id = %s
        {lock_clause}
        """,
        (address_id, customer_id),
    ).fetchone()
    if not address:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Address not found",
        )
    return address


@router.get("", response_model=list[AddressOut])
def list_addresses(
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    return conn.execute(
        f"""
        SELECT {ADDRESS_FIELDS}
        FROM customer_addresses
        WHERE customer_id = %s
        ORDER BY is_default DESC, created_at DESC, id
        """,
        (customer["id"],),
    ).fetchall()


@router.post(
    "",
    response_model=AddressOut,
    status_code=status.HTTP_201_CREATED,
)
def create_address(
    body: AddressCreate,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    customer_id = customer["id"]
    _lock_customer(conn, customer_id)
    if body.is_default:
        conn.execute(
            """
            UPDATE customer_addresses
            SET is_default = FALSE
            WHERE customer_id = %s AND is_default
            """,
            (customer_id,),
        )
    row = conn.execute(
        """
        INSERT INTO customer_addresses (
            customer_id, label, recipient_name, phone, line1, line2,
            city, state, postal_code, country, is_default
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING id, label, recipient_name, phone, line1, line2, city,
                  state, postal_code, country, is_default, created_at
        """,
        (
            customer_id,
            body.label,
            body.recipient_name,
            body.phone,
            body.line1,
            body.line2,
            body.city,
            body.state,
            body.postal_code,
            body.country,
            body.is_default,
        ),
    ).fetchone()
    conn.commit()
    return row


@router.get("/{address_id}", response_model=AddressOut)
def get_address(
    address_id: UUID,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    return _address_or_404(conn, address_id, customer["id"])


@router.patch("/{address_id}", response_model=AddressOut)
def update_address(
    address_id: UUID,
    body: AddressUpdate,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    customer_id = customer["id"]
    _lock_customer(conn, customer_id)
    _address_or_404(conn, address_id, customer_id, for_update=True)
    values = body.model_dump(exclude_unset=True)
    if values.get("is_default") is True:
        conn.execute(
            """
            UPDATE customer_addresses
            SET is_default = FALSE
            WHERE customer_id = %s AND is_default
            """,
            (customer_id,),
        )
    assignments = ", ".join(f"{field} = %s" for field in values)
    row = conn.execute(
        f"""
        UPDATE customer_addresses
        SET {assignments}
        WHERE id = %s AND customer_id = %s
        RETURNING id, label, recipient_name, phone, line1, line2, city,
                  state, postal_code, country, is_default, created_at
        """,
        [*values.values(), address_id, customer_id],
    ).fetchone()
    conn.commit()
    return row


@router.delete("/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(
    address_id: UUID,
    customer: dict = Depends(get_current_customer),
    conn: psycopg.Connection = Depends(get_db),
):
    customer_id = customer["id"]
    _lock_customer(conn, customer_id)
    _address_or_404(conn, address_id, customer_id, for_update=True)
    conn.execute(
        """
        DELETE FROM customer_addresses
        WHERE id = %s AND customer_id = %s
        """,
        (address_id, customer_id),
    )
    conn.commit()
