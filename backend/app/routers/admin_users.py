import ipaddress
from contextlib import contextmanager
from datetime import datetime
from uuid import UUID

import psycopg
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from psycopg.types.json import Jsonb

from app.core.deps import require_roles
from app.core.security import hash_password
from app.db.session import get_db
from app.schemas.admin_users import (
    AdminRole,
    AuditLogFilters,
    AuditLogListOut,
    StaffCreate,
    StaffDetailOut,
    StaffListFilters,
    StaffListOut,
    StaffOut,
    StaffRoleUpdate,
    StaffUpdate,
)

router = APIRouter(prefix="/api/v1/admin", tags=["admin-users"])
STAFF_READ = Depends(
    require_roles("founder", "co_founder", "operations_manager")
)
STAFF_WRITE = Depends(require_roles("founder", "co_founder"))
AUDIT_READ = Depends(require_roles("founder", "co_founder"))
STAFF_FIELDS = """
    id, email, full_name, role, is_active, created_at, updated_at
"""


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
    entity_id: UUID,
    request: Request,
    details: dict,
) -> None:
    conn.execute(
        """
        INSERT INTO admin_audit_logs (
            actor_id, action, entity_type, entity_id, details, ip_address
        )
        VALUES (%s, %s, 'admin_user', %s, %s, %s::inet)
        """,
        (actor_id, action, entity_id, Jsonb(details), _safe_ip(request)),
    )


@contextmanager
def _translate_unique_violation():
    try:
        yield
    except psycopg.errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An admin account with that email already exists",
        ) from exc


def _lock_active_founders(conn: psycopg.Connection) -> list[dict]:
    return conn.execute(
        """
        SELECT id
        FROM admin_users
        WHERE role = 'founder' AND is_active
        ORDER BY id
        FOR UPDATE
        """
    ).fetchall()


def _staff_or_404(
    conn: psycopg.Connection, staff_id: UUID, *, for_update: bool = False
) -> dict:
    lock_clause = "FOR UPDATE" if for_update else ""
    row = conn.execute(
        f"""
        SELECT {STAFF_FIELDS}
        FROM admin_users
        WHERE id = %s
        {lock_clause}
        """,
        (staff_id,),
    ).fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Staff account not found",
        )
    return row


@router.get(
    "/staff",
    response_model=StaffListOut,
    dependencies=[STAFF_READ],
)
def list_staff(
    role: AdminRole | None = None,
    is_active: bool | None = None,
    search: str | None = Query(default=None, min_length=1, max_length=255),
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
):
    filters = StaffListFilters(
        role=role,
        is_active=is_active,
        search=search,
        limit=limit,
        offset=offset,
    )
    clauses: list[str] = []
    params: list = []
    if filters.role is not None:
        clauses.append("role = %s::admin_role")
        params.append(filters.role.value)
    if filters.is_active is not None:
        clauses.append("is_active = %s")
        params.append(filters.is_active)
    if filters.search is not None:
        clauses.append("(email ILIKE %s OR full_name ILIKE %s)")
        search_term = f"%{filters.search}%"
        params.extend((search_term, search_term))
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    total = conn.execute(
        f"SELECT count(*) AS total FROM admin_users {where_sql}",
        params,
    ).fetchone()["total"]
    rows = conn.execute(
        f"""
        SELECT {STAFF_FIELDS}
        FROM admin_users
        {where_sql}
        ORDER BY created_at DESC, id
        LIMIT %s OFFSET %s
        """,
        [*params, filters.limit, filters.offset],
    ).fetchall()
    return StaffListOut(
        items=rows,
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )


@router.get(
    "/staff/{staff_id}",
    response_model=StaffDetailOut,
    dependencies=[STAFF_READ],
)
def get_staff(
    staff_id: UUID,
    conn: psycopg.Connection = Depends(get_db),
):
    return _staff_or_404(conn, staff_id)


@router.post(
    "/staff",
    response_model=StaffOut,
    status_code=status.HTTP_201_CREATED,
)
def create_staff(
    body: StaffCreate,
    request: Request,
    admin: dict = STAFF_WRITE,
    conn: psycopg.Connection = Depends(get_db),
):
    password_hash = hash_password(body.password)
    _lock_active_founders(conn)
    with _translate_unique_violation():
        row = conn.execute(
            """
            INSERT INTO admin_users (email, full_name, password_hash, role)
            VALUES (%s, %s, %s, %s::admin_role)
            RETURNING id, email, full_name, role, is_active, created_at, updated_at
            """,
            (
                body.email,
                body.full_name,
                password_hash,
                body.role.value,
            ),
        ).fetchone()
        _log_audit(
            conn,
            admin["id"],
            "admin.staff.create",
            row["id"],
            request,
            {
                "email": row["email"],
                "full_name": row["full_name"],
                "role": row["role"],
            },
        )
        conn.commit()
    return row


@router.patch("/staff/{staff_id}/role", response_model=StaffOut)
def update_staff_role(
    staff_id: UUID,
    body: StaffRoleUpdate,
    request: Request,
    admin: dict = STAFF_WRITE,
    conn: psycopg.Connection = Depends(get_db),
):
    founders = _lock_active_founders(conn)
    staff = _staff_or_404(conn, staff_id, for_update=True)
    if staff_id == admin["id"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot change your own role",
        )
    if (
        staff["role"] == AdminRole.founder.value
        and staff["is_active"]
        and body.role is not AdminRole.founder
        and len(founders) <= 1
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot remove the last active founder",
        )
    row = conn.execute(
        """
        UPDATE admin_users
        SET role = %s::admin_role, updated_at = now()
        WHERE id = %s
        RETURNING id, email, full_name, role, is_active, created_at, updated_at
        """,
        (body.role.value, staff_id),
    ).fetchone()
    _log_audit(
        conn,
        admin["id"],
        "admin.staff.role_update",
        staff_id,
        request,
        {"old_role": staff["role"], "new_role": row["role"]},
    )
    conn.commit()
    return row


@router.patch("/staff/{staff_id}", response_model=StaffOut)
def update_staff(
    staff_id: UUID,
    body: StaffUpdate,
    request: Request,
    admin: dict = STAFF_WRITE,
    conn: psycopg.Connection = Depends(get_db),
):
    values = body.model_dump(exclude_unset=True)
    founders = _lock_active_founders(conn)
    staff = _staff_or_404(conn, staff_id, for_update=True)
    if staff_id == admin["id"] and values.get("is_active") is False:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot deactivate your own account",
        )
    if (
        staff["role"] == AdminRole.founder.value
        and staff["is_active"]
        and values.get("is_active") is False
        and len(founders) <= 1
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot deactivate the last active founder",
        )
    assignments = ", ".join(f"{field} = %s" for field in values)
    row = conn.execute(
        f"""
        UPDATE admin_users
        SET {assignments}, updated_at = now()
        WHERE id = %s
        RETURNING id, email, full_name, role, is_active, created_at, updated_at
        """,
        [*values.values(), staff_id],
    ).fetchone()
    _log_audit(
        conn,
        admin["id"],
        "admin.staff.update",
        staff_id,
        request,
        {"changes": body.model_dump(mode="json", exclude_unset=True)},
    )
    conn.commit()
    return row


@router.post("/staff/{staff_id}/deactivate", response_model=StaffOut)
def deactivate_staff(
    staff_id: UUID,
    request: Request,
    admin: dict = STAFF_WRITE,
    conn: psycopg.Connection = Depends(get_db),
):
    founders = _lock_active_founders(conn)
    staff = _staff_or_404(conn, staff_id, for_update=True)
    if staff_id == admin["id"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You cannot deactivate your own account",
        )
    if not staff["is_active"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Staff account is already deactivated",
        )
    if staff["role"] == AdminRole.founder.value and len(founders) <= 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot deactivate the last active founder",
        )
    row = conn.execute(
        """
        UPDATE admin_users
        SET is_active = FALSE, updated_at = now()
        WHERE id = %s
        RETURNING id, email, full_name, role, is_active, created_at, updated_at
        """,
        (staff_id,),
    ).fetchone()
    _log_audit(
        conn,
        admin["id"],
        "admin.staff.deactivate",
        staff_id,
        request,
        {"email": staff["email"], "role": staff["role"]},
    )
    conn.commit()
    return row


@router.get(
    "/audit-logs",
    response_model=AuditLogListOut,
    dependencies=[AUDIT_READ],
)
def list_audit_logs(
    actor_id: UUID | None = None,
    action: str | None = Query(default=None, min_length=1, max_length=100),
    target_type: str | None = Query(default=None, min_length=1, max_length=50),
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    limit: int = Query(default=100, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    conn: psycopg.Connection = Depends(get_db),
):
    try:
        filters = AuditLogFilters(
            actor_id=actor_id,
            action=action,
            target_type=target_type,
            created_from=created_from,
            created_to=created_to,
            limit=limit,
            offset=offset,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    clauses: list[str] = []
    params: list = []
    if filters.actor_id is not None:
        clauses.append("actor_id = %s")
        params.append(filters.actor_id)
    if filters.action is not None:
        clauses.append("action = %s")
        params.append(filters.action)
    if filters.target_type is not None:
        clauses.append("entity_type = %s")
        params.append(filters.target_type)
    if filters.created_from is not None:
        clauses.append("created_at >= %s")
        params.append(filters.created_from)
    if filters.created_to is not None:
        clauses.append("created_at <= %s")
        params.append(filters.created_to)
    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    total = conn.execute(
        f"SELECT count(*) AS total FROM admin_audit_logs {where_sql}",
        params,
    ).fetchone()["total"]
    rows = conn.execute(
        f"""
        SELECT id, actor_id, action, entity_type AS target_type,
               entity_id AS target_id, details, host(ip_address) AS ip_address,
               created_at
        FROM admin_audit_logs
        {where_sql}
        ORDER BY created_at DESC, id DESC
        LIMIT %s OFFSET %s
        """,
        [*params, filters.limit, filters.offset],
    ).fetchall()
    return AuditLogListOut(
        items=rows,
        total=total,
        limit=filters.limit,
        offset=filters.offset,
    )
