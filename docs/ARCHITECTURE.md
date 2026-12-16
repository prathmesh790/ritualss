# ARCHITECTURE.md — Rituals System Architecture

Derived from `Rituals_Architecture_Diagrams_7b08049e.pdf` (Figures 1–9).

## System Tiers

- **Client Tier (React.js + Vite):** Role-specific panels (`/`, `/register`, `/login`, `/profile`, `/groups`, `/groups/create`, `/orders`, `/restaurant`, `/delivery`, `/admin`) communicating via Fetch API (`REST / JSON`) and `Socket.IO` client.
- **Application Tier (Node.js + Express.js):** Single REST API (`/api`), health check (`/api/health`), centralized security middleware, domain modules, Socket.IO server, and background group-deadline closure worker.
- **Database Tier (MongoDB via Mongoose):** Persists `User`, `FollowRelationship`, `Restaurant`, `Product`, `Cart`, `Order`, `GroupOrder`, `GroupParticipant`, `DeliveryAssignment`, `Notification`, `Advertisement`, `AdditionalCharge`, `AuditLog`.
- **External & Local Infrastructure:**
  - **Nodemailer / SMTP:** Sends registration verification email OTPs.
  - **Local Filesystem (`uploads/`):** Stores Multer-validated product and advertisement images.
  - **Configuration (`.env` / `.env.example`):** Single backend config source.

## Request Flow

```text
React Client
   ↓  REST / JSON (Fetch API) or WebSocket (Socket.IO)
Express Route (/api/...)
   ↓
Security & Validation Middlewares (Helmet, CORS, Rate Limit, JWT Auth, Role/Ownership, Zod/Multer)
   ↓
Controller (HTTP req/res mapping)
   ↓
Service (Business rules, transactions/atomic checks, integer-paise split, audit & Socket.IO emit)
   ↓
Repository (Mongoose queries & persistence)
   ↓
MongoDB
```

## Real-Time Flow (Socket.IO)

1. Client connects with JWT in `socket.handshake.auth.token`.
2. Server verifies JWT and joins socket to user-scoped room `user:<userId>` (and role/store rooms where applicable).
3. On group creation: backend resolves host's followers from `FollowRelationship`, persists `Notification` records for all followers (supports offline users), and emits `group:created` strictly to `user:<followerId>` rooms.
4. On participant join/update/leave/closure or delivery completion: backend emits `group:updated` / `order:updated` to relevant participant rooms.

## Authoritative Group Deadline Closure

- Deadlines are stored as server UTC timestamps (`deadlineAt`).
- Every join/edit/leave query enforces `status === 'open'` and `deadlineAt > new Date()` atomically on MongoDB.
- A periodic backend worker (and lazy evaluation on group read) closes expired `open` groups, computes the integer-paise delivery fee split, freezes participants, creates the kitchen-ready fulfilment `Order` (`Pending Accept`), and notifies participants.
