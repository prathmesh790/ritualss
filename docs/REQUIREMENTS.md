# REQUIREMENTS.md — Rituals Backend Requirements

Derived from `Rituals_Product_Requirements_Document__1__53e03913.pdf` (v1.0) and verified against the React frontend.

| ID | Description | Source | Priority | Backend Impact | Status |
|---|---|---|---|---|---|
| REQ-001 | Customer registration with validation and duplicate email/handle rejection | FR-AUTH-01 | P0 | `POST /api/auth/register`, User model | Implemented |
| REQ-002 | Email OTP verification via SMTP (6-digit, expiry, resend & attempt limits) | FR-AUTH-02 | P0 | `POST /api/auth/verify-otp`, `POST /api/auth/resend-otp`, Nodemailer | Implemented |
| REQ-003 | Login with email & password, JWT issuance, account suspension check | FR-AUTH-03 | P0 | `POST /api/auth/login`, JWT middleware | Implemented |
| REQ-004 | Bcrypt password hashing; never expose password hashes | FR-AUTH-04, NFR-SEC-01 | P0 | User model pre-save/service + projection | Implemented |
| REQ-005 | Role-based & ownership authorization across all 4 roles | FR-AUTH-05, NFR-SEC-02 | P0 | `authenticate`, `authorizeRoles`, ownership checks | Implemented |
| REQ-006 | Unique public user ID (`@handle`) & exact-ID public lookup (email private) | FR-USER-01, NFR-PRIV-01 | P0 | `GET /api/users/lookup`, User model | Implemented |
| REQ-007 | View & update permitted profile fields (`name`, `bio`) only | FR-USER-02 | P1 | `GET /api/users/me`, `PATCH /api/users/me` | Implemented |
| REQ-008 | Follow / unfollow users, prevent self-follow & duplicate follows | FR-SOC-01 | P0 | FollowRelationship model, `/api/users/:handle/follow` | Implemented |
| REQ-009 | Browse active restaurants and active products + product details | FR-CAT-01, FR-CAT-02 | P0 | `GET /api/restaurants`, `GET /api/products`, `GET /api/products/:id` | Implemented |
| REQ-010 | Customer cart CRUD with availability and positive integer quantity checks | FR-CART-01 | P0 | Cart model, `/api/cart` endpoints | Implemented |
| REQ-011 | Place individual offline order with snapshotted fees & unique code | FR-ORD-01, BR-10 | P0 | `POST /api/orders`, Order model, idempotency | Implemented |
| REQ-012 | Create group order for one store, common meeting point, future deadline | FR-GRP-01, BR-01, BR-05 | P0 | `POST /api/groups`, GroupOrder + GroupParticipant | Implemented |
| REQ-013 | Persist & emit Socket.IO notifications to host's followers only | FR-GRP-02, BR-02 | P0 | Notification model + Socket.IO room per user | Implemented |
| REQ-014 | Follower joins open group before deadline; prevent duplicate join & late edits | FR-GRP-03, FR-GRP-04, FR-GRP-05 | P0 | Atomic DB update with `status: 'open'` & `deadlineAt > now` | Implemented |
| REQ-015 | Backend-authoritative automatic closure at deadline & fulfilment order creation | FR-GRP-05, NFR-REL-01 | P0 | Deadline scheduler + lazy close check | Implemented |
| REQ-016 | Group participant summary & equal delivery fee split in integer paise | FR-GRP-06, FR-FEE-01, FR-FEE-02 | P0 | `computeDeliverySharesPaise` deterministic remainder | Implemented |
| REQ-017 | Record offline payment mode (`Cash at meeting point` / `UPI on handoff (Offline)`) | FR-CHK-01, BR-08 | P1 | Order & GroupOrder `offlinePaymentMode` | Implemented |
| REQ-018 | View notifications & mark read / mark all read | FR-NOT-01 | P0 | `GET /api/notifications`, `PATCH /api/notifications/:id/read` | Implemented |
| REQ-019 | Customer order history (individual + group runs) with timeline & details | FR-HIS-01 | P1 | `GET /api/orders/history` | Implemented |
| REQ-020 | Restaurant manager product CRUD scoped to assigned restaurant | FR-REST-01 | P0 | `/api/restaurant/products` | Implemented |
| REQ-021 | Local product & ad image upload via Multer (JPG/PNG/WEBP, <= 2 MB) | FR-REST-02, FR-ADM-04 | P0 | Multer middleware + `/uploads` static route | Implemented |
| REQ-022 | Restaurant incoming orders & permitted status transitions | FR-REST-03 | P0 | `GET /api/restaurant/orders`, `PATCH /api/restaurant/orders/:id/status` | Implemented |
| REQ-023 | Delivery boy scoped assignment view & sequential status updates | FR-DEL-01, FR-DEL-02 | P0 | `GET /api/delivery/assignments`, `PATCH /api/delivery/assignments/:id/status` | Implemented |
| REQ-024 | Host-only delivery OTP generation, restricted visibility & single-use verification | FR-DEL-03, FR-DEL-04, NFR-PRIV-02 | P0 | `GET /api/orders/:id/otp` / host-only field, `POST /api/delivery/assignments/:id/verify-otp` | Implemented |
| REQ-025 | Admin user search, status suspend/reactivate & role updates | FR-ADM-01 | P0 | `/api/admin/users` | Implemented |
| REQ-026 | Admin restaurant CRUD & active/inactive toggle | FR-ADM-02 | P0 | `/api/admin/restaurants` | Implemented |
| REQ-027 | Admin delivery staff management & manual dispatch assignment | FR-ADM-03 | P0 | `/api/admin/delivery-staff`, `/api/admin/orders/:id/assign` | Implemented |
| REQ-028 | Admin advertisement management & active customer banner query | FR-ADM-04 | P1 | `/api/ads`, `/api/admin/ads` | Implemented |
| REQ-029 | Admin configurable additional order charges (snapshotted on orders) | FR-ADM-05, BR-10 | P0 | AdditionalCharge model, `/api/admin/charges` | Implemented |
| REQ-030 | Admin audit history logging for sensitive actions | FR-ADM-06, PRD §17 | P1 | AuditLog model, `GET /api/admin/audit-logs` | Implemented |
| REQ-031 | Single `.env` / `.env.example`, `/api/health`, `backend/README.md` handoff | FR-SYS-01, FR-SYS-02 | P0 | Config, health endpoint, README | Implemented |
