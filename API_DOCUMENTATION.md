# Deora API Reference

Base path: `/api`. Authentication uses an HTTP-only JWT session cookie with database-backed session-version checks. API methods and access boundaries below describe the current source, not a guarantee of live endpoint availability.

## Authentication and accounts

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/auth/register` | POST | Register a customer and request verification |
| `/auth/login` | POST | Validate credentials and create a session |
| `/auth/logout` | POST | Clear the session cookie |
| `/auth/me` | GET | Read the current user |
| `/auth/forgot-password` | POST, PUT | Request and complete password reset |
| `/auth/verify-email` | POST, PUT | Verify email and resend verification |
| `/account/profile` | PATCH | Update authenticated customer profile |
| `/users` | GET | Admin user list |
| `/users/[id]` | GET, PUT, DELETE | Admin user management |

## Catalogue, checkout and orders

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/products` | GET, POST | Public active catalogue; admin product creation |
| `/products/[id]` | PUT, DELETE | Admin product update/delete |
| `/products/translate` | GET | Product detail translation |
| `/cart` | POST | Authenticated cart item addition |
| `/checkout` | GET | Authenticated cart summary |
| `/checkout/contact` | POST | Checkout contact form |
| `/orders` | GET, POST | Admin listing; verified customer order creation |
| `/orders/[orderId]` | PATCH | Admin order/payment status updates |
| `/orders/[orderId]/slip` | GET, POST, PATCH | Owner/admin access; customer upload; admin verification |
| `/payment/initiate` | POST | Optional PayHere card initiation (feature flag) |
| `/payment/notify` | POST | Signed PayHere callback |

### Order creation

`POST /api/orders` requires a verified customer session and an `Idempotency-Key` header (1–100 alphanumeric, underscore or hyphen characters). Example:

```json
{
  "paymentMethod": "COD",
  "shippingAddress": "Customer delivery address",
  "items": [{ "productId": "existing-product-id", "quantity": 2 }]
}
```

Accepted payment methods: `COD`, `BANK`, `WHATSAPP`. The server validates and combines item quantities, loads product prices, and atomically creates the order/payment and updates inventory. A matching key and request fingerprint returns the original order; different details with the same key return 409. Out-of-stock requests return 400 with no partial changes. A concurrent database conflict may return 503 with instructions to retry using the same key.

`GET /api/orders` is admin-only. Customer history is rendered by the authenticated account page, not by this endpoint.

### PayHere

Card initiation is disabled unless both card payments and checkout are enabled. The webhook validates merchant, signature, amount and currency. An abandoned card checkout may retain reserved stock; live card payments require additional lifecycle hardening and sandbox verification.

## Admin operations

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/admin/categories` | GET | Categories |
| `/admin/products` | GET | Product list |
| `/admin/products/import` | GET, POST | CSV template and import |
| `/admin/inventory` | GET, PATCH | Inventory list and update |
| `/admin/blog` | GET, POST, PATCH, DELETE | Blog/vlog content |
| `/admin/reviews` | PATCH | Review moderation |
| `/admin/newsletter/export` | GET | Subscriber CSV |
| `/admin/reports` | GET | Reports |

## Other endpoints

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/product-reviews` | POST, PATCH | Unified product/website review creation and authenticated edit/withdraw |
| `/chat` | GET, POST | Product assistant |
| `/contact` | POST | Contact submission |
| `/newsletter` | POST | Newsletter consent/subscription |
| `/notification/process` | GET | Bearer-secret-protected email queue processor |
| `/reviews`, `/website-reviews` | POST, PATCH | Legacy compatibility routes returning 410 Gone |
| `/ai`, `/notification` | GET | Legacy success-only stubs; use chat or the protected processor for actual functionality |

Always consult the route handler for exact validation and response details. Do not use the legacy review routes for new UI code.
