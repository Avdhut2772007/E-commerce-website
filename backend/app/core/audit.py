import ipaddress
from uuid import UUID

import psycopg
from fastapi import Request
from psycopg.types.json import Jsonb


def log_admin_audit(
    conn: psycopg.Connection,
    actor_id: UUID,
    action: str,
    entity_type: str,
    entity_id: UUID,
    request: Request,
    details: dict | None = None,
) -> None:
    client_ip = None
    if request.client and request.client.host:
        try:
            client_ip = str(ipaddress.ip_address(request.client.host))
        except ValueError:
            client_ip = None
    conn.execute(
        """
        INSERT INTO admin_audit_logs (
            actor_id, action, entity_type, entity_id, details, ip_address
        )
        VALUES (%s, %s, %s, %s, %s, %s::inet)
        """,
        (actor_id, action, entity_type, entity_id, Jsonb(details or {}), client_ip),
    )
