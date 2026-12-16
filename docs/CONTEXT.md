# CONTEXT.md — Rituals

- **Project name:** Rituals (Nearby Group Shopping Platform)
- **Project purpose:** College-focused web platform enabling individual purchases and follower-based group orders from campus stores/restaurants, with shared delivery charges (integer-paise deterministic split) and common-point OTP-verified handoff.
- **Target users:**
  - `customer` (Customer / Host / Follower)
  - `restaurant` (Restaurant Manager)
  - `delivery` (Delivery Boy)
  - `admin` (Platform Admin)
- **Core modules:**
  1. Identity & Access (Registration, Email OTP, JWT Login, Roles, Profile, Follow/Unfollow)
  2. Catalogue & Cart (Active Restaurants, Products, Product Details, Cart)
  3. Orders & Group Orders (Individual Checkout, Group Creation, Follower Notifications, Join/Leave/Items, Backend Deadline Closure, Fee Split)
  4. Fulfilment & Delivery (Restaurant Order Queue, Product CRUD + Multer Image Upload, Delivery Assignments, Sequential Statuses, Host-only Delivery OTP Verification)
  5. Platform & Admin (User/Restaurant/Delivery Management, Advertisements + Image Upload, Snapshotted Additional Charges, Audit Logs, Real-time Socket.IO)
- **Technology stack:** Node.js, Express.js, MongoDB + Mongoose, Socket.IO, JWT (`jsonwebtoken`), `bcryptjs`, Nodemailer (SMTP), Multer (local `uploads/`), Zod validation.
- **Backend architecture:** Layered Express API (`routes -> middlewares -> controllers -> services -> repositories -> models`) + Socket.IO server + background deadline-closure worker.
- **Database:** MongoDB (Mongoose ODMs), all monetary values stored in integer paise.
- **Authentication strategy:** Stateless JWT Bearer tokens (`Authorization: Bearer <token>`) with bcrypt password hashing and 6-digit time/attempt-limited email registration OTP.
- **Authorization strategy:** Server-side RBAC (`customer`, `restaurant`, `delivery`, `admin`) + strict resource ownership/assignment checks + host-only delivery OTP privacy.
- **Important integrations:** SMTP via Nodemailer (registration OTP), Socket.IO (real-time follower alerts & order updates), Multer local filesystem (`uploads/`).
- **Current implementation status:** Complete backend implemented in `backend/` with `17/17` unit & integration tests passing, `seed.js`, and `backend/README.md`.
- **Current development phase:** MVP (P0) + P1 backend complete; ready for local `.env` provisioning and frontend wiring.
- **Important constraints:**
  - No online payment gateway in MVP (offline modes only: `Cash at meeting point`, `UPI on handoff (Offline)`).
  - No Maps/GPS/2dsphere radius queries; notifications go only to host's followers.
  - Single `.env` file and `.env.example` with no committed secrets.
  - Keep existing frontend structure intact; API routes under `/api` (with `/api/health`).
