from getpass import getpass

import psycopg

from app.config import settings
from app.core.security import hash_password


def _valid_email(value: str) -> str:
    email = value.strip().lower()
    parts = email.split("@")
    if len(parts) != 2 or not parts[0] or " " in email:
        raise SystemExit("Invalid email address.")
    domain = parts[1]
    if "." not in domain or any(not label for label in domain.split(".")):
        raise SystemExit("Invalid email address.")
    return email


def main() -> None:
    email = _valid_email(input("Founder email: "))

    full_name = input("Full name: ").strip()
    if not full_name:
        raise SystemExit("Full name is required.")

    password = getpass("Password (min 8 chars): ")
    if len(password) < 8 or len(password) > 128:
        raise SystemExit("Password must be between 8 and 128 characters.")

    confirm = getpass("Confirm password: ")
    if password != confirm:
        raise SystemExit("Passwords do not match.")

    password_hash = hash_password(password)

    try:
        with psycopg.connect(settings.database_url) as conn:
            row = conn.execute(
                """
                INSERT INTO admin_users (email, full_name, password_hash, role)
                VALUES (%s, %s, %s, 'founder'::admin_role)
                ON CONFLICT (email) DO NOTHING
                RETURNING id, email, role
                """,
                (email, full_name, password_hash),
            ).fetchone()
            conn.commit()
    except psycopg.Error as exc:
        raise SystemExit(f"Database error: {exc}") from exc

    if not row:
        print(f"Admin with email {email} already exists.")
    else:
        print(f"Created founder: id={row[0]}, email={row[1]}, role={row[2]}")


if __name__ == "__main__":
    main()
