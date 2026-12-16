# SECURITY.md — Rituals Security Controls

- **Authentication:** JWT signed with `JWT_SECRET` (`HS256`), expiration from `JWT_EXPIRES_IN` (default `1d`). Verified on every protected route and Socket.IO handshake.
- **Password Hashing:** `bcryptjs` with cost factor >= 10. `passwordHash` has `select: false` in Mongoose and is stripped from all serializers.
- **Account Status:** Suspended or unverified (`Pending`) accounts are blocked at login and in `authenticate` middleware (live user lookup verifies status & role).
- **RBAC & Object-Level Authorization:**
  - `authorizeRoles(...roles)` middleware enforces role permissions.
  - Ownership checks derive `userId`, `role`, and `restaurantId` exclusively from `req.user` (never from request body).
  - Host-only OTP endpoints check `order.customerId` / `group.hostId` against `req.user.id`.
  - Delivery OTP verification checks `assignment.deliveryBoyId` against `req.user.id` and logs unauthorized attempts.
- **OTP Security:**
  - Email OTP (6 digits) and Delivery OTP (4 digits) are hashed before storage; host retrieval uses AES-256-GCM encrypted copy stored in `select: false` field.
  - OTPs are never logged (`logger` redacts sensitive keys) and never included in broad list/detail responses.
  - Strict attempt limits (3) and expiry (10 min for email OTP).
- **HTTP Hardening:** `helmet` security headers, configured `cors` (`FRONTEND_URL`), `express-rate-limit` on auth/OTP/verify routes, JSON body size cap (`1mb`).
- **File Uploads (Multer):** Allowed MIME types `image/jpeg`, `image/png`, `image/webp` + matching extension check, max `2 MB`, randomized UUID server filenames, stored in `UPLOAD_DIR` (`uploads/`).
- **NoSQL Injection Prevention:** Strict Zod schema validation on all inputs (rejecting unexpected operators/shapes) + `express-mongo-sanitize` / key sanitization.
- **Secrets:** Single `.env` file excluded by `.gitignore`; `.env.example` contains placeholders only.
