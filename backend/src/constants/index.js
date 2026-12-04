export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  RESTAURANT: 'restaurant',
  DELIVERY: 'delivery',
  ADMIN: 'admin',
});

export const ALL_ROLES = Object.freeze(Object.values(ROLES));

export const ACCOUNT_STATUS = Object.freeze({
  PENDING: 'Pending',
  VERIFIED: 'Verified',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
});

export const OFFLINE_PAYMENT_MODES = Object.freeze([
  'Cash at meeting point',
  'UPI on handoff (Offline)',
]);

export const GROUP_ORDER_STATUS = Object.freeze({
  OPEN: 'open',
  PREPARING: 'preparing',
  READY: 'ready',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DELIVERED: 'delivered',
});

export const ORDER_STATUS = Object.freeze({
  PENDING_ACCEPT: 'Pending Accept',
  PREPARING: 'Preparing',
  READY_FOR_PICKUP: 'Ready for Pickup',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered · OTP verified',
});

export const DELIVERY_STATUS = Object.freeze({
  ASSIGNED: 'Assigned',
  PICKED_UP: 'Picked Up',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered · OTP Verified',
});

export const DELIVERY_TRANSITIONS = Object.freeze({
  [DELIVERY_STATUS.ASSIGNED]: [DELIVERY_STATUS.PICKED_UP],
  [DELIVERY_STATUS.PICKED_UP]: [DELIVERY_STATUS.OUT_FOR_DELIVERY],
  [DELIVERY_STATUS.OUT_FOR_DELIVERY]: [],
  [DELIVERY_STATUS.DELIVERED]: [],
});

export const RESTAURANT_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING_ACCEPT]: [ORDER_STATUS.PREPARING],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.READY_FOR_PICKUP],
  [ORDER_STATUS.READY_FOR_PICKUP]: [],
});

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
