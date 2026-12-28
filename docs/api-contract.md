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

## Admin Staff & Audit Logs

All endpoints below use the HTTP-only `admin_access_token` cookie.

### Staff
- `GET /api/v1/admin/staff` — List staff, with optional `role`, `is_active`, and `search` filters, plus `limit` (default `100`, maximum `100`) and `offset` (default `0`). Returns `{ "items": [...], "total": 0, "limit": 100, "offset": 0 }`.
- `GET /api/v1/admin/staff/{staff_id}` — Get one staff account; returns `200` or `404`.
- `POST /api/v1/admin/staff` — Create/provision a staff account; no email invitation is sent. Requires `email`, `full_name`, `role`, and an initial `password` (1–128 characters). The password is stored as Argon2id with the configured pepper. Returns the staff record with `201`; duplicate email returns `409`.
- `PATCH /api/v1/admin/staff/{staff_id}/role` — Update a staff role with `{ "role": "support_agent" }`. Returns `200`, `404`, or `409` if the change would demote the caller or remove the last active founder.
- `PATCH /api/v1/admin/staff/{staff_id}` — Update `full_name` and/or `is_active`, e.g. `{ "is_active": false }`. Empty or null fields are rejected (`422`); last-founder and self-deactivation attempts return `409`.
- `POST /api/v1/admin/staff/{staff_id}/deactivate` — Deactivate a staff account without deleting it. Returns the updated record (`200`), `404` for an unknown account, or `409` if already inactive or deactivation would lock out the last active founder/caller.

Staff records contain `id`, `email`, `full_name`, `role`, `is_active`, `created_at`, and `updated_at`; password hashes are never returned. Staff mutations write `admin.staff.create`, `admin.staff.role_update`, `admin.staff.update`, or `admin.staff.deactivate` audit entries.

Example request bodies:
```json
{
  "email": "new.staff@example.com",
  "full_name": "New Staff Member",
  "role": "support_agent",
  "password": "replace-with-a-unique-initial-password"
}
```

## Part 3B: Promo Codes, Checkout, and Orders

### Customer promo validation
- `POST /api/v1/customer/promos/validate` — Requires the customer session. Request: `{ "code": "SAVE10", "items": [{ "product_id": "<uuid>", "variant_id": null, "quantity": 2 }] }`. Each line requires `product_id` and `quantity`; `variant_id` is optional/null. Unknown fields, duplicate product/variant lines, and invalid quantities return `422`.
- The subtotal is calculated from current active product and variant rows, never from a client-supplied price. Codes are trimmed and uppercased. The response is `{ "valid": true, "code": "SAVE10", "subtotal": "100.00", "discount_amount": "10.00", "message": "Promo code is valid" }`; an invalid promo returns the same shape with `valid: false`, zero discount, and a reason in `message` (`200`). Missing products/variants return `404`; unavailable products or insufficient stock return `409`.
- Validation checks active state, expiry, minimum subtotal, and the global `usage_limit`. The schema has no `starts_at` or per-customer usage limit; no such checks are available. Checkout rechecks all applicable conditions while holding the promo row lock.

### Checkout and customer orders
- `POST /api/v1/customer/orders` — Requires the customer session. Request: `{ "shipping_address_id": "<uuid>", "items": [{ "product_id": "<uuid>", "variant_id": null, "quantity": 2 }], "promo_code": "SAVE10" }`; `promo_code` is optional. Only these fields are accepted; client prices, discounts, shipping, tax, and totals are rejected with `422`.
- Checkout verifies the address belongs to the caller (`404` otherwise), locks product rows and variant rows in sorted UUID order, checks active status and stock, then atomically decrements inventory, consumes a valid global promo use, and creates the order and item snapshots. Variant price overrides are honored; otherwise the product price applies. Insufficient stock, unavailable products, or an invalid promo return `409` with no partial changes. A successful checkout returns `201` with an order in `processing`.
- Migration `003_add_order_item_variant_snapshot.sql` adds a nullable, non-FK `order_items.variant_id_snapshot` and backfills existing variant references so cancellations do not mistake deleted variants for product-level inventory.
- The existing schema has no shipping-rate or tax configuration, so checkout sets `shipping_fee` to `0.00` and applies no tax; `total_amount` is subtotal minus discount plus that server-set shipping fee. The orders schema has no idempotency-key column, so checkout requests are not deduplicated on retry.
- `GET /api/v1/customer/orders?limit=20&offset=0` — List only the caller's orders; returns `{ "items": [...], "total": 0, "limit": 20, "offset": 0 }`.
- `GET /api/v1/customer/orders/{order_id}` — Get one owned order (`404` for another customer's order or an unknown ID).
- `POST /api/v1/customer/orders/{order_id}/cancel` — Cancel an owned `processing` order (`200` with the updated order); other states return `409`, and an order not owned by the caller returns `404`. Cancellation locks the order before restoring stock, preventing double restoration. Promo usage is **not** decremented on cancellation; consumed usage remains consumed.
- Order responses contain `id`, `order_number`, `customer_id`, `shipping_address` snapshot, `delivery_method`, `promo_code_id`, `subtotal`, `discount_amount`, `shipping_fee`, `total_amount`, `status`, `payment_status`, `created_at`, `updated_at`, and `items`. Items contain `id`, `product_id`, `variant_id`, `product_name_snapshot`, `sku_snapshot`, `unit_price`, and `quantity`.

### Admin promos and order management
| Endpoint | Access | Success |
| --- | --- | --- |
| `GET /api/v1/admin/promos?is_active=&search=&limit=100&offset=0` | founder, co_founder, operations_manager | `200`, promo list |
| `GET /api/v1/admin/promos/{promo_id}` | founder, co_founder, operations_manager | `200` |
| `POST /api/v1/admin/promos` | founder, co_founder, operations_manager | `201` |
| `PATCH /api/v1/admin/promos/{promo_id}` | founder, co_founder, operations_manager | `200` |
| `POST /api/v1/admin/promos/{promo_id}/deactivate` | founder, co_founder, operations_manager | `200` |
| `GET /api/v1/admin/orders?status=&customer_id=&order_number=&limit=100&offset=0` | founder, co_founder, operations_manager, support_agent | `200`, paginated order list |
| `GET /api/v1/admin/orders/{order_id}` | founder, co_founder, operations_manager, support_agent | `200` |
| `PATCH /api/v1/admin/orders/{order_id}/status` | founder, co_founder, operations_manager | `200` |

Promo create requires `{ "code": "SAVE10", "discount_type": "percent", "discount_value": "10.00" }`; `min_order_amount` defaults to `0`, `expires_at` and `usage_limit` are nullable, and `is_active` defaults to `true`. Update accepts any non-empty subset of `code`, `discount_type`, `discount_value`, `min_order_amount`, `expires_at`, and `usage_limit`; setting the last two to `null` clears them. Deactivation is a separate endpoint. Promo responses contain `id`, normalized `code`, `discount_type`, `discount_value`, `min_order_amount`, `expires_at`, `usage_limit`, `used_count`, `is_active`, and `created_at`. Admin mutations are recorded in `admin_audit_logs` as `admin.promo.create`, `admin.promo.update`, or `admin.promo.deactivate`; audit details contain no credentials or tokens.

The status update body is `{ "status": "shipped" }` (allowed values: `processing`, `shipped`, `delivered`, `cancelled`). Transitions are explicitly limited to `processing -> shipped`, `processing -> cancelled`, and `shipped -> delivered`; `delivered` and `cancelled` are terminal. Other transitions return `409`. Admin cancellation from `processing` locks the order and restores inventory atomically exactly once; the mutation is recorded as `admin.order.status_update` in `admin_audit_logs`.

Admin routes return `401` for a missing/invalid admin session and `403` for a role without permission (`catalog_admin` is denied on these routes; `support_agent` is read-only for orders). Unknown promo/order IDs return `404`; duplicate promo codes and invalid status transitions return `409`; malformed or extra request fields return `422`. Customer order and promo routes return `401` for a missing/invalid customer session.

## Customer Authentication & Saved Shipping Addresses

Customer authentication is isolated from admin authentication. Token decoding enforces the `subject_type` claim (`admin` by default, or `customer` for customer endpoints), so admin tokens and cookies are not accepted for customer endpoints. Sessions use the HTTP-only `customer_access_token` cookie, with `SameSite=Lax` and `Secure` enabled according to the environment configuration. Pre-fix admin cookies without `subject_type` return `401` until the user logs in again. Passwords must be 8–128 characters and are stored using Argon2id with the configured pepper. Authentication responses never include tokens or password hashes.

### Customer authentication
- `POST /api/v1/customer-auth/register` — Register with `{ "email": "customer@example.com", "full_name": "Customer Name", "phone": "9876543210", "password": "at-least-eight-chars" }`. `phone` is optional. Email is trimmed and lowercased. Returns `201` with `{ "message": "Registration successful", "customer": { "id": "...", "email": "...", "full_name": "...", "phone": null, "created_at": "..." } }`; duplicate email returns `409`; invalid input returns `422`.
- `POST /api/v1/customer-auth/login` — Accepts `{ "email": "customer@example.com", "password": "at-least-eight-chars" }`, sets the `customer_access_token` cookie, and returns `200` with the customer auth response shape. Missing account, incorrect password, and inactive account all return the same `401` response.
- `POST /api/v1/customer-auth/logout` — Clears the customer cookie and returns `200` with `{ "message": "Logged out" }`.
- `GET /api/v1/customer-auth/me` — Returns the authenticated customer profile (`id`, `email`, `full_name`, `phone`, `created_at`). Missing, invalid, expired, or non-customer sessions return `401`.

### Saved shipping addresses
All address endpoints require the authenticated customer session. Address reads and mutations are scoped to the current customer; an address owned by another customer is indistinguishable from a missing address and returns `404`.
- `GET /api/v1/customer/addresses` — List the current customer's saved addresses.
- `POST /api/v1/customer/addresses` — Create an address. Required fields: `recipient_name`, `phone`, `line1`, `city`, `state`, `postal_code`. Optional fields: `label` (default `"Home"`), `line2` (nullable), `country` (default `"India"`), and `is_default` (default `false`). Returns `201` with the address.
- `GET /api/v1/customer/addresses/{address_id}` — Get one owned address; returns `200` or `404`.
- `PATCH /api/v1/customer/addresses/{address_id}` — Update any supplied address fields; `line2` may be set to `null`, other supplied fields cannot be null. Setting `is_default` to `true` atomically clears the customer's previous default. Returns `200`, `404`, or `422`.
- `DELETE /api/v1/customer/addresses/{address_id}` — Delete one owned address; returns `204` or `404`.

Address responses contain `id`, `label`, `recipient_name`, `phone`, `line1`, `line2`, `city`, `state`, `postal_code`, `country`, `is_default`, and `created_at`. Authenticated endpoints return `401` for a missing or invalid customer session; malformed payloads return `422`.
```json
{ "role": "operations_manager" }
```
```json
{ "full_name": "Updated Staff Name", "is_active": true }
```

### Audit logs
- `GET /api/v1/admin/audit-logs` — List logs with optional `actor_id`, exact-match `action`, exact-match `target_type`, `created_from`, and `created_to` (timezone-aware ISO 8601 timestamps; both bounds inclusive). Supports `limit` (default `100`, maximum `100`) and `offset` (default `0`). Returns `{ "items": [...], "total": 0, "limit": 100, "offset": 0 }`; invalid filters return `422`.
- Each item includes `id`, `actor_id`, `action`, `target_type`, `target_id`, `details`, `ip_address`, and `created_at`.

### Staff and audit RBAC
- `founder` and `co_founder` may create, update, and deactivate staff and view audit logs.
- `founder`, `co_founder`, and `operations_manager` may list and view staff.
- `catalog_admin` and `support_agent` cannot access these staff or audit endpoints.
- Role values are limited to the five admin roles: `founder`, `co_founder`, `catalog_admin`, `operations_manager`, and `support_agent`. Staff cannot change their own role or deactivate themselves; the last active founder cannot be demoted or deactivated.
- These endpoints return `401` without a valid active admin cookie, `403` for an authenticated role without endpoint permission, and `422` for invalid request bodies or filters. Unknown staff IDs return `404`; duplicate email, self-demotion/deactivation, repeated deactivation, and last-founder lockout attempts return `409` as applicable.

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