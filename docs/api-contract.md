# E-Commerce Platform API Contract

## Base URL
- Local Dev: `http://localhost:8000/api/v1`

## RBAC Roles
- `founder`
- `co_founder`
- `operations_manager`
- `catalog_admin`
- `support_agent`
- `customer` (public storefront)

## Auth Endpoints
- `POST /api/v1/auth/login` — Email/password login (returns JWT/cookie + user info)
- `GET /api/v1/auth/me` — Returns current authenticated user and `role`

## Catalog Endpoints
- `GET /api/v1/categories` — List categories by name.
- `GET /api/v1/products` — List active products; supports search, category, price, sort, limit, and offset filters.
- `GET /api/v1/products/{product_id_or_slug}` — Get an active product with images and variants.
- Admin endpoints require the `founder`, `co_founder`, or `catalog_admin` role: categories support `POST /api/v1/admin/categories` and `PATCH`/`DELETE /api/v1/admin/categories/{category_id}`; products support `GET`/`POST /api/v1/admin/products` and `PATCH`/`DELETE /api/v1/admin/products/{product_id}`.
- Product images support `POST /api/v1/admin/products/{product_id}/images` and `DELETE /api/v1/admin/products/{product_id}/images/{image_id}`; variants support `POST /api/v1/admin/products/{product_id}/variants` and `PATCH`/`DELETE /api/v1/admin/products/{product_id}/variants/{variant_id}`.
- Product status is `draft`, `active`, or `archived`; products include `stock_qty` and `min_stock_threshold` (default `10`).

## Core Database Entities
- `admin_users`
- `admin_audit_logs`
- `products`
- `orders`
- `customers`

## Product Shape (Mock / Contract)
```json
{
  "id": 1,
  "name": "Wireless Headphones",
  "category": "Electronics",
  "price": 2499,
  "stock_quantity": 18,
  "min_stock_threshold": 10,
  "images": ["/images/headphones-1.jpg", "/images/headphones-2.jpg"],
  "is_active": true
}