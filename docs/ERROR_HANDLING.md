# ERROR_HANDLING.md — Centralized Error Contract

All error responses use a single centralized Express error handler (`src/middlewares/errorHandler.js`) and `AppError` class (`src/utils/AppError.js`).

## JSON Error Shape

```json
{
  "success": false,
  "message": "Human-readable error summary",
  "code": "MACHINE_READABLE_CODE",
  "errors": []
}
```

## Standard Error Codes & Statuses

- `400` `BAD_REQUEST` / `VALIDATION_ERROR` — Malformed input or schema failure (`errors` contains `{ field, message }`).
- `401` `UNAUTHORIZED` — Missing, expired, or invalid JWT, or invalid login credentials.
- `403` `FORBIDDEN` — Valid JWT but insufficient role, non-owner access, non-follower join, or suspended account.
- `404` `NOT_FOUND` — Entity does not exist.
- `409` `CONFLICT` — Duplicate email, handle, follow, group join, or invalid state/deadline conflict.
- `413` `PAYLOAD_TOO_LARGE` — Upload exceeds 2 MB.
- `422` `UNPROCESSABLE_ENTITY` — Business rule violation (e.g., invalid status transition, unavailable product).
- `429` `TOO_MANY_REQUESTS` — Rate limit or OTP attempt/resend limit exceeded.
- `500` `INTERNAL_SERVER_ERROR` — Unhandled error (stack trace hidden when `NODE_ENV=production`).
- `503` `SERVICE_UNAVAILABLE` — SMTP or database dependency unavailable.
