# PROJECT MEMORY

## Current State
- Backend status: All core modules, models, repositories, services, controllers, routes, Socket.IO, deadline worker, seed script, and test suites implemented in `backend/`.
- Current module: Final verification & integration testing.
- Current phase: Phase 0 / 1 / 1B / P1 backend complete; running full test suite and verifying live server + frontend API compatibility.

## Completed
- `/docs` context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `TODO.md`, `CHANGELOG.md`).
- Core config (`env.js` supporting multi-origin `FRONTEND_URL` for Vite 5173/3000), DB connection, structured logger with secret redaction, `AppError` + centralized `errorHandler`, JWT `authenticate` + `authorizeRoles`, Zod `validate`, Multer v2 image upload (`JPG`/`PNG`/`WEBP`, <= 2 MB), Nodemailer SMTP integration, Socket.IO user-room server.
- All 13 Mongoose models with integer-paise fields and `select: false` secrets.
- Auth & Email OTP, Users & Follow system, Catalogue/Cart/Ads/Charges, Individual & Group Orders + deterministic integer-paise fee split + background deadline worker, Notifications, Restaurant Manager CRUD & order workflow, Delivery Boy sequential workflow & host-only OTP verification, Admin management & audit logs, `seed.js`, and `backend/README.md`.
- Unit & app-layer tests (`feeSplit.test.js`, `otpCrypto.test.js`, `appRoutes.test.js`: 11/11 passing).

## In Progress
- Caching `mongodb-memory-server` 7.0.24 binary in `backend/.cache/mongodb-binaries` to execute full integration test suites against real MongoDB.

## Important Decisions
- `DEC-001`: Standalone `backend/` ESM package separate from root Vite frontend.
- `DEC-002`: REST routes mounted under `/api` with `/api/health` (PRD Appendix A.1 & Fig. 1).
- `DEC-003`: All currency in integer paise (`1 INR = 100 paise`); deterministic `+1p` remainder allocation by `(joinedAt ASC, userId ASC)`.
- `DEC-004`: Group join restricted to host's followers; non-host participants can leave before deadline.
- `DEC-005`: Delivery OTP encrypted via AES-256-GCM (`select: false`) for host-only retrieval and hashed via HMAC-SHA256 for delivery boy verification.

## Important Constraints
- No online payment gateway (offline modes only: `Cash at meeting point`, `UPI on handoff (Offline)`).
- No Maps/GPS/2dsphere; follower-only group notifications.
- Single `.env` + `.env.example` with no committed secrets; never expose passwords/OTPs in logs or general responses.

## Known Issues
- Integration tests require `mongodb-memory-server` binary cached locally (first-time download requires network access).

## Next Actions
- Cache `mongodb-memory-server` binary inside workspace (`backend/.cache/mongodb-binaries`) and run full test suite.
- Verify backend server startup, `/api/health`, and auth/API checks.
- Mark completed items in `TODO.md`, `REQUIREMENTS.md`, `CHANGELOG.md`, and `MEMORY.md`.

## Important Files
- `backend/src/app.js` — Express app, Helmet/CORS, `/uploads`, `/api` routes, centralized error handler.
- `backend/src/server.js` — HTTP + Socket.IO + group deadline worker bootstrap.
- `backend/src/services/groupOrderService.js` — Group lifecycle, follower notifications, atomic deadline closure, fee split.
- `backend/src/services/deliveryService.js` — Scoped delivery assignments, sequential transitions, host OTP verification.
- `backend/src/scripts/seed.js` — Idempotent local demo data & account provisioning.
