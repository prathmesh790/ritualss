# DECISIONS.md — Architecture Decision Log

## DEC-001
- **Decision:** Use standalone `backend/` Node.js + Express + Mongoose (MongoDB) + Socket.IO package (ESM) separate from root Vite frontend.
- **Why:** Matches PRD §7.4 ("No separate frontend API folder; keep the frontend folder structure simple"), PRD Appendix A.2 (`backend/README.md`), Architecture Diagram Fig. 1, and Master Prompt §18.
- **Alternatives considered:** Mixing backend source into root `src/` or `server.js`.
- **Impact:** Clean dependency isolation, dedicated `backend/package.json`, `backend/.env.example`, and `backend/tests/`.
- **Date:** 2026-12-04

## DEC-002
- **Decision:** Mount REST endpoints under `/api` (with health check at `/api/health`).
- **Why:** Explicitly specified in PRD Appendix A.1 (`http://localhost:5000/api`, `http://localhost:5000/api/health`) and Architecture Diagram Fig. 1 (`Express.js REST API (/api)`).
- **Alternatives considered:** `/api/v1/` prefix.
- **Impact:** Direct alignment with PRD and architecture diagrams; can alias `/api/v1` later if needed without breaking `/api`.
- **Date:** 2026-12-04

## DEC-003
- **Decision:** Store all monetary values in integer paise (`1 INR = 100 paise`) and return INR + paise in API payloads where helpful.
- **Why:** Required by PRD FR-FEE-02, §13.2, §20, and Architecture Diagram Fig. 9 to eliminate floating-point rounding drift.
- **Alternatives considered:** Floating-point INR numbers.
- **Impact:** Deterministic delivery fee splitting where `sum(shares) === deliveryFeePaise` holds 100% of the time.
- **Date:** 2026-12-04

## DEC-004
- **Decision:** Restrict group joining to followers of the host (plus the host updating own items), and allow non-host participants to leave before closure.
- **Why:** Resolves PRD Open Questions 2 & 3 consistently with PRD FR-GRP-02/03, BR-02, and existing frontend (`CustomerHomePage.tsx` follower filter + `LiveGroupOrderPage.tsx` Leave button).
- **Alternatives considered:** Allowing any user with link to join or blocking leaving before closure.
- **Impact:** Enforced on backend via `FollowRelationship` check on `POST /api/groups/:id/join` and `DELETE /api/groups/:id/leave`.
- **Date:** 2026-12-04

## DEC-005
- **Decision:** Encrypt the 4-digit delivery OTP with AES-256-GCM (key derived from `OTP_ENCRYPTION_KEY` / `JWT_SECRET`) in a `select: false` field for host-only retrieval, and store a bcrypt/SHA-256 hash on `DeliveryAssignment` for verification.
- **Why:** Host must be able to read the 4-digit code in-app (`LiveGroupOrderPage`), while `NFR-PRIV-02` forbids exposing the OTP in general order/group/restaurant/delivery payloads or logs.
- **Alternatives considered:** Returning plaintext OTP on `GroupOrder` or `Order` documents.
- **Impact:** Only `GET /api/orders/:id/otp` and `GET /api/groups/:id/otp` (strictly owner/host-authorized) decrypt and return the OTP.
- **Date:** 2026-12-04

## DEC-006
- **Decision:** Support both Restaurant Manager dispatch selection on `Ready for Pickup` and Admin manual assignment/reassignment (`POST /api/admin/orders/:id/assign`), and allow optional SMTP fallback logging in test/dev when SMTP is not configured only if explicitly configured, while returning controlled 503 errors on real SMTP send failure in production.
- **Why:** Matches both `RestaurantManagerPage.tsx` and `AdminDashboardPage.tsx` workflows and PRD §9/§15 SMTP failure rules.
- **Alternatives considered:** Admin-only assignment.
- **Impact:** Smooth partner workflow in both panels; strict `Nodemailer` error handling.
- **Date:** 2026-12-04

## DEC-007
- **Decision:** Enforce OTP policies matching frontend & PRD: 6-digit registration email OTP (10 min expiry, max 3 resends, max 3 verification attempts) and 4-digit delivery OTP (max 3 verification attempts, single-use).
- **Why:** Resolves PRD Open Question 7 identically to `RegisterPage.tsx` and `DeliveryBoyPage.tsx`.
- **Alternatives considered:** Different attempt/expiry constants.
- **Impact:** Configurable via env/constants (`OTP_EXPIRY_SECONDS`, `OTP_MAX_ATTEMPTS`, `OTP_MAX_RESENDS`).
- **Date:** 2026-12-04
