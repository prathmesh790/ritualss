# DEPLOYMENT.md — Environment & Operations

## Environment Variables (`backend/.env.example`)

- `PORT=5000`
- `NODE_ENV=development`
- `MONGODB_URI=mongodb://127.0.0.1:27017/rituals`
- `JWT_SECRET=...` (long random secret, min 32 chars)
- `JWT_EXPIRES_IN=1d`
- `OTP_ENCRYPTION_KEY=...` (32+ char secret for AES-256-GCM host OTP storage)
- `FRONTEND_URL=http://localhost:5173`
- `SMTP_HOST=...`
- `SMTP_PORT=587`
- `SMTP_SECURE=false`
- `SMTP_USER=...`
- `SMTP_PASS=...`
- `EMAIL_FROM=Rituals <no-reply@example.test>`
- `UPLOAD_DIR=uploads`
- `OTP_EXPIRY_SECONDS=600`
- `OTP_MAX_ATTEMPTS=3`
- `OTP_MAX_RESENDS=3`

## Local Commands

- `cd backend && npm install`
- `cp .env.example .env` (and configure values)
- `npm run seed` — Seeds demo restaurants, products, accounts (local demo passwords), ads, and platform fee.
- `npm run dev` — Starts Express + Socket.IO server with watch mode on `PORT`.
- `npm start` — Production start.
- `npm test` — Runs unit and integration test suites.

## Health & Monitoring

- `GET /api/health` returns database connectivity, uptime, and timestamp.
- Structured JSON logging via `src/config/logger.js` with sensitive field redaction (`password`, `token`, `otp`, `secret`).
