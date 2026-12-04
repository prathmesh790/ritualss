# BUSINESS_RULES.md — Rituals Business Rules

Enforced strictly on the backend regardless of client state.

- **BR-01:** A group order belongs to one host and one selected active restaurant/store.
- **BR-02:** Only followers of the host receive group-created notifications (`Notification` + Socket.IO) and are eligible to join.
- **BR-03:** Joining, adding/updating participant items, or leaving a group is permitted ONLY while `group.status === 'open'` and `serverNow < group.deadlineAt` (atomic backend check).
- **BR-04:** The host is included as a fee-sharing participant in their group order (with at least 1 valid item).
- **BR-05:** All group items are delivered to one common campus meeting point.
- **BR-06:** Delivery charge (integer paise) is split equally across participants; `base = floor(total / n)`, `remainder = total % n`, and the first `remainder` participants ordered stably by `(joinedAt ASC, userId ASC)` receive `+1` paise so `sum(shares) === total`.
- **BR-07:** A delivery is complete only after the assigned delivery boy submits the exact 4-digit host OTP (max 3 attempts; single-use; out-of-sequence status transitions rejected).
- **BR-08:** No online payment gateway is integrated; orders only record offline mode (`Cash at meeting point` or `UPI on handoff (Offline)`).
- **BR-09:** The delivery OTP is private to the host/order owner; non-host participants, restaurant managers, and general list endpoints never receive it.
- **BR-10:** Admin-configured additional charges (`AdditionalCharge`) and store delivery fees are snapshotted onto `Order` and `GroupOrder` at creation/confirmation so later admin edits never alter existing orders.
- **BR-11:** Self-follow and duplicate follow relationships are rejected; suspended users cannot log in or perform protected mutations.
- **BR-12:** Unavailable products (`available === false`) or inactive restaurants (`active === false`) cannot be added to cart or checked out.
- **BR-13:** Restaurant managers may only view/manage products and orders belonging to their assigned restaurant.
- **BR-14:** Delivery boys may only view and mutate assignments assigned to their own `deliveryBoyId`.
