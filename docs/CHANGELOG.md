# CHANGELOG.md

[2026-12-04]
Added:
- Initialized `/docs` persistent AI context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `TODO.md`, `MEMORY.md`).
- Implemented complete `backend/` Express + Mongoose + Socket.IO server:
  - Config (`env.js`, `database.js`, `logger.js` with secret redaction), `AppError`, centralized `errorHandler`, `authenticate`/`authorizeRoles`, Zod `validate`, rate limiters, Multer v2 image uploads (`uploads/`), Nodemailer SMTP transport, Socket.IO user-room server, and group deadline closure worker.
  - All 13 Mongoose schemas with integer-paise currency storage and `select: false` secret protection.
  - Repositories, services, controllers, validators, and routes for Auth/OTP, Users/Follows, Catalogue/Ads/Charges, Cart, Individual & Group Orders, Notifications, Restaurant Fulfilment, Delivery OTP Verification, and Admin + Audit Logs.
  - Seed script (`src/scripts/seed.js`), `backend/.env.example`, `backend/README.md`, and unit + integration test suites (`17/17` passing).
- Added `build` script to `backend/package.json` and `trust proxy` setting to `backend/src/app.js` for Render deployment compatibility.
- Connected React frontend (`src/store/apiClient.ts`, `src/store/RitualsContext.tsx`, auth/customer/partner/admin pages) to backend `/api` + Socket.IO and added `vercel.json` SPA rewrites.
- Updated CORS configuration (`env.js`, `app.js`, `socket.js`) to allow `https://ritualss.vercel.app`, Vercel preview URLs (`https://ritualss-*.vercel.app`), and localhost dev origins.
