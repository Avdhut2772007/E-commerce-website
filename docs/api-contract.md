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