# VALIDATION.md — Input & Business Validation Rules

All untrusted inputs (`req.body`, `req.query`, `req.params`) are validated with Zod schemas via `validate(schema)` middleware before reaching controllers.

- **Auth:**
  - `name`: trimmed string, 2–80 chars.
  - `handle`: 3–30 chars, alphanumeric + `_`, normalized with leading `@` and lowercase.
  - `email`: valid email format, lowercased.
  - `password`: string, 6–128 chars.
  - `otp` (registration): exactly 6 numeric digits.
- **Profile:** `name` (2–80 chars), `bio` (0–200 chars). Immutable fields (`role`, `email`, `handle`, `status`) stripped/ignored.
- **Cart & Orders:**
  - `qty`: positive integer (`>= 1`, `<= 50`), or `0` on `PATCH` to remove.
  - `meetingPoint`: trimmed non-empty string, 3–120 chars.
  - `offlinePaymentMode`: enum `['Cash at meeting point', 'UPI on handoff (Offline)']`.
- **Group Orders:**
  - `windowMinutes`: integer `1` to `240`.
  - `storeId` / `storeName`: must reference an active restaurant.
  - `items`: array of `{ productId, qty }` with positive integer `qty`.
- **Restaurant Products:**
  - `name`: 2–100 chars; `priceInr`: finite number `> 0`; `description`: 0–300 chars; `available`: boolean.
  - Image upload: `image/jpeg | image/png | image/webp`, max `2 * 1024 * 1024` bytes.
- **Delivery:**
  - `status`: `'Picked Up' | 'Out for Delivery'` (strict sequential transitions).
  - `otp`: exactly 4 numeric digits.
- **Admin:**
  - `deliveryFeeInr`: finite number `>= 0`.
  - `amountInr` (AdditionalCharge): finite number `>= 0`.
  - `role`: enum `['customer', 'restaurant', 'delivery', 'admin']`.
