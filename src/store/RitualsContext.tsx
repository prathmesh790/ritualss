import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  AppRoute,
  AuditLogEntry,
  CampusAd,
  CampusUser,
  CartItem,
  CurrentSession,
  DeliveryAssignment,
  DeliveryStaff,
  DeliveryStatus,
  GroupOrder,
  GroupParticipantItem,
  IndividualOrder,
  ManagedAccount,
  NotificationItem,
  OfflinePaymentMode,
  Product,
  RestaurantIncomingOrder,
  RestaurantRecord,
  StoreName,
  UserRole,
} from '../types';
import { API_ORIGIN, ApiError, apiRequest, getAuthToken, setAuthToken } from './apiClient';

export interface HistoricalGroupRun {
  id: string;
  code: string;
  store: StoreName;
  summary: string;
  totalPaid: number;
  dateLabel: string;
  statusLabel: string;
  status: string;
  isHost: boolean;
  meetingPoint: string;
  offlinePaymentMode: OfflinePaymentMode;
  participantCount: number;
  deliveryFee: number;
  myDeliveryShare: number;
  platformFeeSnapshot: number;
  myItems: GroupParticipantItem[];
  reorderItems: CartItem[];
}

interface BackendState {
  session: CurrentSession;
  authReady: boolean;
  sessionVerifyFailed: boolean;
  loadingData: boolean;
  apiError: string | null;
  route: AppRoute;
  activeStore: StoreName;
  activeGroupId: string;
  restaurants: RestaurantRecord[];
  deliveryStaff: DeliveryStaff[];
  products: Product[];
  cart: CartItem[];
  campusUsers: CampusUser[];
  followersCount: number;
  followingCount: number;
  groupOrders: GroupOrder[];
  historicalGroupRuns: HistoricalGroupRun[];
  individualOrders: IndividualOrder[];
  notifications: NotificationItem[];
  restaurantOrders: RestaurantIncomingOrder[];
  assignedRestaurant: RestaurantRecord | null;
  deliveryAssignments: DeliveryAssignment[];
  platformFee: number;
  ads: CampusAd[];
  accounts: ManagedAccount[];
  auditLogs: AuditLogEntry[];
}

export const ROUTE_TO_PATH: Record<Exclude<AppRoute, 'not-found'>, string> = {
  'customer-home': '/',
  register: '/register',
  login: '/login',
  following: '/profile',
  'group-detail': '/groups',
  'group-create': '/groups/create',
  'order-history': '/orders',
  admin: '/admin',
  restaurant: '/restaurant',
  delivery: '/delivery',
};

export const ROLE_HOME_ROUTE: Record<UserRole, AppRoute> = {
  customer: 'customer-home',
  restaurant: 'restaurant',
  delivery: 'delivery',
  admin: 'admin',
};

export const ROUTE_ALLOWED_ROLES: Partial<Record<AppRoute, UserRole[]>> = {
  'customer-home': ['customer'],
  'group-detail': ['customer'],
  'group-create': ['customer'],
  'order-history': ['customer'],
  following: ['customer'],
  restaurant: ['restaurant'],
  delivery: ['delivery'],
  admin: ['admin'],
};

const GUEST_CART_STORAGE_KEY = 'rituals_guest_cart';

function loadGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveGuestCart(items: CartItem[]) {
  try {
    if (items.length === 0) {
      localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    } else {
      localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage errors
  }
}

export function parseRouteLocation(pathname: string): { route: AppRoute; groupId?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/following') {
    return { route: 'following' };
  }
  const exactMatch = (Object.entries(ROUTE_TO_PATH) as [Exclude<AppRoute, 'not-found'>, string][]).find(
    ([, p]) => p === clean
  );
  if (exactMatch) {
    return { route: exactMatch[0] };
  }
  const groupMatch = /^\/groups\/([^/]+)$/.exec(clean);
  if (groupMatch) {
    let groupId = groupMatch[1];
    try {
      groupId = decodeURIComponent(groupId);
    } catch {
      // Keep raw segment if malformed percent-encoding
    }
    return { route: 'group-detail', groupId };
  }
  return { route: 'not-found' };
}

export function routeToPath(route: AppRoute, options?: { groupId?: string }): string {
  if (route === 'group-detail' && options?.groupId) {
    return `/groups/${encodeURIComponent(options.groupId)}`;
  }
  if (route === 'not-found') {
    return typeof window !== 'undefined' ? window.location.pathname : '/';
  }
  return ROUTE_TO_PATH[route] ?? '/';
}

export function pathToRoute(pathname: string): AppRoute {
  return parseRouteLocation(pathname).route;
}

const GUEST_SESSION: CurrentSession = {
  role: 'customer',
  name: 'Guest',
  handle: '@guest',
  email: '',
  bio: '',
  initials: 'GU',
  authenticated: false,
};

function formatTimeAgo(dateStr?: string | number): string {
  if (!dateStr) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatClockLabel(dateInput?: string | number | null): string {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function mapGroupDto(g: any): GroupOrder {
  const deadlineAt = Number(g.deadlineAt || Date.now());
  return {
    id: g.id,
    code: g.code,
    store: g.store,
    hostName: g.hostName,
    hostHandle: g.hostHandle,
    meetingPoint: g.meetingPoint,
    deliveryFee: Number(g.deliveryFee ?? 0),
    platformFeeSnapshot: Number(g.platformFeeSnapshot ?? 0),
    offlinePaymentMode: g.offlinePaymentMode,
    deadlineAt,
    closesAtLabel: `Closes at ${formatClockLabel(deadlineAt)} IST`,
    closedAtLabel: g.closedAt ? formatClockLabel(g.closedAt) : undefined,
    status: g.status,
    otp: '',
    participants: (g.participants || []).map((p: any) => ({
      userId: p.userId,
      name: p.name,
      handle: p.handle,
      initials: p.initials,
      isHost: Boolean(p.isHost),
      joinedAtLabel: formatClockLabel(p.joinedAtMs),
      joinedAtMs: Number(p.joinedAtMs || Date.now()),
      items: (p.items || []).map((i: any) => ({
        productId: i.productId,
        name: i.name,
        qty: i.qty,
        price: Number(i.price ?? 0),
      })),
    })),
  };
}

function mapRoleLabel(role: UserRole): ManagedAccount['role'] {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'restaurant':
      return 'Restaurant Manager';
    case 'delivery':
      return 'Delivery Boy';
    default:
      return 'Customer';
  }
}

export function mapRoleToBackend(label: ManagedAccount['role']): UserRole {
  switch (label) {
    case 'Admin':
      return 'admin';
    case 'Restaurant Manager':
      return 'restaurant';
    case 'Delivery Boy':
      return 'delivery';
    default:
      return 'customer';
  }
}

export function computeDeliveryShares(totalFee: number, count: number): number[] {
  if (count <= 0) return [];
  const totalPaise = Math.round(totalFee * 100);
  const basePaise = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  return Array.from({ length: count }, (_, idx) => (basePaise + (idx < remainder ? 1 : 0)) / 100);
}

export function formatTimeRemaining(
  deadlineAt: number,
  now: number
): { label: string; shortLabel: string; isUrgent: boolean; expired: boolean } {
  const diffSec = Math.max(0, Math.floor((deadlineAt - now) / 1000));
  if (diffSec <= 0) {
    return { label: '00:00', shortLabel: 'Closed', isUrgent: true, expired: true };
  }
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    shortLabel: `${mins}m ${secs}s`,
    isUrgent: mins < 5,
    expired: false,
  };
}

interface RitualsContextValue extends BackendState {
  now: number;
  navigate: (route: AppRoute, options?: { groupId?: string; store?: StoreName; returnTo?: AppRoute; replace?: boolean }) => void;
  redirectToLogin: (fromRoute: AppRoute, groupId?: string) => void;
  fetchGroupById: (groupId: string) => Promise<GroupOrder | null>;
  setActiveStore: (store: StoreName) => void;
  getStoreDeliveryFee: (store: StoreName) => number;
  refreshAllData: () => Promise<void>;
  loginWithCredentials: (params: {
    email: string;
    password: string;
    role?: UserRole;
  }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  requestRegistrationOtp: (params: {
    name: string;
    handle: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; expiresInSeconds?: number; devOtp?: string; error?: string }>;
  resendRegistrationOtp: (email: string) => Promise<{ ok: boolean; resendsRemaining?: number; devOtp?: string; error?: string }>;
  verifyRegistrationOtp: (params: {
    email: string;
    otp: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateProfile: (name: string, bio: string) => Promise<{ ok: boolean; error?: string }>;
  addToCart: (product: Product, qty?: number) => Promise<{ ok: boolean; message?: string }>;
  updateCartQty: (productId: string, delta: number) => Promise<void>;
  replaceCartWithItems: (items: CartItem[], store?: StoreName) => Promise<void>;
  placeIndividualOrder: (params?: {
    meetingPoint?: string;
    paymentMode?: OfflinePaymentMode;
  }) => Promise<{ ok: boolean; order?: IndividualOrder; error?: string }>;
  createGroupOrder: (params: {
    store: StoreName;
    meetingPoint: string;
    windowMinutes: number;
    paymentMode?: OfflinePaymentMode;
  }) => Promise<{ ok: boolean; group?: GroupOrder; error?: string }>;
  joinGroupWithCart: (groupId: string) => Promise<{ ok: boolean; message: string }>;
  updateGroupParticipantItems: (
    groupId: string,
    items: { productId: string; qty: number }[]
  ) => Promise<{ ok: boolean; message: string }>;
  leaveGroup: (groupId: string) => Promise<{ ok: boolean; message: string }>;
  lockGroupForKitchen: (groupId: string) => Promise<{ ok: boolean; message: string }>;
  fetchHostGroupOtp: (groupId: string) => Promise<string | null>;
  fetchOrderOtp: (orderId: string) => Promise<string | null>;
  toggleFollowUser: (handle: string, currentlyFollowing: boolean) => Promise<{ ok: boolean; error?: string }>;
  lookupUserByHandle: (handle: string) => Promise<{ user: CampusUser | null; error?: string }>;
  markAllNotificationsRead: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  advanceRestaurantOrder: (orderId: string, staffId?: string) => Promise<{ ok: boolean; error?: string }>;
  toggleProductStatus: (product: Product) => Promise<void>;
  addProduct: (params: {
    name: string;
    price: number;
    description?: string;
    imageFile?: File;
  }) => Promise<{ ok: boolean; error?: string }>;
  editProduct: (
    productId: string,
    updates: { name: string; price: number; description: string; available: boolean; imageFile?: File }
  ) => Promise<{ ok: boolean; error?: string }>;
  updateDeliveryStatus: (assignmentId: string, nextStatus: DeliveryStatus) => Promise<{ ok: boolean; message: string }>;
  verifyDeliveryOtp: (assignmentId: string, otp: string) => Promise<{ ok: boolean; message: string }>;
  updatePlatformFee: (fee: number) => Promise<void>;
  toggleAd: (adId: string) => Promise<void>;
  createAd: (params: {
    title: string;
    subtitle: string;
    placement: string;
    activeWindow: string;
    imageFile?: File;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleAccountStatus: (account: ManagedAccount) => Promise<void>;
  updateAccountRole: (accountId: string, role: ManagedAccount['role']) => Promise<void>;
  createRestaurant: (params: {
    name: string;
    meetingContext: string;
    deliveryFee: number;
    managerEmail: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleRestaurantStatus: (restaurantId: string) => Promise<void>;
  createDeliveryStaff: (params: {
    name: string;
    email: string;
    handle: string;
    password?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleDeliveryStaffStatus: (staffId: string) => Promise<void>;
  assignDeliveryBoyToOrder: (orderId: string, staffId: string) => Promise<{ ok: boolean; error?: string }>;
}

const RitualsContext = createContext<RitualsContextValue | null>(null);

export function RitualsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<BackendState>(() => {
    const initialLocation = parseRouteLocation(typeof window !== 'undefined' ? window.location.pathname : '/');
    return {
      session: GUEST_SESSION,
      authReady: false,
      sessionVerifyFailed: false,
      loadingData: true,
      apiError: null,
      route: initialLocation.route,
      activeStore: '',
      activeGroupId: initialLocation.groupId ?? '',
      restaurants: [],
      deliveryStaff: [],
      products: [],
      cart: getAuthToken() ? [] : loadGuestCart(),
      campusUsers: [],
      followersCount: 0,
      followingCount: 0,
      groupOrders: [],
      historicalGroupRuns: [],
      individualOrders: [],
      notifications: [],
      restaurantOrders: [],
      assignedRestaurant: null,
      deliveryAssignments: [],
      platformFee: 5,
      ads: [],
      accounts: [],
      auditLogs: [],
    };
  });

  const [now, setNow] = useState<number>(() => Date.now());
  const socketRef = useRef<Socket | null>(null);
  const returnRouteRef = useRef<AppRoute | null>(null);
  const returnGroupIdRef = useRef<string | undefined>(undefined);
  const routeRef = useRef<AppRoute>(state.route);
  const activeGroupIdRef = useRef<string>(state.activeGroupId);
  const groupOrdersRef = useRef<GroupOrder[]>(state.groupOrders);

  routeRef.current = state.route;
  activeGroupIdRef.current = state.activeGroupId;
  groupOrdersRef.current = state.groupOrders;

  useEffect(() => {
    const onPopState = () => {
      const parsed = parseRouteLocation(window.location.pathname);
      setState((prev) => ({
        ...prev,
        route: parsed.route,
        activeGroupId:
          parsed.route === 'group-detail'
            ? parsed.groupId ?? (prev.groupOrders[0]?.id ?? '')
            : prev.activeGroupId,
      }));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadPublicCatalogue = useCallback(async () => {
    const [restaurants, products, ads, charge] = await Promise.all([
      apiRequest<RestaurantRecord[]>('/restaurants', { auth: false }),
      apiRequest<Product[]>('/products?includeUnavailable=true', { auth: false }),
      apiRequest<CampusAd[]>('/ads/active', { auth: false }),
      apiRequest<{ amountInr: number }>('/charges/active', { auth: false }),
    ]);

    setState((prev) => ({
      ...prev,
      restaurants,
      products,
      ads,
      platformFee: Number(charge?.amountInr ?? 0),
      activeStore:
        prev.activeStore && restaurants.some((r) => r.name === prev.activeStore)
          ? prev.activeStore
          : restaurants[0]?.name ?? '',
    }));
  }, []);

  const loadCustomerData = useCallback(async () => {
    const [cartRes, followingRes, groupsRes, historyRes, notifsRes] = await Promise.all([
      apiRequest<{ items: any[] }>('/cart'),
      apiRequest<any[]>('/users/following'),
      apiRequest<any[]>('/groups'),
      apiRequest<{ individualOrders: any[]; groupRuns: any[] }>('/orders/history'),
      apiRequest<any[]>('/notifications'),
    ]);

    const mappedCart: CartItem[] = (cartRes?.items || []).map((i) => ({
      productId: i.productId,
      name: i.name,
      price: Number(i.price),
      qty: i.qty,
      store: i.store,
    }));

    const mappedFollowing: CampusUser[] = (followingRes || []).map((u) => ({
      name: u.name,
      handle: u.handle,
      initials: u.initials,
      email: '',
      bio: u.bio || '',
      isFollowing: true,
    }));

    const mappedGroups = (groupsRes || []).map(mapGroupDto);

    const mappedIndividual: IndividualOrder[] = (historyRes?.individualOrders || []).map((o) => ({
      id: o.id,
      code: o.code,
      store: o.store,
      customerName: o.customerName,
      customerHandle: o.customerHandle,
      meetingPoint: o.meetingPoint,
      offlinePaymentMode: o.offlinePaymentMode,
      items: (o.items || []).map((it: any) => ({
        productId: it.productId,
        name: it.name,
        qty: it.qty,
        price: Number(it.price),
      })),
      subtotal: Number(o.subtotal),
      platformFee: Number(o.platformFee),
      deliveryFee: Number(o.deliveryFee),
      total: Number(o.total),
      status: o.status,
      createdAtLabel: formatTimeAgo(o.createdAt),
      otp: '',
    }));

    const mappedGroupRuns: HistoricalGroupRun[] = (historyRes?.groupRuns || []).map((g) => ({
      id: g.id,
      code: g.code,
      store: g.store,
      summary: `${(g.myItems || []).map((i: any) => `${i.qty}× ${i.name}`).join(', ')} · ${g.participantCount} participants`,
      totalPaid: Number(g.myTotalDue ?? 0),
      dateLabel: formatTimeAgo(g.createdAt),
      statusLabel: g.status,
      status: g.status,
      isHost: Boolean(g.isHost),
      meetingPoint: g.meetingPoint,
      offlinePaymentMode: g.offlinePaymentMode,
      participantCount: g.participantCount,
      deliveryFee: Number(g.deliveryFee ?? 0),
      myDeliveryShare: Number(g.myDeliveryShare ?? 0),
      platformFeeSnapshot: Number(g.platformFeeSnapshot ?? 0),
      myItems: g.myItems || [],
      reorderItems: (g.myItems || []).map((i: any) => ({
        productId: i.productId,
        name: i.name,
        price: Number(i.price),
        qty: i.qty,
        store: g.store,
      })),
    }));

    const mappedNotifs: NotificationItem[] = (notifsRes || []).map((n) => ({
      id: n.id,
      hostName: n.hostName,
      hostHandle: n.hostHandle,
      store: n.store,
      meetingPoint: n.meetingPoint,
      groupId: n.groupId,
      timeAgo: formatTimeAgo(n.createdAt),
      unread: Boolean(n.unread),
      kind: n.kind,
      customMessage: n.customMessage,
    }));

    setState((prev) => ({
      ...prev,
      cart: mappedCart,
      campusUsers: mappedFollowing,
      groupOrders: mappedGroups,
      activeGroupId:
        prev.route === 'group-detail' && prev.activeGroupId
          ? prev.activeGroupId
          : prev.activeGroupId && mappedGroups.some((g) => g.id === prev.activeGroupId)
          ? prev.activeGroupId
          : mappedGroups[0]?.id ?? '',
      individualOrders: mappedIndividual,
      historicalGroupRuns: mappedGroupRuns,
      notifications: mappedNotifs,
    }));
  }, []);

  const loadRestaurantData = useCallback(async () => {
    const [profile, products, orders, staff] = await Promise.all([
      apiRequest<RestaurantRecord>('/restaurant/profile'),
      apiRequest<Product[]>('/restaurant/products'),
      apiRequest<any[]>('/restaurant/orders'),
      apiRequest<DeliveryStaff[]>('/restaurant/delivery-staff'),
    ]);

    setState((prev) => ({
      ...prev,
      assignedRestaurant: profile,
      products,
      deliveryStaff: staff || [],
      restaurantOrders: (orders || []).map((o) => ({
        id: o.id,
        label: o.label,
        isGroup: Boolean(o.isGroup),
        groupId: o.groupId || undefined,
        customerOrHostName: o.customerOrHostName,
        customerOrHostHandle: o.customerOrHostHandle,
        meetingPoint: o.meetingPoint,
        store: o.store,
        items: o.items || [],
        total: Number(o.total),
        status: o.status,
        assignedDeliveryBoyId: o.assignedDeliveryBoyId || undefined,
        otp: '',
      })),
    }));
  }, []);

  const loadDeliveryData = useCallback(async () => {
    const assignments = await apiRequest<any[]>('/delivery/assignments');
    setState((prev) => ({
      ...prev,
      deliveryAssignments: (assignments || []).map((a) => ({
        id: a.id,
        code: a.code,
        referenceCode: a.referenceCode,
        store: a.store,
        meetingPoint: a.meetingPoint,
        hostName: a.hostName,
        hostHandle: a.hostHandle,
        deliveryBoyId: a.deliveryBoyId,
        deliveryBoyName: a.deliveryBoyName,
        itemsSummary: a.itemsSummary || [],
        cashToCollect: Number(a.cashToCollect ?? 0),
        otp: '',
        failedAttempts: Number(a.failedAttempts ?? 0),
        status: a.status,
        completedAtLabel: a.completedAt ? `Completed at ${formatClockLabel(a.completedAt)}` : undefined,
      })),
    }));
  }, []);

  const loadAdminData = useCallback(async () => {
    const [overview, users, restaurants, staff, ads, charge, logs] = await Promise.all([
      apiRequest<any>('/admin/overview'),
      apiRequest<any[]>('/admin/users'),
      apiRequest<RestaurantRecord[]>('/admin/restaurants'),
      apiRequest<DeliveryStaff[]>('/admin/delivery-staff'),
      apiRequest<CampusAd[]>('/admin/ads'),
      apiRequest<{ amountInr: number }>('/admin/charges'),
      apiRequest<AuditLogEntry[]>('/admin/audit-logs'),
    ]);

    setState((prev) => ({
      ...prev,
      restaurants,
      deliveryStaff: staff,
      ads,
      platformFee: Number(charge?.amountInr ?? 0),
      accounts: (users || []).map((u) => ({
        id: u.id,
        name: u.name,
        identifier: u.handle,
        email: u.email,
        role: mapRoleLabel(u.role),
        status: u.status,
      })),
      auditLogs: logs || [],
      restaurantOrders: (overview?.readyOrders || []).map((o: any) => ({
        id: o.id,
        label: o.label,
        isGroup: o.label?.startsWith('Group'),
        customerOrHostName: '',
        customerOrHostHandle: '',
        meetingPoint: o.meetingPoint,
        store: o.store,
        items: [],
        total: 0,
        status: 'Ready for Pickup',
        assignedDeliveryBoyId: o.assignedDeliveryBoyId || undefined,
        otp: '',
      })),
      groupOrders: Array.from({ length: overview?.openGroupOrdersCount || 0 }, (_, idx) => ({
        id: `open-${idx}`,
        code: '',
        store: '',
        hostName: '',
        hostHandle: '',
        meetingPoint: '',
        deliveryFee: 0,
        platformFeeSnapshot: 0,
        offlinePaymentMode: 'Cash at meeting point',
        deadlineAt: Date.now() + 60000,
        closesAtLabel: '',
        status: 'open',
        otp: '',
        participants: [],
      })),
    }));
  }, []);

  const refreshRoleData = useCallback(
    async (role: UserRole) => {
      await loadPublicCatalogue();
      if (role === 'customer') await loadCustomerData();
      else if (role === 'restaurant') await loadRestaurantData();
      else if (role === 'delivery') await loadDeliveryData();
      else if (role === 'admin') await loadAdminData();
    },
    [loadPublicCatalogue, loadCustomerData, loadRestaurantData, loadDeliveryData, loadAdminData]
  );

  const connectSocket = useCallback(
    (role: UserRole) => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      const token = getAuthToken();
      if (!token) return;

      const socket = io(API_ORIGIN, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });

      socket.on('group:created', () => {
        refreshRoleData(role).catch(() => {});
      });
      socket.on('group:updated', () => {
        refreshRoleData(role).catch(() => {});
      });
      socket.on('order:updated', () => {
        refreshRoleData(role).catch(() => {});
      });
      socket.on('delivery:assigned', () => {
        refreshRoleData(role).catch(() => {});
      });

      socketRef.current = socket;
    },
    [refreshRoleData]
  );

  const refreshAllData = useCallback(async () => {
    setState((prev) => ({ ...prev, loadingData: true, apiError: null, sessionVerifyFailed: false }));
    const token = getAuthToken();
    if (!token) {
      try {
        await loadPublicCatalogue();
      } catch (err) {
        setState((prev) => ({
          ...prev,
          apiError: err instanceof Error ? err.message : 'Unable to reach backend server.',
        }));
      }
      setState((prev) => ({
        ...prev,
        session: GUEST_SESSION,
        cart: loadGuestCart(),
        authReady: true,
        sessionVerifyFailed: false,
        loadingData: false,
      }));
      return;
    }

    let nextSession: CurrentSession;
    let followersCount = 0;
    let followingCount = 0;
    try {
      const me = await apiRequest<any>('/users/me');
      nextSession = {
        id: me.id,
        role: me.role,
        name: me.name,
        handle: me.handle,
        email: me.email,
        bio: me.bio || '',
        initials: me.initials,
        authenticated: true,
      };
      followersCount = Number(me.followersCount ?? 0);
      followingCount = Number(me.followingCount ?? 0);
    } catch (err) {
      const isAuthRejected = err instanceof ApiError && (err.status === 401 || err.status === 403);
      if (isAuthRejected) {
        setAuthToken(null);
      }
      try {
        await loadPublicCatalogue();
      } catch {
        // Backend unreachable
      }
      setState((prev) => ({
        ...prev,
        session: GUEST_SESSION,
        cart: isAuthRejected ? loadGuestCart() : prev.cart,
        authReady: true,
        sessionVerifyFailed: !isAuthRejected,
        loadingData: false,
        apiError: err instanceof Error ? err.message : 'Unable to reach backend server.',
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      session: nextSession,
      followersCount,
      followingCount,
      authReady: true,
      sessionVerifyFailed: false,
    }));

    try {
      await refreshRoleData(nextSession.role);
      connectSocket(nextSession.role);
      setState((prev) => ({ ...prev, loadingData: false }));
    } catch (err) {
      setState((prev) => ({
        ...prev,
        loadingData: false,
        apiError: err instanceof Error ? err.message : 'Some dashboard data could not be loaded.',
      }));
    }
  }, [loadPublicCatalogue, refreshRoleData, connectSocket]);

  useEffect(() => {
    refreshAllData();
    return () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [refreshAllData]);

  const syncBrowserHistory = useCallback((targetPath: string, replace = false) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({}, '', targetPath);
      } else {
        window.history.pushState({}, '', targetPath);
      }
    }
  }, []);

  const navigate = useCallback(
    (route: AppRoute, options?: { groupId?: string; store?: StoreName; returnTo?: AppRoute; replace?: boolean }) => {
      if (route === 'login') {
        if (options?.returnTo) {
          returnRouteRef.current = options.returnTo;
          returnGroupIdRef.current =
            options.returnTo === 'group-detail'
              ? options.groupId ?? (activeGroupIdRef.current || undefined)
              : undefined;
        } else if (routeRef.current !== 'login' && routeRef.current !== 'register') {
          returnRouteRef.current = routeRef.current;
          returnGroupIdRef.current =
            routeRef.current === 'group-detail' ? activeGroupIdRef.current || undefined : undefined;
        }
      } else if (route !== 'register') {
        returnRouteRef.current = null;
        returnGroupIdRef.current = undefined;
      }

      const validExistingGroupId =
        activeGroupIdRef.current && groupOrdersRef.current.some((g) => g.id === activeGroupIdRef.current)
          ? activeGroupIdRef.current
          : undefined;
      const nextGroupId =
        route === 'group-detail'
          ? options?.groupId ?? (validExistingGroupId || groupOrdersRef.current[0]?.id || undefined)
          : undefined;
      const targetPath = routeToPath(route, { groupId: nextGroupId });
      syncBrowserHistory(targetPath, options?.replace);
      setState((prev) => ({
        ...prev,
        route,
        activeGroupId: nextGroupId ?? prev.activeGroupId,
        activeStore: options?.store ?? prev.activeStore,
      }));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [syncBrowserHistory]
  );

  const redirectToLogin = useCallback(
    (fromRoute: AppRoute, groupId?: string) => {
      returnRouteRef.current = fromRoute;
      returnGroupIdRef.current = fromRoute === 'group-detail' ? groupId || undefined : undefined;
      syncBrowserHistory(routeToPath('login'), true);
      setState((prev) => ({
        ...prev,
        route: 'login',
      }));
    },
    [syncBrowserHistory]
  );

  const fetchGroupById = useCallback(async (groupId: string): Promise<GroupOrder | null> => {
    if (!groupId) return null;
    try {
      const g = await apiRequest<any>(`/groups/${encodeURIComponent(groupId)}`);
      const mapped = mapGroupDto(g);
      setState((prev) => ({
        ...prev,
        groupOrders: prev.groupOrders.some((existing) => existing.id === mapped.id)
          ? prev.groupOrders.map((existing) => (existing.id === mapped.id ? mapped : existing))
          : [mapped, ...prev.groupOrders],
      }));
      return mapped;
    } catch {
      return null;
    }
  }, []);

  const setActiveStore = (store: StoreName) => {
    setState((prev) => ({ ...prev, activeStore: store }));
  };

  const getStoreDeliveryFee = (store: StoreName) => {
    const match = state.restaurants.find((r) => r.name === store);
    return match ? match.deliveryFee : 40;
  };

  const completeAuthSession = async (token: string, user: any) => {
    setAuthToken(token);
    const nextSession: CurrentSession = {
      id: user.id,
      role: user.role,
      name: user.name,
      handle: user.handle,
      email: user.email,
      bio: user.bio || '',
      initials: user.initials,
      authenticated: true,
    };

    const candidate = returnRouteRef.current ?? routeRef.current;
    const candidateGroupId = returnGroupIdRef.current;
    returnRouteRef.current = null;
    returnGroupIdRef.current = undefined;
    const allowedForCandidate = candidate ? ROUTE_ALLOWED_ROLES[candidate] : undefined;
    const destination: AppRoute =
      candidate && allowedForCandidate && allowedForCandidate.includes(nextSession.role)
        ? candidate
        : ROLE_HOME_ROUTE[nextSession.role] ?? 'customer-home';
    const targetGroupId =
      destination === 'group-detail' ? candidateGroupId ?? (activeGroupIdRef.current || undefined) : undefined;

    const targetPath = routeToPath(destination, { groupId: targetGroupId });
    syncBrowserHistory(targetPath);
    setState((prev) => ({
      ...prev,
      session: nextSession,
      sessionVerifyFailed: false,
      route: destination,
      activeGroupId: destination === 'group-detail' ? (targetGroupId ?? prev.activeGroupId) : '',
      loadingData: true,
    }));

    if (nextSession.role === 'customer') {
      const guestItems = loadGuestCart();
      if (guestItems.length > 0) {
        try {
          await apiRequest('/cart', {
            method: 'PUT',
            body: { items: guestItems.map((i) => ({ productId: i.productId, qty: i.qty })) },
          });
          saveGuestCart([]);
        } catch {
          // Ignore guest cart merge failure
        }
      }
    }

    try {
      await refreshRoleData(nextSession.role);
      connectSocket(nextSession.role);
    } catch (err) {
      setState((prev) => ({
        ...prev,
        apiError: err instanceof Error ? err.message : 'Unable to load role data.',
      }));
    }
    setState((prev) => ({ ...prev, loadingData: false }));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const loginWithCredentials = async ({
    email,
    password,
    role,
  }: {
    email: string;
    password: string;
    role?: UserRole;
  }): Promise<{ ok: boolean; error?: string }> => {
    try {
      const data = await apiRequest<{ token: string; user: any }>('/auth/login', {
        method: 'POST',
        body: { email: email.trim(), password, role },
        auth: false,
      });
      await completeAuthSession(data.token, data.user);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Sign in failed.' };
    }
  };

  const logout = () => {
    setAuthToken(null);
    returnRouteRef.current = null;
    returnGroupIdRef.current = undefined;
    socketRef.current?.disconnect();
    socketRef.current = null;
    syncBrowserHistory(routeToPath('login'));
    setState((prev) => ({
      ...prev,
      session: GUEST_SESSION,
      sessionVerifyFailed: false,
      route: 'login',
      activeGroupId: '',
      cart: [],
      groupOrders: [],
      individualOrders: [],
      historicalGroupRuns: [],
      notifications: [],
      campusUsers: [],
      restaurantOrders: [],
      deliveryAssignments: [],
      accounts: [],
      auditLogs: [],
    }));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const requestRegistrationOtp = async (params: {
    name: string;
    handle: string;
    email: string;
    password: string;
  }) => {
    try {
      const data = await apiRequest<{ expiresInSeconds: number; devOtp?: string }>('/auth/register', {
        method: 'POST',
        body: params,
        auth: false,
      });
      return { ok: true, expiresInSeconds: data.expiresInSeconds, devOtp: data.devOtp };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Registration failed.' };
    }
  };

  const resendRegistrationOtp = async (email: string) => {
    try {
      const data = await apiRequest<{ resendsRemaining: number; devOtp?: string }>('/auth/resend-otp', {
        method: 'POST',
        body: { email },
        auth: false,
      });
      return { ok: true, resendsRemaining: data.resendsRemaining, devOtp: data.devOtp };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not resend OTP.' };
    }
  };

  const verifyRegistrationOtp = async (params: { email: string; otp: string }) => {
    try {
      const data = await apiRequest<{ token: string; user: any }>('/auth/verify-otp', {
        method: 'POST',
        body: params,
        auth: false,
      });
      await completeAuthSession(data.token, data.user);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'OTP verification failed.' };
    }
  };

  const updateProfile = async (name: string, bio: string) => {
    try {
      const updated = await apiRequest<any>('/users/me', {
        method: 'PATCH',
        body: { name: name.trim(), bio: bio.trim() },
      });
      setState((prev) => ({
        ...prev,
        session: { ...prev.session, name: updated.name, bio: updated.bio || '', initials: updated.initials },
      }));
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Update failed.' };
    }
  };

  const addToCart = async (product: Product, qty = 1) => {
    if (!product.available) {
      return { ok: false, message: 'Unavailable products cannot be added to cart.' };
    }
    if (!state.session.authenticated) {
      if (state.cart.length > 0 && state.cart[0].store !== product.store) {
        return {
          ok: false,
          message: `Your cart currently holds items from ${state.cart[0].store}. Clear your cart before adding items from ${product.store}.`,
        };
      }
      const existing = state.cart.find((i) => i.productId === product.id);
      const nextCart: CartItem[] = existing
        ? state.cart.map((i) => (i.productId === product.id ? { ...i, qty: i.qty + qty, price: product.price } : i))
        : [
            ...state.cart,
            {
              productId: product.id,
              name: product.name,
              price: Number(product.price),
              qty,
              store: product.store,
            },
          ];
      saveGuestCart(nextCart);
      setState((prev) => ({ ...prev, cart: nextCart }));
      return { ok: true };
    }
    try {
      const cartData = await apiRequest<{ items: any[] }>('/cart/items', {
        method: 'POST',
        body: { productId: product.id, qty },
      });
      setState((prev) => ({
        ...prev,
        cart: (cartData.items || []).map((i) => ({
          productId: i.productId,
          name: i.name,
          price: Number(i.price),
          qty: i.qty,
          store: i.store,
        })),
      }));
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Could not add item to cart.' };
    }
  };

  const updateCartQty = async (productId: string, delta: number) => {
    const existing = state.cart.find((i) => i.productId === productId);
    if (!existing) return;
    const nextQty = Math.max(0, existing.qty + delta);
    if (!state.session.authenticated) {
      const nextCart =
        nextQty === 0
          ? state.cart.filter((i) => i.productId !== productId)
          : state.cart.map((i) => (i.productId === productId ? { ...i, qty: nextQty } : i));
      saveGuestCart(nextCart);
      setState((prev) => ({ ...prev, cart: nextCart }));
      return;
    }
    try {
      const cartData = await apiRequest<{ items: any[] }>(`/cart/items/${productId}`, {
        method: 'PATCH',
        body: { qty: nextQty },
      });
      setState((prev) => ({
        ...prev,
        cart: (cartData.items || []).map((i) => ({
          productId: i.productId,
          name: i.name,
          price: Number(i.price),
          qty: i.qty,
          store: i.store,
        })),
      }));
    } catch {
      // Reload authoritative cart on failure
      await loadCustomerData();
    }
  };

  const replaceCartWithItems = async (items: CartItem[], store?: StoreName) => {
    if (!state.session.authenticated) {
      saveGuestCart(items);
      syncBrowserHistory(routeToPath('customer-home'));
      setState((prev) => ({
        ...prev,
        cart: items,
        activeStore: store ?? prev.activeStore,
        route: 'customer-home',
      }));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    try {
      const cartData = await apiRequest<{ items: any[] }>('/cart', {
        method: 'PUT',
        body: { items: items.map((i) => ({ productId: i.productId, qty: i.qty })) },
      });
      syncBrowserHistory(routeToPath('customer-home'));
      setState((prev) => ({
        ...prev,
        cart: (cartData.items || []).map((i) => ({
          productId: i.productId,
          name: i.name,
          price: Number(i.price),
          qty: i.qty,
          store: i.store,
        })),
        activeStore: store ?? prev.activeStore,
        route: 'customer-home',
      }));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      navigate('customer-home');
    }
  };

  const placeIndividualOrder = async (params?: {
    meetingPoint?: string;
    paymentMode?: OfflinePaymentMode;
  }): Promise<{ ok: boolean; order?: IndividualOrder; error?: string }> => {
    try {
      const order = await apiRequest<any>('/orders', {
        method: 'POST',
        body: {
          meetingPoint: params?.meetingPoint?.trim() || 'Admin Block Arch',
          offlinePaymentMode: params?.paymentMode ?? 'Cash at meeting point',
          idempotencyKey: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        },
      });
      await loadCustomerData();
      return { ok: true, order };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Checkout failed.' };
    }
  };

  const createGroupOrder = async ({
    store,
    meetingPoint,
    windowMinutes,
    paymentMode = 'Cash at meeting point',
  }: {
    store: StoreName;
    meetingPoint: string;
    windowMinutes: number;
    paymentMode?: OfflinePaymentMode;
  }) => {
    try {
      const matchedRest = state.restaurants.find((r) => r.name === store);
      const cartItemsForStore = state.cart
        .filter((c) => c.store === store)
        .map((c) => ({ productId: c.productId, qty: c.qty }));

      const fallbackProd = state.products.find((p) => p.store === store && p.available);
      const items =
        cartItemsForStore.length > 0
          ? cartItemsForStore
          : fallbackProd
          ? [{ productId: fallbackProd.id, qty: 1 }]
          : [];

      const created = await apiRequest<any>('/groups', {
        method: 'POST',
        body: {
          storeId: matchedRest?.id,
          storeName: store,
          meetingPoint: meetingPoint.trim(),
          windowMinutes,
          offlinePaymentMode: paymentMode,
          items,
        },
      });

      const mapped = mapGroupDto(created);
      syncBrowserHistory(routeToPath('group-detail', { groupId: mapped.id }));
      setState((prev) => ({
        ...prev,
        groupOrders: [mapped, ...prev.groupOrders.filter((g) => g.id !== mapped.id)],
        activeGroupId: mapped.id,
        route: 'group-detail',
      }));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return { ok: true, group: mapped };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not create group order.' };
    }
  };

  const joinGroupWithCart = async (groupId: string) => {
    try {
      const updated = await apiRequest<any>(`/groups/${groupId}/join`, {
        method: 'POST',
        body: {
          items: state.cart.length > 0 ? state.cart.map((c) => ({ productId: c.productId, qty: c.qty })) : undefined,
        },
      });
      const mapped = mapGroupDto(updated);
      setState((prev) => ({
        ...prev,
        groupOrders: prev.groupOrders.map((g) => (g.id === groupId ? mapped : g)),
      }));
      return { ok: true, message: 'Your items have been synced to the group order.' };
    } catch (err) {
      await loadCustomerData().catch(() => {});
      return { ok: false, message: err instanceof Error ? err.message : 'Could not join group order.' };
    }
  };

  const updateGroupParticipantItems = async (groupId: string, items: { productId: string; qty: number }[]) => {
    try {
      const group = state.groupOrders.find((g) => g.id === groupId);
      const alreadyJoined = group?.participants.some((p) => p.handle === state.session.handle);
      const endpoint = alreadyJoined ? `/groups/${groupId}/items` : `/groups/${groupId}/join`;
      const method = alreadyJoined ? 'PUT' : 'POST';

      const updated = await apiRequest<any>(endpoint, {
        method,
        body: { items },
      });
      const mapped = mapGroupDto(updated);
      setState((prev) => ({
        ...prev,
        groupOrders: prev.groupOrders.map((g) => (g.id === groupId ? mapped : g)),
      }));
      return { ok: true, message: 'Participant items updated and fee split recalculated.' };
    } catch (err) {
      await loadCustomerData().catch(() => {});
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update items.' };
    }
  };

  const leaveGroup = async (groupId: string) => {
    try {
      const updated = await apiRequest<any>(`/groups/${groupId}/leave`, { method: 'DELETE' });
      const mapped = mapGroupDto(updated);
      setState((prev) => ({
        ...prev,
        groupOrders: prev.groupOrders.map((g) => (g.id === groupId ? mapped : g)),
      }));
      return { ok: true, message: 'You left the group order. Delivery fee shares were recalculated.' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Could not leave group.' };
    }
  };

  const lockGroupForKitchen = async (groupId: string) => {
    try {
      const updated = await apiRequest<any>(`/groups/${groupId}/close`, { method: 'POST' });
      const mapped = mapGroupDto(updated);
      setState((prev) => ({
        ...prev,
        groupOrders: prev.groupOrders.map((g) => (g.id === groupId ? mapped : g)),
      }));
      return { ok: true, message: 'Group closed and sent to the restaurant kitchen!' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to close group.' };
    }
  };

  const fetchHostGroupOtp = async (groupId: string): Promise<string | null> => {
    try {
      const res = await apiRequest<{ otp: string }>(`/groups/${groupId}/otp`);
      return res.otp;
    } catch {
      return null;
    }
  };

  const fetchOrderOtp = async (orderId: string): Promise<string | null> => {
    try {
      const res = await apiRequest<{ otp: string }>(`/orders/${orderId}/otp`);
      return res.otp;
    } catch {
      return null;
    }
  };

  const lookupUserByHandle = async (rawHandle: string) => {
    try {
      const u = await apiRequest<any>(`/users/lookup?handle=${encodeURIComponent(rawHandle.trim())}`);
      return {
        user: {
          name: u.name,
          handle: u.handle,
          initials: u.initials,
          email: '',
          bio: u.bio || '',
          isFollowing: Boolean(u.isFollowing),
        },
      };
    } catch (err) {
      return { user: null, error: err instanceof Error ? err.message : 'User lookup failed.' };
    }
  };

  const toggleFollowUser = async (handle: string, currentlyFollowing: boolean) => {
    try {
      await apiRequest(`/users/${encodeURIComponent(handle)}/follow`, {
        method: currentlyFollowing ? 'DELETE' : 'POST',
      });
      await loadCustomerData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Follow action failed.' };
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
      }));
    } catch {
      // Ignore
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
      }));
    } catch {
      // Ignore
    }
  };

  const advanceRestaurantOrder = async (orderId: string, staffId?: string) => {
    const target = state.restaurantOrders.find((o) => o.id === orderId);
    if (!target) return { ok: false, error: 'Order not found.' };
    const nextStatus = target.status === 'Pending Accept' ? 'Preparing' : 'Ready for Pickup';
    try {
      await apiRequest(`/restaurant/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus, deliveryBoyId: nextStatus === 'Ready for Pickup' ? staffId || undefined : undefined },
      });
      await loadRestaurantData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to update order status.' };
    }
  };

  const toggleProductStatus = async (product: Product) => {
    try {
      await apiRequest(`/restaurant/products/${product.id}`, {
        method: 'PATCH',
        body: { available: !product.available },
      });
      await loadRestaurantData();
    } catch {
      // Ignore
    }
  };

  const addProduct = async (params: { name: string; price: number; description?: string; imageFile?: File }) => {
    try {
      const form = new FormData();
      form.append('name', params.name.trim());
      form.append('priceInr', String(params.price));
      if (params.description) form.append('description', params.description.trim());
      if (params.imageFile) form.append('image', params.imageFile);

      await apiRequest('/restaurant/products', { method: 'POST', body: form, isFormData: true });
      await loadRestaurantData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to create product.' };
    }
  };

  const editProduct = async (
    productId: string,
    updates: { name: string; price: number; description: string; available: boolean; imageFile?: File }
  ) => {
    try {
      const form = new FormData();
      form.append('name', updates.name.trim());
      form.append('priceInr', String(updates.price));
      form.append('description', updates.description.trim());
      form.append('available', String(updates.available));
      if (updates.imageFile) form.append('image', updates.imageFile);

      await apiRequest(`/restaurant/products/${productId}`, { method: 'PATCH', body: form, isFormData: true });
      await loadRestaurantData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to update product.' };
    }
  };

  const updateDeliveryStatus = async (assignmentId: string, nextStatus: DeliveryStatus) => {
    try {
      const updated = await apiRequest<any>(`/delivery/assignments/${assignmentId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      await loadDeliveryData();
      return { ok: true, message: `Delivery status updated to ${updated.status}.` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Failed to update delivery status.' };
    }
  };

  const verifyDeliveryOtp = async (assignmentId: string, otp: string) => {
    try {
      const completed = await apiRequest<any>(`/delivery/assignments/${assignmentId}/verify-otp`, {
        method: 'POST',
        body: { otp: otp.trim() },
      });
      await loadDeliveryData();
      return { ok: true, message: `OTP verified! Delivery ${completed.code} marked complete.` };
    } catch (err) {
      await loadDeliveryData().catch(() => {});
      return { ok: false, message: err instanceof Error ? err.message : 'OTP verification failed.' };
    }
  };

  const updatePlatformFee = async (fee: number) => {
    await apiRequest('/admin/charges', { method: 'PUT', body: { amountInr: Math.max(0, fee) } });
    await loadAdminData();
  };

  const toggleAd = async (adId: string) => {
    await apiRequest(`/admin/ads/${adId}/status`, { method: 'PATCH' });
    await loadAdminData();
  };

  const createAd = async (params: {
    title: string;
    subtitle: string;
    placement: string;
    activeWindow: string;
    imageFile?: File;
  }) => {
    try {
      const form = new FormData();
      form.append('title', params.title.trim());
      form.append('subtitle', params.subtitle.trim());
      form.append('placement', params.placement.trim() || 'Customer Home');
      form.append('activeWindow', params.activeWindow.trim() || 'All day');
      if (params.imageFile) form.append('image', params.imageFile);

      await apiRequest('/admin/ads', { method: 'POST', body: form, isFormData: true });
      await loadAdminData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to create ad.' };
    }
  };

  const toggleAccountStatus = async (account: ManagedAccount) => {
    const nextStatus =
      account.status === 'Suspended' ? (account.role === 'Customer' ? 'Verified' : 'Active') : 'Suspended';
    await apiRequest(`/admin/users/${account.id}/status`, {
      method: 'PATCH',
      body: { status: nextStatus },
    });
    await loadAdminData();
  };

  const updateAccountRole = async (accountId: string, role: ManagedAccount['role']) => {
    await apiRequest(`/admin/users/${accountId}/role`, {
      method: 'PATCH',
      body: { role: mapRoleToBackend(role) },
    });
    await loadAdminData();
  };

  const createRestaurant = async (params: {
    name: string;
    meetingContext: string;
    deliveryFee: number;
    managerEmail: string;
  }) => {
    try {
      await apiRequest('/admin/restaurants', {
        method: 'POST',
        body: {
          name: params.name.trim(),
          meetingContext: params.meetingContext.trim(),
          deliveryFeeInr: params.deliveryFee,
          managerEmail: params.managerEmail.trim(),
        },
      });
      await loadAdminData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to create restaurant.' };
    }
  };

  const toggleRestaurantStatus = async (restaurantId: string) => {
    await apiRequest(`/admin/restaurants/${restaurantId}/status`, { method: 'PATCH' });
    await loadAdminData();
  };

  const createDeliveryStaff = async (params: {
    name: string;
    email: string;
    handle: string;
    password?: string;
  }) => {
    try {
      await apiRequest('/admin/delivery-staff', {
        method: 'POST',
        body: params,
      });
      await loadAdminData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to create delivery staff.' };
    }
  };

  const toggleDeliveryStaffStatus = async (staffId: string) => {
    await apiRequest(`/admin/delivery-staff/${staffId}/status`, { method: 'PATCH' });
    await loadAdminData();
  };

  const assignDeliveryBoyToOrder = async (orderId: string, staffId: string) => {
    try {
      await apiRequest(`/admin/orders/${orderId}/assign`, {
        method: 'POST',
        body: { deliveryBoyId: staffId },
      });
      await loadAdminData();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Assignment failed.' };
    }
  };

  return (
    <RitualsContext.Provider
      value={{
        ...state,
        now,
        navigate,
        redirectToLogin,
        fetchGroupById,
        setActiveStore,
        getStoreDeliveryFee,
        refreshAllData,
        loginWithCredentials,
        logout,
        requestRegistrationOtp,
        resendRegistrationOtp,
        verifyRegistrationOtp,
        updateProfile,
        addToCart,
        updateCartQty,
        replaceCartWithItems,
        placeIndividualOrder,
        createGroupOrder,
        joinGroupWithCart,
        updateGroupParticipantItems,
        leaveGroup,
        lockGroupForKitchen,
        fetchHostGroupOtp,
        fetchOrderOtp,
        toggleFollowUser,
        lookupUserByHandle,
        markAllNotificationsRead,
        markNotificationRead,
        advanceRestaurantOrder,
        toggleProductStatus,
        addProduct,
        editProduct,
        updateDeliveryStatus,
        verifyDeliveryOtp,
        updatePlatformFee,
        toggleAd,
        createAd,
        toggleAccountStatus,
        updateAccountRole,
        createRestaurant,
        toggleRestaurantStatus,
        createDeliveryStaff,
        toggleDeliveryStaffStatus,
        assignDeliveryBoyToOrder,
      }}
    >
      {children}
    </RitualsContext.Provider>
  );
}

export function useRituals() {
  const ctx = useContext(RitualsContext);
  if (!ctx) throw new Error('useRituals must be used inside RitualsProvider');
  return ctx;
}
