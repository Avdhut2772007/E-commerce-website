import psycopg
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db.session import get_db
from app.routers.admin_users import router as admin_users_router
from app.routers.auth import router as auth_router
from app.routers.catalog import router as catalog_router
from app.routers.customer_addresses import router as customer_addresses_router
from app.routers.customer_auth import router as customer_auth_router
from app.routers.admin_orders import router as admin_orders_router
from app.routers.customer_orders import router as customer_orders_router
from app.routers.promos import router as promos_router

app = FastAPI(
    title="E-Commerce Platform API",
    version="0.1.0",
)

allowed_origins = [
    origin.strip() for origin in settings.cors_origins.split(",") if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(catalog_router)
app.include_router(admin_users_router)
app.include_router(customer_auth_router)
app.include_router(customer_addresses_router)
app.include_router(promos_router)
app.include_router(customer_orders_router)
app.include_router(admin_orders_router)


@app.get("/api/v1/health", tags=["system"])
def health_check(conn: psycopg.Connection = Depends(get_db)):
    try:
        row = conn.execute(
            "SELECT current_database() AS db, now() AS server_time"
        ).fetchone()
        return {
            "status": "ok",
            "database": row["db"],
            "server_time": str(row["server_time"]),
        }
    except psycopg.Error as exc:
        raise HTTPException(status_code=503, detail="Database unavailable") from exc
