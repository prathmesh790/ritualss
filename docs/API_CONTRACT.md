# API_CONTRACT.md — Rituals REST & Socket.IO Contract

Base URL: `/api` (PRD Appendix A.1 & Architecture Diagram Fig. 1).
All authenticated endpoints require `Authorization: Bearer <jwt>`.
Standard JSON envelope:
- Success: `{ "success": true, "data": ... }` (plus optional `message`)
- Error: `{ "success": false, "message": "...", "code": "...", "errors": [] }`

## Health
- `GET /api/health` — Public. Returns `{ success: true, data: { status: "ok", db: "connected"|"disconnected", uptime, timestamp } }`.

## Auth (`/api/auth`)
- `POST /api/auth/register` — Public. Body: `{ name, handle, email, password }`. Creates pending unverified customer, hashes password, sends 6-digit email OTP. `201`.
- `POST /api/auth/verify-otp` — Public. Body: `{ email, otp }`. Verifies OTP (expiry + max 3 attempts), marks user `Verified`, returns `{ token, user }`. `200`.
- `POST /api/auth/resend-otp` — Public. Body: `{ email }`. Rate-limited (max 3 resends). `200`.
- `POST /api/auth/login` — Public. Body: `{ email, password, role? }`. Rejects unverified or suspended accounts; returns `{ token, user }`. `200`.

## Users & Social (`/api/users`)
- `GET /api/users/me` — Auth (any role). Returns safe profile + follower/following counts.
- `PATCH /api/users/me` — Auth (any role). Body: `{ name?, bio? }`. Only updates permitted fields.
- `GET /api/users/lookup?handle=@...` — Auth (`customer`). Exact handle lookup returning only `{ id, name, handle, initials, bio, isFollowing }` (never email/password).
- `GET /api/users/following` — Auth (`customer`). Returns followed users list.
- `POST /api/users/:handle/follow` — Auth (`customer`). Rejects self-follow; idempotent/conflict-safe follow.
- `DELETE /api/users/:handle/follow` — Auth (`customer`). Unfollows user.

## Catalogue & Ads (`/api/restaurants`, `/api/products`, `/api/ads`, `/api/charges`)
- `GET /api/restaurants` — Public/Auth. Lists active restaurants (`?includeInactive=true` for admin).
- `GET /api/products` — Public/Auth. Query `?store=&search=`. Returns active products for active restaurants.
- `GET /api/products/:id` — Public/Auth. Returns product details + availability.
- `GET /api/ads/active` — Public/Auth. Returns active campus advertisements.
- `GET /api/charges/active` — Public/Auth. Returns current active additional charge (`platformFee` in INR and paise).

## Cart (`/api/cart`)
- `GET /api/cart` — Auth (`customer`). Returns customer's cart.
- `POST /api/cart/items` — Auth (`customer`). Body: `{ productId, qty }`. Validates active product and positive integer qty.
- `PATCH /api/cart/items/:productId` — Auth (`customer`). Body: `{ qty }`. (`qty === 0` removes item).
- `DELETE /api/cart` — Auth (`customer`). Clears cart.
- `PUT /api/cart` — Auth (`customer`). Replaces cart items (e.g., reorder).

## Individual Orders (`/api/orders`)
- `POST /api/orders` — Auth (`customer`). Body: `{ meetingPoint, offlinePaymentMode, idempotencyKey? }`. Converts cart into individual `Order`, snapshots active additional charge + delivery fee, generates private 4-digit delivery OTP. `201`.
- `GET /api/orders/history` — Auth (`customer`). Returns customer's individual orders and participated group runs with status timelines (never exposes delivery OTP to non-hosts).
- `GET /api/orders/:id/otp` — Auth (`customer`, owner/host only). Returns `{ otp }` strictly for the order owner or group host.

## Group Orders (`/api/groups`)
- `GET /api/groups` — Auth (`customer`). Lists open follower groups (and groups user participates in/hosts). Never includes `deliveryOtp`.
- `GET /api/groups/:id` — Auth (`customer`, follower/participant/host). Returns group details, authoritative remaining time, participants, integer-paise fee shares. `deliveryOtp` is omitted (fetched via `/api/groups/:id/otp` by host only).
- `GET /api/groups/:id/otp` — Auth (`customer`, host only). Returns `{ otp }` strictly if `req.user.id === group.hostId`.
- `POST /api/groups` — Auth (`customer`). Body: `{ storeId|storeName, meetingPoint, windowMinutes, offlinePaymentMode, items? }`. Creates `OPEN` group, persists & emits follower notifications. `201`.
- `POST /api/groups/:id/join` — Auth (`customer`, follower of host). Body: `{ items? }` (or uses cart). Atomically joins open group before `deadlineAt`.
- `PUT /api/groups/:id/items` — Auth (`customer`, participant/host). Body: `{ items: [{ productId, qty }] }`. Updates participant items while open & before deadline.
- `DELETE /api/groups/:id/leave` — Auth (`customer`, non-host participant). Leaves group while open & before deadline.
- `POST /api/groups/:id/close` — Auth (`customer`, host only). Early closure by host; validates items, splits delivery fee, creates fulfilment order.

## Notifications (`/api/notifications`)
- `GET /api/notifications` — Auth (`customer`). Lists user's notifications.
- `PATCH /api/notifications/:id/read` — Auth (`customer`, recipient only). Marks notification read.
- `PATCH /api/notifications/read-all` — Auth (`customer`). Marks all user notifications read.

## Restaurant Manager (`/api/restaurant`)
- `GET /api/restaurant/profile` — Auth (`restaurant`). Returns manager's assigned restaurant.
- `GET /api/restaurant/products` — Auth (`restaurant`). Lists products for assigned restaurant.
- `POST /api/restaurant/products` — Auth (`restaurant`). Multipart/JSON (`image` file via Multer or fields). Creates product for assigned restaurant.
- `PATCH /api/restaurant/products/:id` — Auth (`restaurant`, owning restaurant only). Updates/toggles availability/replaces image.
- `GET /api/restaurant/delivery-staff` — Auth (`restaurant`). Lists active delivery drivers (`id, name, handle, active`) for Ready-for-Pickup assignment.
- `GET /api/restaurant/orders` — Auth (`restaurant`). Lists incoming individual/group orders for assigned restaurant (no `deliveryOtp`).
- `PATCH /api/restaurant/orders/:id/status` — Auth (`restaurant`, owning restaurant only). Body: `{ status: 'Preparing' | 'Ready for Pickup', deliveryBoyId? }`. Enforces valid transitions.

## Delivery Boy (`/api/delivery`)
- `GET /api/delivery/assignments` — Auth (`delivery`). Lists assignments scoped to `req.user.id` only (`?status=`). Never exposes raw `otp`.
- `PATCH /api/delivery/assignments/:id/status` — Auth (`delivery`, assigned driver only). Body: `{ status: 'Picked Up' | 'Out for Delivery' }`. Sequential transitions only.
- `POST /api/delivery/assignments/:id/verify-otp` — Auth (`delivery`, assigned driver only). Body: `{ otp }`. Validates 4-digit host OTP (max 3 attempts), prevents reuse, marks assignment + order + group delivered, audit-logs without OTP value.

## Admin (`/api/admin`)
- `GET /api/admin/overview` — Auth (`admin`). Returns counts & active platform fee.
- `GET /api/admin/users` — Auth (`admin`). Query `?search=`.
- `PATCH /api/admin/users/:id/status` — Auth (`admin`). Suspends or reactivates user; audit-logged.
- `PATCH /api/admin/users/:id/role` — Auth (`admin`). Changes user role; audit-logged.
- `GET /api/admin/restaurants` — Auth (`admin`). Lists all restaurants.
- `POST /api/admin/restaurants` — Auth (`admin`). Creates restaurant; audit-logged.
- `PATCH /api/admin/restaurants/:id/status` — Auth (`admin`). Activates/deactivates restaurant; audit-logged.
- `GET /api/admin/delivery-staff` — Auth (`admin`). Lists delivery users.
- `POST /api/admin/delivery-staff` — Auth (`admin`). Creates delivery staff user; audit-logged.
- `PATCH /api/admin/delivery-staff/:id/status` — Auth (`admin`). Activates/deactivates delivery staff; audit-logged.
- `POST /api/admin/orders/:id/assign` — Auth (`admin`). Body: `{ deliveryBoyId }`. Assigns/reassigns delivery boy to Ready order; audit-logged.
- `GET /api/admin/ads` — Auth (`admin`). Lists all ads.
- `POST /api/admin/ads` — Auth (`admin`). Multipart/JSON (`image` via Multer). Creates ad; audit-logged.
- `PATCH /api/admin/ads/:id/status` — Auth (`admin`). Toggles ad active status; audit-logged.
- `GET /api/admin/charges` — Auth (`admin`). Lists/gets active additional charge.
- `PUT /api/admin/charges` — Auth (`admin`). Body: `{ amountInr }`. Updates active platform fee; audit-logged.
- `GET /api/admin/audit-logs` — Auth (`admin`). Query `?search=`. Returns audit trail.
