import psycopg
from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.config import settings
from app.core.customer_deps import CUSTOMER_COOKIE_NAME, get_current_customer
from app.core.security import (
    create_access_token,
    hash_password,
    verify_dummy_password,
    verify_password,
)
from app.db.session import get_db
from app.schemas.customer import (
    CustomerAuthResponse,
    CustomerLogin,
    CustomerOut,
    CustomerRegister,
    MessageResponse,
)

router = APIRouter(prefix="/api/v1/customer-auth", tags=["customer-auth"])
INVALID_CREDENTIALS = "Invalid email or password"


@router.post(
    "/register",
    response_model=CustomerAuthResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_customer(
    body: CustomerRegister,
    conn: psycopg.Connection = Depends(get_db),
):
    try:
        row = conn.execute(
            """
            INSERT INTO customers (email, full_name, phone, password_hash)
            VALUES (%s, %s, %s, %s)
            RETURNING id, email, full_name, phone, created_at
            """,
            (body.email, body.full_name, body.phone, hash_password(body.password)),
        ).fetchone()
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with that email already exists",
        ) from exc
    conn.commit()
    return CustomerAuthResponse(
        message="Registration successful",
        customer=row,
    )


@router.post("/login", response_model=CustomerAuthResponse)
def login_customer(
    body: CustomerLogin,
    response: Response,
    conn: psycopg.Connection = Depends(get_db),
):
    customer = conn.execute(
        """
        SELECT id, email, full_name, phone, password_hash, is_active, created_at
        FROM customers
        WHERE email = %s
        """,
        (body.email,),
    ).fetchone()

    if not customer:
        verify_dummy_password(body.password)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
        )
    if not verify_password(body.password, customer["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
        )
    if not customer["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=INVALID_CREDENTIALS,
        )

    token = create_access_token(
        str(customer["id"]),
        "customer",
        subject_type="customer",
    )
    conn.commit()
    response.set_cookie(
        key=CUSTOMER_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.effective_cookie_secure,
        max_age=settings.access_token_expire_minutes * 60,
        path="/api/v1",
    )
    return CustomerAuthResponse(
        message="Login successful",
        customer={
            "id": customer["id"],
            "email": customer["email"],
            "full_name": customer["full_name"],
            "phone": customer["phone"],
            "created_at": customer["created_at"],
        },
    )


@router.post("/logout", response_model=MessageResponse)
def logout_customer(response: Response):
    response.delete_cookie(
        key=CUSTOMER_COOKIE_NAME,
        path="/api/v1",
        httponly=True,
        samesite="lax",
        secure=settings.effective_cookie_secure,
    )
    return MessageResponse(message="Logged out")


@router.get("/me", response_model=CustomerOut)
def get_customer_me(
    customer: dict = Depends(get_current_customer),
):
    return customer
