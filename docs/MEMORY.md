# PROJECT MEMORY

## Current State
- Backend status: Complete and verified (`17/17` unit & integration tests passing, `seed.js` & `server.js` `/api/health` verified).
- Frontend status: Wired to backend REST `/api` and Socket.IO via `src/store/apiClient.ts` + `src/store/RitualsContext.tsx`; `tsc --noEmit` and `vite build` pass.
- Current phase: Ready for git push, Vercel + Render deploy, and Atlas seeding.

## Completed
- `/docs` context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `TODO.md`, `CHANGELOG.md`).
- Core config (`env.js` supporting `https://ritualss.vercel.app`, Vercel previews, and localhost dev origins via `corsOriginValidator`), DB connection, logger with secret redaction, `AppError` + centralized `errorHandler`, JWT `authenticate` + `authorizeRoles`, Zod `validate`, Multer v2 image upload (`JPG`/`PNG`/`WEBP`, <= 2 MB), Nodemailer SMTP integration, Socket.IO user-room server.
- All 13 Mongoose models (`User`, `FollowRelationship`, `Restaurant`, `Product`, `Cart`, `GroupOrder`, `GroupParticipant`, `Order`, `DeliveryAssignment`, `Notification`, `Advertisement`, `AdditionalCharge`, `AuditLog`).
- Auth & Email OTP, Users & Follow system, Catalogue/Cart/Ads/Charges, Individual & Group Orders + deterministic integer-paise fee split + background deadline worker, Notifications, Restaurant Manager CRUD & order workflow, Delivery Boy sequential workflow & host-only OTP verification, Admin management & audit logs, `seed.js`, and `backend/README.md`.
- Tests: `feeSplit.test.js`, `otpCrypto.test.js`, `appRoutes.test.js`, `auth.test.js`, `ordersAndGroups.test.js`, `fulfilmentAndAdmin.test.js` (`17/17` passing).

## In Progress
- None.

## Important Decisions
- `DEC-001`: Standalone `backend/` ESM package separate from root Vite frontend.
- `DEC-002`: REST routes mounted under `/api` with `/api/health` (PRD Appendix A.1 & Fig. 1).
- `DEC-003`: All currency in integer paise (`1 INR = 100 paise`); deterministic `+1p` remainder allocation by `(joinedAt ASC, userId ASC)`.
- `DEC-004`: Group join restricted to host's followers; non-host participants can leave before deadline.
- `DEC-005`: Delivery OTP encrypted via AES-256-GCM (`select: false`) for host-only retrieval and hashed via HMAC-SHA256 for delivery boy verification.
- `DEC-006`: Supports both Restaurant Manager driver selection on `Ready for Pickup` and Admin manual assignment/reassignment.
- `DEC-007`: Email OTP = 6 digits (10m expiry, 3 resends, 3 attempts); Delivery OTP = 4 digits (3 attempts, single-use).

## Important Constraints
- No online payment gateway (offline modes only: `Cash at meeting point`, `UPI on handoff (Offline)`).
- No Maps/GPS/2dsphere; follower-only group notifications.
- Single `backend/.env` + `backend/.env.example` with no committed secrets; never expose passwords/OTPs in logs or general responses.

## Known Issues
- None. (Local `mongod` and SMTP credentials must be configured in `backend/.env` before running `npm run dev` / `npm run seed` outside the test runner.)

## Next Actions
- Configure `backend/.env` from `backend/.env.example` with local MongoDB URI and SMTP credentials, then run `npm run seed` and `npm run dev`.
- Optionally wire `src/store/RitualsContext.tsx` to call the `/api` REST & Socket.IO endpoints.

## Important Files
- `backend/src/app.js` — Express app (`trust proxy` enabled for Render/reverse proxies), Helmet/CORS, `/uploads`, `/api` routes, centralized error handler.
- `backend/src/server.js` — HTTP + Socket.IO + group deadline worker bootstrap.
- `backend/src/services/groupOrderService.js` — Group lifecycle, follower notifications, atomic deadline closure, fee split.
- `backend/src/services/deliveryService.js` — Scoped delivery assignments, sequential transitions, host OTP verification.
- `backend/src/scripts/seed.js` — Idempotent local demo data & account provisioning.
- `backend/README.md` — Operations, local URLs, env setup, and API/Socket.IO handoff.
