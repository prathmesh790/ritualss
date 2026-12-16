# Rituals Backend (`rituals-backend`)

Express.js + MongoDB + Socket.IO backend for the **Rituals** Nearby Group Shopping Platform.

## Tech Stack

- **Runtime:** Node.js (ESM)
- **Framework:** Express.js (`^4.21.2`)
- **Database:** MongoDB via Mongoose (`^8.9.5`)
- **Real-Time:** Socket.IO (`^4.8.1`)
- **Auth & Security:** JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, Zod validation
- **Email & Uploads:** Nodemailer (SMTP OTP), Multer (`^2.0.0`, local `uploads/`)

## Prerequisites

- Node.js `>= 20`
- Local or Atlas MongoDB instance (`MONGODB_URI`)
- SMTP credentials for registration email OTPs

## Local Installation & Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` with your local `MONGODB_URI`, strong `JWT_SECRET` / `OTP_ENCRYPTION_KEY`, and SMTP credentials. Never commit `.env`.

### Environment Variables (`.env.example`)

| Variable | Purpose |
|---|---|
| `PORT` | HTTP/Socket.IO port (default `5000`) |
| `NODE_ENV` | `development` / `production` / `test` |
| `MONGODB_URI` | MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/rituals`) |
| `JWT_SECRET` | Secret for signing JWTs (min 16 chars, 32+ recommended) |
| `JWT_EXPIRES_IN` | JWT TTL (default `1d`) |
| `OTP_ENCRYPTION_KEY` | Secret for AES-256-GCM host-only delivery OTP storage |
| `FRONTEND_URL` | Allowed CORS origin (e.g. `http://localhost:5173`) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Nodemailer SMTP settings |
| `EMAIL_FROM` | Sender header for registration OTP emails |
| `UPLOAD_DIR` | Local Multer upload directory (default `uploads`) |
| `OTP_EXPIRY_SECONDS`, `OTP_MAX_ATTEMPTS`, `OTP_MAX_RESENDS` | Registration & delivery OTP policies |
| `GROUP_CLOSURE_INTERVAL_MS` | Interval for server-authoritative group deadline closure |

## Local URLs (PRD Appendix A.1)

- **Backend API Base:** `http://localhost:5000/api`
- **Health Check:** `http://localhost:5000/api/health`
- **Uploaded Images:** `http://localhost:5000/uploads/<filename>`
- **Frontend Origin:** `http://localhost:5173`
  - Customer Home: `http://localhost:5173/`
  - Registration: `http://localhost:5173/register`
  - Login: `http://localhost:5173/login`
  - Profile & Following: `http://localhost:5173/profile`
  - Group Orders: `http://localhost:5173/groups`
  - Restaurant Manager Panel: `http://localhost:5173/restaurant`
  - Delivery Boy Panel: `http://localhost:5173/delivery`
  - Admin Dashboard: `http://localhost:5173/admin`

## Running & Seeding Demo Data

```bash
# Provision demo accounts, restaurants, products, ads, and platform fee
# Optionally set SEED_DEMO_PASSWORD in .env or environment before running:
npm run seed

# Start development server
npm run dev

# Start production server
npm start
```

Provisioned demo identifiers (generated password printed once during `npm run seed`):
- Admin: `admin@rituals.local`
- Restaurant Manager (`Canteen Express`): `manager@rituals.local`
- Delivery Boy: `delivery@rituals.local`
- Customer / Host: `customer@rituals.local`

To reset demo data safely in local development, drop the local dev MongoDB database (`rituals`), clear `backend/uploads/*` (preserving `.gitkeep`), and re-run `npm run seed`.

## Implemented API Route Groups

- `/api/health` — Database & service health check
- `/api/auth` — `POST /register`, `/verify-otp`, `/resend-otp`, `/login`
- `/api/users` — `GET/PATCH /me`, `GET /lookup`, `GET /following`, `POST/DELETE /:handle/follow`
- `/api` — `GET /restaurants`, `/products`, `/products/:id`, `/ads/active`, `/charges/active`
- `/api/cart` — `GET/PUT/DELETE /`, `POST /items`, `PATCH /items/:productId`
- `/api/orders` — `POST /`, `GET /history`, `GET /:id/otp` (owner-only)
- `/api/groups` — `GET/POST /`, `GET /:id`, `GET /:id/otp` (host-only), `POST /:id/join`, `PUT /:id/items`, `DELETE /:id/leave`, `POST /:id/close`
- `/api/notifications` — `GET /`, `PATCH /read-all`, `PATCH /:id/read`
- `/api/restaurant` — `GET /profile`, `GET/POST /products`, `PATCH /products/:id`, `GET /orders`, `PATCH /orders/:id/status`
- `/api/delivery` — `GET /assignments`, `PATCH /assignments/:id/status`, `POST /assignments/:id/verify-otp`
- `/api/admin` — `GET /overview`, `/users`, `/restaurants`, `/delivery-staff`, `/ads`, `/charges`, `/audit-logs`, plus `POST`/`PATCH`/`PUT` management & dispatch endpoints

## Socket.IO Events

Authenticate handshake via `auth: { token: '<jwt>' }`.
- `group:created` — Emitted exclusively to host's followers' `user:<id>` rooms.
- `group:updated` — Emitted to group participants when members join/update/leave or group closes.
- `order:updated` — Emitted to order owner / group participants on status transitions and OTP verification.
- `delivery:assigned` — Emitted to the assigned delivery boy's `user:<id>` room.

## Testing

```bash
npm test
```

See `/docs/API_CONTRACT.md` and `/docs/TESTING.md` for full contract and test documentation.
