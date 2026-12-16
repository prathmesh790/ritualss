export type UserRole = 'customer' | 'restaurant' | 'delivery' | 'admin';

export type StoreName = string;

export type AppRoute =
  | 'customer-home'
  | 'group-detail'
  | 'group-create'
  | 'order-history'
  | 'following'
  | 'login'
  | 'register'
  | 'restaurant'
  | 'delivery'
  | 'admin'
  | 'not-found';

export type OfflinePaymentMode = 'Cash at meeting point' | 'UPI on handoff (Offline)';

export interface RestaurantRecord {
  id: string;
  name: string;
  meetingContext: string;
  deliveryFee: number;
  managerEmail: string;
  active: boolean;
}

export interface Product {
  id: string;
  store: StoreName;
  name: string;
  price: number;
  description: string;
  available: boolean;
  imageUrl?: string;
  imageAlt?: string;
  visualTone?: 'citrus' | 'berry' | 'tropical' | 'mart';
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  store: StoreName;
}

export interface GroupParticipantItem {
  productId?: string;
  name: string;
  qty: number;
  price: number;
}

export interface GroupParticipant {
  userId?: string;
  name: string;
  handle: string;
  initials: string;
  isHost: boolean;
  joinedAtLabel: string;
  joinedAtMs: number;
  items: GroupParticipantItem[];
}

export type GroupOrderStatus = 'open' | 'preparing' | 'ready' | 'out_for_delivery' | 'delivered';

export interface GroupOrder {
  id: string;
  code: string;
  store: StoreName;
  hostName: string;
  hostHandle: string;
  meetingPoint: string;
  deliveryFee: number;
  platformFeeSnapshot: number;
  offlinePaymentMode: OfflinePaymentMode;
  deadlineAt: number; // epoch ms
  closesAtLabel: string;
  closedAtLabel?: string;
  status: GroupOrderStatus;
  otp: string;
  participants: GroupParticipant[];
}

export interface IndividualOrder {
  id: string;
  code: string;
  store: StoreName;
  customerName: string;
  customerHandle: string;
  meetingPoint: string;
  offlinePaymentMode: OfflinePaymentMode;
  items: GroupParticipantItem[];
  subtotal: number;
  platformFee: number;
  deliveryFee: number;
  total: number;
  status: 'Pending Accept' | 'Preparing' | 'Ready for Pickup' | 'Out for Delivery' | 'Delivered · OTP verified';
  createdAtLabel: string;
  otp: string;
}

export interface CampusUser {
  name: string;
  handle: string;
  initials: string;
  email: string;
  bio?: string;
  isFollowing: boolean;
  note?: string;
}

export interface NotificationItem {
  id: string;
  hostName: string;
  hostHandle: string;
  store: StoreName;
  meetingPoint: string;
  groupId: string;
  timeAgo: string;
  unread: boolean;
  kind?: 'group_open' | 'order_update';
  customMessage?: string;
}

export type RestaurantOrderStatus = 'Pending Accept' | 'Preparing' | 'Ready for Pickup';

export interface RestaurantIncomingOrder {
  id: string;
  label: string;
  isGroup: boolean;
  groupId?: string;
  customerOrHostName: string;
  customerOrHostHandle: string;
  meetingPoint: string;
  store: StoreName;
  items: { name: string; qty: number }[];
  total: number;
  status: RestaurantOrderStatus;
  assignedDeliveryBoyId?: string;
  otp: string;
}

export type DeliveryStatus = 'Assigned' | 'Picked Up' | 'Out for Delivery' | 'Delivered · OTP Verified';

export interface DeliveryAssignment {
  id: string;
  code: string;
  referenceCode: string;
  store: StoreName;
  meetingPoint: string;
  hostName: string;
  hostHandle: string;
  deliveryBoyId: string;
  deliveryBoyName: string;
  itemsSummary: string[];
  cashToCollect: number;
  otp: string;
  failedAttempts: number;
  status: DeliveryStatus;
  completedAtLabel?: string;
}

export interface DeliveryStaff {
  id: string;
  name: string;
  email: string;
  handle: string;
  active: boolean;
}

export interface CampusAd {
  id: string;
  title: string;
  placement: string;
  activeWindow: string;
  active: boolean;
  subtitle: string;
  imageUrl?: string;
}

export interface ManagedAccount {
  id: string;
  name: string;
  identifier: string;
  email: string;
  role: 'Customer' | 'Restaurant Manager' | 'Delivery Boy' | 'Admin';
  status: 'Verified' | 'Active' | 'Suspended';
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  actorRole: UserRole;
  action: string;
  target: string;
  beforeAfter?: string;
  timestamp: string;
}

export interface CurrentSession {
  id?: string;
  role: UserRole;
  name: string;
  handle: string;
  email: string;
  bio: string;
  initials: string;
  authenticated?: boolean;
}
