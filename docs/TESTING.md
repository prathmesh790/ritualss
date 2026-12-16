# TESTING.md — Rituals Backend Testing Strategy

Uses Node.js built-in test runner (`node --test`), `supertest` for HTTP API integration tests, and `mongodb-memory-server` (or configured test `MONGODB_URI`) for isolated DB runs without requiring an external MongoDB daemon.

## Priority Test Suites

1. **Unit Tests (`tests/unit/`):**
   - `feeSplit.test.js`: Even splits, uneven splits (`5000p / 3`, `4000p / 3`, `100p / 7`), `count = 1`, exact sum invariant, deterministic `(joinedAt, userId)` ordering.
   - `otpCrypto.test.js`: Encryption/decryption round-trip, hashing verification, invalid input safety.
2. **Integration Tests (`tests/integration/`):**
   - `auth.test.js`: Registration, duplicate email/handle rejection, SMTP send, OTP verification, expired/wrong/max-attempt OTP, resend limit, login JWT, suspended account rejection.
   - `socialAndCatalogue.test.js`: Exact handle lookup privacy (no email exposed), self-follow rejection, duplicate follow idempotency, active store/product filtering, cart validation.
   - `ordersAndGroups.test.js`: Individual checkout + fee snapshot + idempotency; group creation + follower-only notification; non-follower join rejection; atomic deadline enforcement & concurrent/late join rejection; leave group fee recalculation; host-only OTP visibility (`NFR-PRIV-02`).
   - `fulfilmentAndAdmin.test.js`: Restaurant product scoping + Multer upload type/size rejection; sequential delivery status transitions; unassigned driver OTP rejection; wrong OTP throttling & single-use OTP enforcement; admin RBAC enforcement + audit logs + charge snapshotting.
