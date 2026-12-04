# DATABASE.md — Rituals MongoDB Schema Design

All monetary amounts are persisted in **integer paise** (`1 INR = 100 paise`) to eliminate floating-point rounding drift.

## Entities & Schemas

1. **User**
   - `name` (String, required)
   - `handle` (String, required, unique, lowercase `@handle`)
   - `email` (String, required, unique, lowercase)
   - `passwordHash` (String, required, `select: false`)
   - `role` (Enum: `'customer' | 'restaurant' | 'delivery' | 'admin'`, default `'customer'`)
   - `status` (Enum: `'Pending' | 'Verified' | 'Active' | 'Suspended'`, default `'Pending'`)
   - `bio` (String, default `''`)
   - `initials` (String)
   - `emailOtpHash` (String, `select: false`)
   - `emailOtpExpiresAt` (Date, `select: false`)
   - `emailOtpAttempts` (Number, default `0`, `select: false`)
   - `emailOtpResendCount` (Number, default `0`, `select: false`)
   - Indexes: unique `{ email: 1 }`, unique `{ handle: 1 }`, `{ role: 1, status: 1 }`.

2. **FollowRelationship**
   - `followerId` (ObjectId ref `User`, required)
   - `followedId` (ObjectId ref `User`, required)
   - Indexes: unique compound `{ followerId: 1, followedId: 1 }`, `{ followedId: 1 }`.

3. **Restaurant**
   - `name` (String, required, unique)
   - `meetingContext` (String, required)
   - `deliveryFeePaise` (Number, required, min 0)
   - `managerEmail` (String, required, lowercase)
   - `managerId` (ObjectId ref `User`, optional)
   - `active` (Boolean, default `true`)
   - Indexes: unique `{ name: 1 }`, `{ active: 1 }`, `{ managerEmail: 1 }`.

4. **Product**
   - `restaurantId` (ObjectId ref `Restaurant`, required)
   - `storeName` (String, required)
   - `name` (String, required)
   - `pricePaise` (Number, required, min 100)
   - `description` (String, default `''`)
   - `available` (Boolean, default `true`)
   - `imageUrl` (String)
   - `imageAlt` (String)
   - `visualTone` (Enum: `'citrus' | 'berry' | 'tropical' | 'mart'`, optional)
   - Indexes: `{ restaurantId: 1, available: 1 }`, `{ storeName: 1 }`.

5. **Cart**
   - `userId` (ObjectId ref `User`, required, unique)
   - `restaurantId` (ObjectId ref `Restaurant`, optional)
   - `storeName` (String)
   - `items` (`[{ productId, name, pricePaise, qty, storeName }]`)
   - Indexes: unique `{ userId: 1 }`.

6. **GroupOrder**
   - `code` (String, required, unique, e.g. `#GRP-409`)
   - `hostId` (ObjectId ref `User`, required)
   - `hostName`, `hostHandle` (Strings)
   - `restaurantId` (ObjectId ref `Restaurant`, required)
   - `storeName` (String, required)
   - `meetingPoint` (String, required)
   - `deliveryFeePaise` (Number, required)
   - `platformFeeSnapshotPaise` (Number, required)
   - `offlinePaymentMode` (Enum: `'Cash at meeting point' | 'UPI on handoff (Offline)'`)
   - `deadlineAt` (Date, required)
   - `closedAt` (Date)
   - `status` (Enum: `'open' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered'`, default `'open'`)
   - `deliveryOtpHash` (String, `select: false`) — stored securely; raw host OTP stored encrypted or hashed? Wait: host MUST be able to view the 4-digit OTP in-app! So store `deliveryOtpEncrypted` (`select: false`, AES-256-GCM encrypted or separate protected `DeliveryOtpSecret` subdoc with `select: false`) and `deliveryOtpHash` (`select: false`), never included in normal queries!
   - `participantsCount` (Number)
   - Indexes: `{ status: 1, deadlineAt: 1 }`, `{ hostId: 1 }`, unique `{ code: 1 }`.

7. **GroupParticipant**
   - `groupOrderId` (ObjectId ref `GroupOrder`, required)
   - `userId` (ObjectId ref `User`, required)
   - `name`, `handle`, `initials` (Strings)
   - `isHost` (Boolean, default `false`)
   - `joinedAt` (Date, required)
   - `items` (`[{ productId, name, pricePaise, qty }]`)
   - `itemsSubtotalPaise` (Number)
   - `deliverySharePaise` (Number)
   - `totalDuePaise` (Number)
   - Indexes: unique compound `{ groupOrderId: 1, userId: 1 }`, `{ userId: 1 }`.

8. **Order** (Fulfilment & Individual Order)
   - `code` (String, required, unique, e.g. `#ORD-8821` or `#GRP-409`)
   - `isGroup` (Boolean, default `false`)
   - `groupOrderId` (ObjectId ref `GroupOrder`, optional, unique sparse)
   - `customerId` (ObjectId ref `User`, required — host for group)
   - `customerName`, `customerHandle` (Strings)
   - `restaurantId` (ObjectId ref `Restaurant`, required)
   - `storeName` (String, required)
   - `meetingPoint` (String, required)
   - `offlinePaymentMode` (Enum)
   - `items` (`[{ productId, name, pricePaise, qty }]`)
   - `subtotalPaise`, `platformFeeSnapshotPaise`, `deliveryFeePaise`, `totalPaise` (Numbers)
   - `status` (Enum: `'Pending Accept' | 'Preparing' | 'Ready for Pickup' | 'Out for Delivery' | 'Delivered · OTP verified'`)
   - `assignedDeliveryBoyId` (ObjectId ref `User`, optional)
   - `idempotencyKey` (String, sparse unique per customer)
   - `deliveryOtpEncrypted` (String, `select: false`)
   - Indexes: `{ customerId: 1, createdAt: -1 }`, `{ restaurantId: 1, status: 1 }`.

9. **DeliveryAssignment**
   - `code` (String, required, unique, e.g. `#DEL-219`)
   - `orderId` (ObjectId ref `Order`, required, unique)
   - `groupOrderId` (ObjectId ref `GroupOrder`, optional)
   - `referenceCode` (String, required)
   - `restaurantId` (ObjectId ref `Restaurant`, required)
   - `storeName` (String, required)
   - `meetingPoint` (String, required)
   - `hostId` (ObjectId ref `User`, required)
   - `hostName`, `hostHandle` (Strings)
   - `deliveryBoyId` (ObjectId ref `User`, required)
   - `deliveryBoyName` (String, required)
   - `itemsSummary` (`[String]`)
   - `cashToCollectPaise` (Number, required)
   - `otpHash` (String, required, `select: false`)
   - `otpUsed` (Boolean, default `false`)
   - `failedAttempts` (Number, default `0`)
   - `status` (Enum: `'Assigned' | 'Picked Up' | 'Out for Delivery' | 'Delivered · OTP Verified'`)
   - `completedAt` (Date)
   - Indexes: `{ deliveryBoyId: 1, status: 1 }`, unique `{ orderId: 1 }`.

10. **Notification**
    - `recipientId` (ObjectId ref `User`, required)
    - `actorName`, `actorHandle` (Strings)
    - `storeName`, `meetingPoint` (Strings)
    - `groupOrderId` (ObjectId ref `GroupOrder`)
    - `kind` (Enum: `'group_open' | 'order_update'`)
    - `message` (String)
    - `unread` (Boolean, default `true`)
    - Indexes: `{ recipientId: 1, createdAt: -1 }`.

11. **Advertisement**
    - `title`, `subtitle`, `placement`, `activeWindow` (Strings)
    - `imageUrl` (String)
    - `active` (Boolean, default `true`)

12. **AdditionalCharge**
    - `name` (String, unique, e.g. `'Platform Fee'`)
    - `amountPaise` (Number, required, min 0)
    - `active` (Boolean, default `true`)

13. **AuditLog**
    - `actorId` (ObjectId ref `User`, optional)
    - `actor` (String, required)
    - `actorRole` (String, required)
    - `action` (String, required)
    - `target` (String, required)
    - `beforeAfter` (String)
    - `outcome` (Enum: `'success' | 'failure'`, default `'success'`)
    - Indexes: `{ createdAt: -1 }`, `{ actorRole: 1 }`.
