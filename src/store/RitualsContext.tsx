import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_ACCOUNTS,
  INITIAL_ADS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CAMPUS_USERS,
  INITIAL_CART,
  INITIAL_DELIVERY_ASSIGNMENTS,
  INITIAL_DELIVERY_STAFF,
  INITIAL_HISTORICAL_GROUP_RUNS,
  INITIAL_INDIVIDUAL_ORDERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PRODUCTS,
  INITIAL_RESTAURANTS,
  INITIAL_RESTAURANT_ORDERS,
  INITIAL_SESSION,
  createInitialGroupOrders,
} from '../data/seedData';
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

export interface HistoricalGroupRun {
  id: string;
  code: string;
  store: StoreName;
  summary: string;
  totalPaid: number;
  dateLabel: string;
  statusLabel: string;
  offlinePaymentMode: OfflinePaymentMode;
  reorderItems: CartItem[];
}

interface PersistedState {
  session: CurrentSession;
  route: AppRoute;
  activeStore: StoreName;
  activeGroupId: string;
  restaurants: RestaurantRecord[];
  deliveryStaff: DeliveryStaff[];
  products: Product[];
  cart: CartItem[];
  campusUsers: CampusUser[];
  groupOrders: GroupOrder[];
  historicalGroupRuns: HistoricalGroupRun[];
  individualOrders: IndividualOrder[];
  notifications: NotificationItem[];
  restaurantOrders: RestaurantIncomingOrder[];
  deliveryAssignments: DeliveryAssignment[];
  platformFee: number;
  ads: CampusAd[];
  accounts: ManagedAccount[];
  auditLogs: AuditLogEntry[];
}

const STORAGE_KEY = 'rituals_campus_app_v2';

export const ROUTE_TO_PATH: Record<AppRoute, string> = {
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

export function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = (Object.entries(ROUTE_TO_PATH) as [AppRoute, string][]).find(([, p]) => p === clean);
  return match ? match[0] : 'customer-home';
}

function buildInitialState(): PersistedState {
  const now = Date.now();
  return {
    session: INITIAL_SESSION,
    route: pathToRoute(typeof window !== 'undefined' ? window.location.pathname : '/'),
    activeStore: 'Canteen Express',
    activeGroupId: 'grp-409',
    restaurants: INITIAL_RESTAURANTS,
    deliveryStaff: INITIAL_DELIVERY_STAFF,
    products: INITIAL_PRODUCTS,
    cart: INITIAL_CART,
    campusUsers: INITIAL_CAMPUS_USERS,
    groupOrders: createInitialGroupOrders(now),
    historicalGroupRuns: INITIAL_HISTORICAL_GROUP_RUNS,
    individualOrders: INITIAL_INDIVIDUAL_ORDERS,
    notifications: INITIAL_NOTIFICATIONS,
    restaurantOrders: INITIAL_RESTAURANT_ORDERS,
    deliveryAssignments: INITIAL_DELIVERY_ASSIGNMENTS,
    platformFee: 5,
    ads: INITIAL_ADS,
    accounts: INITIAL_ACCOUNTS,
    auditLogs: INITIAL_AUDIT_LOGS,
  };
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const urlRoute = pathToRoute(window.location.pathname);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const fresh = buildInitialState();
    return {
      ...fresh,
      ...parsed,
      route: window.location.pathname !== '/' ? urlRoute : parsed.route ?? fresh.route,
      restaurants: parsed.restaurants?.length ? parsed.restaurants : fresh.restaurants,
      deliveryStaff: parsed.deliveryStaff?.length ? parsed.deliveryStaff : fresh.deliveryStaff,
      groupOrders: parsed.groupOrders?.length ? parsed.groupOrders : fresh.groupOrders,
    };
  } catch {
    return buildInitialState();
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

interface RitualsContextValue extends PersistedState {
  now: number;
  navigate: (route: AppRoute, options?: { groupId?: string; store?: StoreName }) => void;
  setActiveStore: (store: StoreName) => void;
  getStoreDeliveryFee: (store: StoreName) => number;
  loginAsRole: (role: UserRole, email?: string) => { ok: boolean; error?: string };
  registerCustomer: (name: string, handle: string, email: string) => { ok: boolean; error?: string };
  checkRegistrationConflict: (email: string, handle: string) => string | null;
  updateProfile: (name: string, bio: string) => void;
  addToCart: (product: Product, qty?: number) => { ok: boolean; message?: string };
  updateCartQty: (productId: string, delta: number) => void;
  replaceCartWithItems: (items: CartItem[], store?: StoreName) => void;
  placeIndividualOrder: (params?: { meetingPoint?: string; paymentMode?: OfflinePaymentMode }) => IndividualOrder | null;
  createGroupOrder: (params: {
    store: StoreName;
    meetingPoint: string;
    windowMinutes: number;
    paymentMode?: OfflinePaymentMode;
  }) => { ok: boolean; group?: GroupOrder; error?: string };
  joinGroupWithCart: (groupId: string) => { ok: boolean; message: string };
  updateGroupParticipantItems: (groupId: string, items: GroupParticipantItem[]) => { ok: boolean; message: string };
  leaveGroup: (groupId: string) => { ok: boolean; message: string };
  lockGroupForKitchen: (groupId: string) => void;
  toggleFollowUser: (handle: string) => { ok: boolean; error?: string };
  lookupUserByHandle: (handle: string) => CampusUser | null;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  advanceRestaurantOrder: (orderId: string, staffId?: string) => void;
  toggleProductStatus: (productId: string) => void;
  addProduct: (params: {
    name: string;
    price: number;
    store: StoreName;
    description?: string;
    imageUrl?: string;
  }) => void;
  editProduct: (
    productId: string,
    updates: { name: string; price: number; description: string; available: boolean; imageUrl?: string }
  ) => void;
  updateDeliveryStatus: (assignmentId: string, nextStatus: DeliveryStatus) => { ok: boolean; message: string };
  verifyDeliveryOtp: (assignmentId: string, otp: string) => { ok: boolean; message: string };
  updatePlatformFee: (fee: number) => void;
  toggleAd: (adId: string) => void;
  createAd: (params: { title: string; subtitle: string; placement: string; activeWindow: string; imageUrl?: string }) => void;
  toggleAccountStatus: (accountId: string) => void;
  updateAccountRole: (accountId: string, role: ManagedAccount['role']) => void;
  createRestaurant: (params: { name: string; meetingContext: string; deliveryFee: number; managerEmail: string }) => void;
  toggleRestaurantStatus: (restaurantId: string) => void;
  createDeliveryStaff: (params: { name: string; email: string; handle: string }) => void;
  toggleDeliveryStaffStatus: (staffId: string) => void;
  assignDeliveryBoyToOrder: (orderId: string, staffId: string) => void;
  resetDemoData: () => void;
}

const RitualsContext = createContext<RitualsContextValue | null>(null);

export function RitualsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadPersistedState);
  const [now, setNow] = useState<number>(() => Date.now());

  // Keep browser URL synced with popstate
  useEffect(() => {
    const onPopState = () => {
      const nextRoute = pathToRoute(window.location.pathname);
      setState((prev) => ({ ...prev, route: nextRoute }));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Backend-authoritative timer tick + automatic group deadline closure (FR-GRP-05 / NFR-REL-01)
  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);

      setState((prev) => {
        const expiredOpen = prev.groupOrders.filter((g) => g.status === 'open' && g.deadlineAt <= current);
        if (expiredOpen.length === 0) return prev;

        const closedTimeLabel = new Date(current).toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
        });

        const newIncoming: RestaurantIncomingOrder[] = [];
        expiredOpen.forEach((group) => {
          const exists = prev.restaurantOrders.some((r) => r.groupId === group.id);
          if (!exists) {
            const agg = new Map<string, number>();
            let itemsSubtotal = 0;
            group.participants.forEach((p) => {
              p.items.forEach((item) => {
                itemsSubtotal += item.price * item.qty;
                agg.set(item.name, (agg.get(item.name) ?? 0) + item.qty);
              });
            });
            newIncoming.push({
              id: `rest-${group.id}`,
              label: `Group ${group.code} · ${group.participants.length} participants`,
              isGroup: true,
              groupId: group.id,
              customerOrHostName: `Host: ${group.hostName}`,
              customerOrHostHandle: group.hostHandle,
              meetingPoint: group.meetingPoint,
              store: group.store,
              items: Array.from(agg.entries()).map(([name, qty]) => ({ name, qty })),
              total: itemsSubtotal + group.deliveryFee,
              status: 'Pending Accept',
              otp: group.otp,
            });
          }
        });

        return {
          ...prev,
          groupOrders: prev.groupOrders.map((g) =>
            g.status === 'open' && g.deadlineAt <= current
              ? { ...g, status: 'preparing', closedAtLabel: closedTimeLabel }
              : g
          ),
          restaurantOrders: [...newIncoming, ...prev.restaurantOrders],
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const navigate = (route: AppRoute, options?: { groupId?: string; store?: StoreName }) => {
    const targetPath = ROUTE_TO_PATH[route] ?? '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setState((prev) => ({
      ...prev,
      route,
      activeGroupId: options?.groupId ?? prev.activeGroupId,
      activeStore: options?.store ?? prev.activeStore,
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setActiveStore = (store: StoreName) => {
    setState((prev) => ({ ...prev, activeStore: store }));
  };

  const getStoreDeliveryFee = (store: StoreName) => {
    const match = state.restaurants.find((r) => r.name === store);
    return match ? match.deliveryFee : 40;
  };

  const loginAsRole = (role: UserRole, email?: string): { ok: boolean; error?: string } => {
    const cleanEmail = email?.trim().toLowerCase();
    if (cleanEmail) {
      const matchedAcc = state.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
      if (matchedAcc && matchedAcc.status === 'Suspended') {
        return { ok: false, error: 'This account is suspended. Please contact a platform administrator.' };
      }
    }

    const roleMeta: Record<
      UserRole,
      { name: string; handle: string; defaultEmail: string; bio: string; initials: string; route: AppRoute }
    > = {
      customer: {
        name: 'Ananya Sharma',
        handle: '@ananya_24',
        defaultEmail: 'customer@rituals.local',
        bio: 'B.Tech CSE · Block B Hostel',
        initials: 'AS',
        route: 'customer-home',
      },
      restaurant: {
        name: 'Canteen Express Manager',
        handle: '@canteen_mgr',
        defaultEmail: 'manager@rituals.local',
        bio: 'Partner Kitchen Operations',
        initials: 'CE',
        route: 'restaurant',
      },
      delivery: {
        name: 'Vikram Singh',
        handle: '@vikram_del',
        defaultEmail: 'delivery@rituals.local',
        bio: 'Campus Handoff Fleet',
        initials: 'VS',
        route: 'delivery',
      },
      admin: {
        name: 'Platform Admin',
        handle: '@admin',
        defaultEmail: 'admin@rituals.local',
        bio: 'Rituals Operations & Governance',
        initials: 'AD',
        route: 'admin',
      },
    };
    const meta = roleMeta[role];
    const targetPath = ROUTE_TO_PATH[meta.route];
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setState((prev) => ({
      ...prev,
      session: {
        role,
        name: meta.name,
        handle: meta.handle,
        email: email?.trim() || meta.defaultEmail,
        bio: meta.bio,
        initials: meta.initials,
      },
      route: meta.route,
    }));
    return { ok: true };
  };

  const checkRegistrationConflict = (email: string, handle: string): string | null => {
    const cleanEmail = email.trim().toLowerCase();
    const rawHandle = handle.trim().toLowerCase();
    const cleanHandle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;

    if (state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return 'An account with this email address already exists.';
    }
    if (
      state.accounts.some((a) => a.identifier.toLowerCase() === cleanHandle) ||
      state.campusUsers.some((u) => u.handle.toLowerCase() === cleanHandle)
    ) {
      return 'This public User ID is already taken. Please choose another handle.';
    }
    return null;
  };

  const registerCustomer = (name: string, handle: string, email: string): { ok: boolean; error?: string } => {
    const conflict = checkRegistrationConflict(email, handle);
    if (conflict) {
      return { ok: false, error: conflict };
    }
    const cleanHandle = handle.trim().startsWith('@') ? handle.trim() : `@${handle.trim()}`;
    const cleanName = name.trim() || 'New Student';
    const parts = cleanName.split(/\s+/);
    const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : cleanName.slice(0, 2).toUpperCase();

    const newAcc: ManagedAccount = {
      id: `acc-${Date.now()}`,
      name: cleanName,
      identifier: cleanHandle,
      email: email.trim(),
      role: 'Customer',
      status: 'Verified',
    };

    const targetPath = ROUTE_TO_PATH['customer-home'];
    window.history.pushState({}, '', targetPath);

    setState((prev) => ({
      ...prev,
      accounts: [newAcc, ...prev.accounts],
      session: {
        role: 'customer',
        name: cleanName,
        handle: cleanHandle,
        email: email.trim(),
        bio: 'Campus Member',
        initials,
      },
      route: 'customer-home',
    }));
    return { ok: true };
  };

  const updateProfile = (name: string, bio: string) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const parts = cleanName.split(/\s+/);
    const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : cleanName.slice(0, 2).toUpperCase();
    setState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        name: cleanName,
        bio: bio.trim(),
        initials,
      },
    }));
  };

  const addToCart = (product: Product, qty = 1): { ok: boolean; message?: string } => {
    if (!product.available) {
      return { ok: false, message: 'Unavailable products cannot be added to cart.' };
    }
    if (qty < 1 || !Number.isInteger(qty)) {
      return { ok: false, message: 'Quantity must be a positive integer.' };
    }
    setState((prev) => {
      const existing = prev.cart.find((item) => item.productId === product.id);
      const nextCart = existing
        ? prev.cart.map((item) => (item.productId === product.id ? { ...item, qty: item.qty + qty } : item))
        : [
            ...prev.cart,
            {
              productId: product.id,
              name: product.name,
              price: product.price,
              qty,
              store: product.store,
            },
          ];
      return { ...prev, cart: nextCart };
    });
    return { ok: true };
  };

  const updateCartQty = (productId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart
        .map((item) => (item.productId === productId ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0),
    }));
  };

  const replaceCartWithItems = (items: CartItem[], store?: StoreName) => {
    window.history.pushState({}, '', ROUTE_TO_PATH['customer-home']);
    setState((prev) => ({
      ...prev,
      cart: items,
      activeStore: store ?? prev.activeStore,
      route: 'customer-home',
    }));
  };

  const placeIndividualOrder = (params?: {
    meetingPoint?: string;
    paymentMode?: OfflinePaymentMode;
  }): IndividualOrder | null => {
    if (state.cart.length === 0) return null;
    const meetingPoint = params?.meetingPoint?.trim() || 'Admin Block Arch';
    const offlinePaymentMode = params?.paymentMode ?? 'Cash at meeting point';

    const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    const store = state.cart[0]?.store ?? state.activeStore;
    const deliveryFee = getStoreDeliveryFee(store);
    const platformFee = state.platformFee;
    const total = subtotal + platformFee + deliveryFee;
    const num = Math.floor(8821 + Math.random() * 900);
    const code = `#ORD-${num}`;
    const otp = String(Math.floor(1000 + Math.random() * 9000));

    const newOrder: IndividualOrder = {
      id: `ord-${num}`,
      code,
      store,
      customerName: state.session.name,
      customerHandle: state.session.handle,
      meetingPoint,
      offlinePaymentMode,
      items: state.cart.map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
      subtotal,
      platformFee,
      deliveryFee,
      total,
      status: 'Pending Accept',
      createdAtLabel: 'Just now',
      otp,
    };

    const incomingOrder: RestaurantIncomingOrder = {
      id: `rest-${num}`,
      label: `Individual ${code}`,
      isGroup: false,
      customerOrHostName: state.session.name,
      customerOrHostHandle: state.session.handle,
      meetingPoint,
      store,
      items: state.cart.map((i) => ({ name: i.name, qty: i.qty })),
      total,
      status: 'Pending Accept',
      otp,
    };

    setState((prev) => ({
      ...prev,
      individualOrders: [newOrder, ...prev.individualOrders],
      restaurantOrders: [incomingOrder, ...prev.restaurantOrders],
    }));

    return newOrder;
  };

  const createGroupOrder = ({
    store,
    meetingPoint,
    windowMinutes,
    paymentMode = 'Cash at meeting point',
  }: {
    store: StoreName;
    meetingPoint: string;
    windowMinutes: number;
    paymentMode?: OfflinePaymentMode;
  }): { ok: boolean; group?: GroupOrder; error?: string } => {
    if (!Number.isFinite(windowMinutes) || windowMinutes < 1) {
      return { ok: false, error: 'Join deadline must be at least 1 minute in the future.' };
    }
    if (!meetingPoint.trim()) {
      return { ok: false, error: 'Please specify a common campus meeting point.' };
    }

    const num = Math.floor(411 + Math.random() * 500);
    const id = `grp-${num}`;
    const code = `#GRP-${num}`;
    const otp = String(Math.floor(1000 + Math.random() * 9000));
    const current = Date.now();
    const deadlineAt = current + windowMinutes * 60 * 1000;
    const closeDate = new Date(deadlineAt);
    const closesAtLabel = `Closes at ${closeDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} IST`;

    const hostItems =
      state.cart.length > 0
        ? state.cart.map((i) => ({ name: i.name, qty: i.qty, price: i.price }))
        : [{ name: 'Masala Bun & Chai', qty: 1, price: 45 }];

    const newGroup: GroupOrder = {
      id,
      code,
      store,
      hostName: state.session.name,
      hostHandle: state.session.handle,
      meetingPoint: meetingPoint.trim(),
      deliveryFee: getStoreDeliveryFee(store),
      platformFeeSnapshot: state.platformFee,
      offlinePaymentMode: paymentMode,
      deadlineAt,
      closesAtLabel,
      status: 'open',
      otp,
      participants: [
        {
          name: state.session.name,
          handle: state.session.handle,
          initials: state.session.initials,
          isHost: true,
          joinedAtLabel: new Date(current).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
          joinedAtMs: current,
          items: hostItems,
        },
      ],
    };

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      hostName: state.session.name,
      hostHandle: state.session.handle,
      store,
      meetingPoint: newGroup.meetingPoint,
      groupId: id,
      timeAgo: 'Just now',
      unread: true,
      kind: 'group_open',
    };

    window.history.pushState({}, '', ROUTE_TO_PATH['group-detail']);

    setState((prev) => ({
      ...prev,
      groupOrders: [newGroup, ...prev.groupOrders],
      notifications: [newNotif, ...prev.notifications],
      activeGroupId: id,
      route: 'group-detail',
    }));

    return { ok: true, group: newGroup };
  };

  const joinGroupWithCart = (groupId: string): { ok: boolean; message: string } => {
    const group = state.groupOrders.find((g) => g.id === groupId);
    if (!group) return { ok: false, message: 'Group order not found.' };
    if (group.status !== 'open' || group.deadlineAt <= Date.now()) {
      return { ok: false, message: 'Deadline reached. Late joins and edits are rejected.' };
    }
    if (state.cart.length === 0) {
      return { ok: false, message: 'Add items to your cart first to join or update your items.' };
    }

    const itemsFromCart = state.cart.map((i) => ({ name: i.name, qty: i.qty, price: i.price }));
    const current = Date.now();
    const nowLabel = new Date(current).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

    setState((prev) => ({
      ...prev,
      groupOrders: prev.groupOrders.map((g) => {
        if (g.id !== groupId) return g;
        const exists = g.participants.some((p) => p.handle === prev.session.handle);
        if (exists) {
          return {
            ...g,
            participants: g.participants.map((p) =>
              p.handle === prev.session.handle ? { ...p, items: itemsFromCart, joinedAtLabel: nowLabel } : p
            ),
          };
        }
        return {
          ...g,
          participants: [
            ...g.participants,
            {
              name: prev.session.name,
              handle: prev.session.handle,
              initials: prev.session.initials,
              isHost: false,
              joinedAtLabel: nowLabel,
              joinedAtMs: current,
              items: itemsFromCart,
            },
          ],
        };
      }),
    }));

    return { ok: true, message: 'Your items have been synced to the group order.' };
  };

  const updateGroupParticipantItems = (
    groupId: string,
    items: GroupParticipantItem[]
  ): { ok: boolean; message: string } => {
    const group = state.groupOrders.find((g) => g.id === groupId);
    if (!group) return { ok: false, message: 'Group order not found.' };
    if (group.status !== 'open' || group.deadlineAt <= Date.now()) {
      return { ok: false, message: 'Group order is closed; item changes are no longer accepted.' };
    }
    const cleanItems = items.filter((i) => i.qty > 0);
    if (cleanItems.length === 0) {
      return { ok: false, message: 'Keep at least one item in your order or leave the group.' };
    }

    const current = Date.now();
    const nowLabel = new Date(current).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

    setState((prev) => ({
      ...prev,
      groupOrders: prev.groupOrders.map((g) => {
        if (g.id !== groupId) return g;
        const exists = g.participants.some((p) => p.handle === prev.session.handle);
        if (exists) {
          return {
            ...g,
            participants: g.participants.map((p) =>
              p.handle === prev.session.handle ? { ...p, items: cleanItems, joinedAtLabel: nowLabel } : p
            ),
          };
        }
        return {
          ...g,
          participants: [
            ...g.participants,
            {
              name: prev.session.name,
              handle: prev.session.handle,
              initials: prev.session.initials,
              isHost: false,
              joinedAtLabel: nowLabel,
              joinedAtMs: current,
              items: cleanItems,
            },
          ],
        };
      }),
    }));
    return { ok: true, message: 'Participant items updated and fee split recalculated.' };
  };

  const leaveGroup = (groupId: string): { ok: boolean; message: string } => {
    const group = state.groupOrders.find((g) => g.id === groupId);
    if (!group) return { ok: false, message: 'Group order not found.' };
    if (group.status !== 'open' || group.deadlineAt <= Date.now()) {
      return { ok: false, message: 'Cannot leave after the group join deadline has closed.' };
    }
    if (group.hostHandle === state.session.handle) {
      return { ok: false, message: 'Host cannot leave their own group order.' };
    }

    setState((prev) => ({
      ...prev,
      groupOrders: prev.groupOrders.map((g) =>
        g.id === groupId
          ? { ...g, participants: g.participants.filter((p) => p.handle !== prev.session.handle) }
          : g
      ),
    }));
    return { ok: true, message: 'You left the group order. Delivery fee shares were recalculated.' };
  };

  const lockGroupForKitchen = (groupId: string) => {
    const group = state.groupOrders.find((g) => g.id === groupId);
    if (!group || group.status !== 'open') return;

    const aggregated = new Map<string, number>();
    let itemsSubtotal = 0;
    group.participants.forEach((p) => {
      p.items.forEach((item) => {
        itemsSubtotal += item.price * item.qty;
        aggregated.set(item.name, (aggregated.get(item.name) ?? 0) + item.qty);
      });
    });

    const incoming: RestaurantIncomingOrder = {
      id: `rest-${group.id}`,
      label: `Group ${group.code} · ${group.participants.length} participants`,
      isGroup: true,
      groupId: group.id,
      customerOrHostName: `Host: ${group.hostName}`,
      customerOrHostHandle: group.hostHandle,
      meetingPoint: group.meetingPoint,
      store: group.store,
      items: Array.from(aggregated.entries()).map(([name, qty]) => ({ name, qty })),
      total: itemsSubtotal + group.deliveryFee,
      status: 'Pending Accept',
      otp: group.otp,
    };

    const closedTime = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

    setState((prev) => ({
      ...prev,
      groupOrders: prev.groupOrders.map((g) =>
        g.id === groupId ? { ...g, status: 'preparing', closedAtLabel: closedTime } : g
      ),
      restaurantOrders: [incoming, ...prev.restaurantOrders],
    }));
  };

  const toggleFollowUser = (handle: string): { ok: boolean; error?: string } => {
    if (handle.toLowerCase() === state.session.handle.toLowerCase()) {
      return { ok: false, error: 'You cannot follow your own account.' };
    }
    setState((prev) => ({
      ...prev,
      campusUsers: prev.campusUsers.map((u) => (u.handle === handle ? { ...u, isFollowing: !u.isFollowing } : u)),
    }));
    return { ok: true };
  };

  const lookupUserByHandle = (rawHandle: string): CampusUser | null => {
    const clean = rawHandle.trim().toLowerCase();
    if (!clean) return null;
    const normalized = clean.startsWith('@') ? clean : `@${clean}`;
    return state.campusUsers.find((u) => u.handle.toLowerCase() === normalized) ?? null;
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, unread: false } : n)),
    }));
  };

  const advanceRestaurantOrder = (orderId: string, staffId?: string) => {
    setState((prev) => {
      const target = prev.restaurantOrders.find((o) => o.id === orderId);
      if (!target) return prev;

      let nextStatus = target.status;
      let nextAssignments = prev.deliveryAssignments;

      if (target.status === 'Pending Accept') {
        nextStatus = 'Preparing';
      } else if (target.status === 'Preparing') {
        nextStatus = 'Ready for Pickup';
        const chosenStaff =
          prev.deliveryStaff.find((s) => s.id === (staffId || target.assignedDeliveryBoyId)) ??
          prev.deliveryStaff.find((s) => s.active) ??
          prev.deliveryStaff[0];

        const delNum = Math.floor(220 + Math.random() * 700);
        const refCode = target.label.split(' · ')[0];
        const alreadyAssigned = prev.deliveryAssignments.some((d) => d.referenceCode === refCode);
        if (!alreadyAssigned && chosenStaff) {
          const newAssignment: DeliveryAssignment = {
            id: `del-${delNum}`,
            code: `#DEL-${delNum}`,
            referenceCode: refCode,
            store: target.store,
            meetingPoint: target.meetingPoint,
            hostName: target.customerOrHostName.replace(/^Host:\s*/, ''),
            hostHandle: target.customerOrHostHandle,
            deliveryBoyId: chosenStaff.id,
            deliveryBoyName: chosenStaff.name,
            itemsSummary: target.items.map((i) => `${i.qty}× ${i.name}`),
            cashToCollect: target.total,
            otp: target.otp,
            failedAttempts: 0,
            status: 'Assigned',
          };
          nextAssignments = [newAssignment, ...prev.deliveryAssignments];
        }
      }

      return {
        ...prev,
        restaurantOrders: prev.restaurantOrders.map((o) =>
          o.id === orderId ? { ...o, status: nextStatus, assignedDeliveryBoyId: staffId ?? o.assignedDeliveryBoyId } : o
        ),
        deliveryAssignments: nextAssignments,
        groupOrders: target.groupId
          ? prev.groupOrders.map((g) =>
              g.id === target.groupId ? { ...g, status: nextStatus === 'Ready for Pickup' ? 'ready' : 'preparing' } : g
            )
          : prev.groupOrders,
        individualOrders: !target.isGroup
          ? prev.individualOrders.map((o) =>
              target.label.includes(o.code) ? { ...o, status: nextStatus } : o
            )
          : prev.individualOrders,
      };
    });
  };

  const toggleProductStatus = (productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === productId ? { ...p, available: !p.available } : p)),
    }));
  };

  const addProduct = ({
    name,
    price,
    store,
    description,
    imageUrl,
  }: {
    name: string;
    price: number;
    store: StoreName;
    description?: string;
    imageUrl?: string;
  }) => {
    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      store,
      name: name.trim(),
      price,
      description: description?.trim() || 'Freshly added campus kitchen special.',
      available: true,
      imageUrl,
      visualTone: store === 'Juice & Fruit Bar' ? 'citrus' : 'mart',
    };
    setState((prev) => ({
      ...prev,
      products: [newProduct, ...prev.products],
    }));
  };

  const editProduct = (
    productId: string,
    updates: { name: string; price: number; description: string; available: boolean; imageUrl?: string }
  ) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId
          ? {
              ...p,
              name: updates.name.trim(),
              price: updates.price,
              description: updates.description.trim(),
              available: updates.available,
              imageUrl: updates.imageUrl !== undefined ? updates.imageUrl : p.imageUrl,
            }
          : p
      ),
    }));
  };

  const updateDeliveryStatus = (assignmentId: string, nextStatus: DeliveryStatus): { ok: boolean; message: string } => {
    const target = state.deliveryAssignments.find((a) => a.id === assignmentId);
    if (!target) return { ok: false, message: 'Assignment not found.' };

    const validTransitions: Record<DeliveryStatus, DeliveryStatus[]> = {
      Assigned: ['Picked Up'],
      'Picked Up': ['Out for Delivery'],
      'Out for Delivery': [],
      'Delivered · OTP Verified': [],
    };

    if (!validTransitions[target.status].includes(nextStatus)) {
      return { ok: false, message: 'Out-of-sequence status transition rejected.' };
    }

    setState((prev) => ({
      ...prev,
      deliveryAssignments: prev.deliveryAssignments.map((a) =>
        a.id === assignmentId ? { ...a, status: nextStatus } : a
      ),
      groupOrders: prev.groupOrders.map((g) =>
        target.referenceCode.includes(g.code) && nextStatus === 'Out for Delivery'
          ? { ...g, status: 'out_for_delivery' }
          : g
      ),
      individualOrders: prev.individualOrders.map((o) =>
        target.referenceCode.includes(o.code) && nextStatus === 'Out for Delivery'
          ? { ...o, status: 'Out for Delivery' }
          : o
      ),
    }));
    return { ok: true, message: `Delivery status updated to ${nextStatus}.` };
  };

  const verifyDeliveryOtp = (assignmentId: string, otp: string): { ok: boolean; message: string } => {
    const assignment = state.deliveryAssignments.find((a) => a.id === assignmentId);
    if (!assignment) return { ok: false, message: 'Assignment not found.' };
    if (assignment.status === 'Delivered · OTP Verified') {
      return { ok: false, message: 'Completed delivery OTP cannot be reused.' };
    }
    if (assignment.failedAttempts >= 3) {
      return {
        ok: false,
        message: 'Maximum OTP retry attempts reached (3/3). Please contact Operations/Admin.',
      };
    }

    if (otp.trim() !== assignment.otp) {
      const nextAttempts = assignment.failedAttempts + 1;
      setState((prev) => ({
        ...prev,
        deliveryAssignments: prev.deliveryAssignments.map((a) =>
          a.id === assignmentId ? { ...a, failedAttempts: nextAttempts } : a
        ),
      }));
      return {
        ok: false,
        message: `Invalid delivery OTP (${nextAttempts}/3 attempts used). Please ask ${assignment.hostHandle} to check their in-app code.`,
      };
    }

    const completedTime = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    setState((prev) => ({
      ...prev,
      deliveryAssignments: prev.deliveryAssignments.map((a) =>
        a.id === assignmentId
          ? { ...a, status: 'Delivered · OTP Verified', completedAtLabel: `Completed at ${completedTime}` }
          : a
      ),
      groupOrders: prev.groupOrders.map((g) =>
        assignment.referenceCode.includes(g.code) ? { ...g, status: 'delivered' } : g
      ),
      individualOrders: prev.individualOrders.map((o) =>
        assignment.referenceCode.includes(o.code) ? { ...o, status: 'Delivered · OTP verified' } : o
      ),
    }));

    return {
      ok: true,
      message: `OTP verified! Delivery ${assignment.code} marked complete. Host and participants notified.`,
    };
  };

  const updatePlatformFee = (fee: number) => {
    const cleanFee = Math.max(0, Math.round(fee));
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      actor: state.session.email || 'admin@rituals.local',
      actorRole: state.session.role,
      action: `updated Platform Fee to ₹${cleanFee}`,
      target: 'AdditionalCharge',
      beforeAfter: `₹${state.platformFee} → ₹${cleanFee}`,
      timestamp: 'Just now',
    };
    setState((prev) => ({
      ...prev,
      platformFee: cleanFee,
      auditLogs: [entry, ...prev.auditLogs],
    }));
  };

  const toggleAd = (adId: string) => {
    setState((prev) => {
      const target = prev.ads.find((a) => a.id === adId);
      const nextActive = target ? !target.active : true;
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}`,
        actor: prev.session.email || 'admin@rituals.local',
        actorRole: prev.session.role,
        action: `${nextActive ? 'activated' : 'deactivated'} ad ${target?.title ?? ''}`,
        target: `Advertisement:${adId}`,
        beforeAfter: `${target?.active ? 'Active' : 'Inactive'} → ${nextActive ? 'Active' : 'Inactive'}`,
        timestamp: 'Just now',
      };
      return {
        ...prev,
        ads: prev.ads.map((a) => (a.id === adId ? { ...a, active: !a.active } : a)),
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
  };

  const createAd = (params: {
    title: string;
    subtitle: string;
    placement: string;
    activeWindow: string;
    imageUrl?: string;
  }) => {
    const newAd: CampusAd = {
      id: `ad-${Date.now()}`,
      title: params.title.trim(),
      subtitle: params.subtitle.trim(),
      placement: params.placement.trim() || 'Customer Home',
      activeWindow: params.activeWindow.trim() || 'All day',
      active: true,
      imageUrl: params.imageUrl,
    };
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      actor: state.session.email || 'admin@rituals.local',
      actorRole: state.session.role,
      action: `created advertisement ${newAd.title}`,
      target: `Advertisement:${newAd.id}`,
      beforeAfter: 'New → Active',
      timestamp: 'Just now',
    };
    setState((prev) => ({
      ...prev,
      ads: [newAd, ...prev.ads],
      auditLogs: [entry, ...prev.auditLogs],
    }));
  };

  const toggleAccountStatus = (accountId: string) => {
    setState((prev) => {
      const target = prev.accounts.find((a) => a.id === accountId);
      if (!target) return prev;
      const isSuspended = target.status === 'Suspended';
      const nextStatus: ManagedAccount['status'] = isSuspended
        ? target.role === 'Customer'
          ? 'Verified'
          : 'Active'
        : 'Suspended';
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}`,
        actor: prev.session.email || 'admin@rituals.local',
        actorRole: prev.session.role,
        action: `${isSuspended ? 'reactivated' : 'suspended'} ${target.name} (${target.identifier})`,
        target: `User:${target.identifier}`,
        beforeAfter: `${target.status} → ${nextStatus}`,
        timestamp: 'Just now',
      };
      return {
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === accountId ? { ...a, status: nextStatus } : a)),
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
  };

  const updateAccountRole = (accountId: string, role: ManagedAccount['role']) => {
    setState((prev) => {
      const target = prev.accounts.find((a) => a.id === accountId);
      if (!target || target.role === role) return prev;
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}`,
        actor: prev.session.email || 'admin@rituals.local',
        actorRole: prev.session.role,
        action: `changed role for ${target.name}`,
        target: `User:${target.identifier}`,
        beforeAfter: `${target.role} → ${role}`,
        timestamp: 'Just now',
      };
      return {
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === accountId ? { ...a, role } : a)),
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
  };

  const createRestaurant = (params: {
    name: string;
    meetingContext: string;
    deliveryFee: number;
    managerEmail: string;
  }) => {
    const newRest: RestaurantRecord = {
      id: `rest-${Date.now()}`,
      name: params.name.trim(),
      meetingContext: params.meetingContext.trim(),
      deliveryFee: Math.max(0, Math.round(params.deliveryFee)),
      managerEmail: params.managerEmail.trim(),
      active: true,
    };
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      actor: state.session.email || 'admin@rituals.local',
      actorRole: state.session.role,
      action: `created restaurant ${newRest.name}`,
      target: `Restaurant:${newRest.name}`,
      beforeAfter: `Delivery ₹${newRest.deliveryFee}`,
      timestamp: 'Just now',
    };
    setState((prev) => ({
      ...prev,
      restaurants: [...prev.restaurants, newRest],
      auditLogs: [entry, ...prev.auditLogs],
    }));
  };

  const toggleRestaurantStatus = (restaurantId: string) => {
    setState((prev) => {
      const target = prev.restaurants.find((r) => r.id === restaurantId);
      if (!target) return prev;
      const nextActive = !target.active;
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}`,
        actor: prev.session.email || 'admin@rituals.local',
        actorRole: prev.session.role,
        action: `${nextActive ? 'activated' : 'deactivated'} restaurant ${target.name}`,
        target: `Restaurant:${target.name}`,
        beforeAfter: `${target.active ? 'Active' : 'Inactive'} → ${nextActive ? 'Active' : 'Inactive'}`,
        timestamp: 'Just now',
      };
      return {
        ...prev,
        restaurants: prev.restaurants.map((r) => (r.id === restaurantId ? { ...r, active: nextActive } : r)),
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
  };

  const createDeliveryStaff = (params: { name: string; email: string; handle: string }) => {
    const cleanHandle = params.handle.trim().startsWith('@') ? params.handle.trim() : `@${params.handle.trim()}`;
    const newStaff: DeliveryStaff = {
      id: `staff-${Date.now()}`,
      name: params.name.trim(),
      email: params.email.trim(),
      handle: cleanHandle,
      active: true,
    };
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      actor: state.session.email || 'admin@rituals.local',
      actorRole: state.session.role,
      action: `added delivery boy ${newStaff.name}`,
      target: `DeliveryStaff:${newStaff.handle}`,
      beforeAfter: 'New → Active',
      timestamp: 'Just now',
    };
    setState((prev) => ({
      ...prev,
      deliveryStaff: [...prev.deliveryStaff, newStaff],
      auditLogs: [entry, ...prev.auditLogs],
    }));
  };

  const toggleDeliveryStaffStatus = (staffId: string) => {
    setState((prev) => {
      const target = prev.deliveryStaff.find((s) => s.id === staffId);
      if (!target) return prev;
      const nextActive = !target.active;
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}`,
        actor: prev.session.email || 'admin@rituals.local',
        actorRole: prev.session.role,
        action: `${nextActive ? 'activated' : 'deactivated'} delivery boy ${target.name}`,
        target: `DeliveryStaff:${target.handle}`,
        beforeAfter: `${target.active ? 'Active' : 'Inactive'} → ${nextActive ? 'Active' : 'Inactive'}`,
        timestamp: 'Just now',
      };
      return {
        ...prev,
        deliveryStaff: prev.deliveryStaff.map((s) => (s.id === staffId ? { ...s, active: nextActive } : s)),
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
  };

  const assignDeliveryBoyToOrder = (orderId: string, staffId: string) => {
    const order = state.restaurantOrders.find((o) => o.id === orderId);
    const staff = state.deliveryStaff.find((s) => s.id === staffId);
    if (!order || !staff) return;

    const refCode = order.label.split(' · ')[0];
    const existing = state.deliveryAssignments.find((d) => d.referenceCode === refCode);
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}`,
      actor: state.session.email || 'admin@rituals.local',
      actorRole: state.session.role,
      action: `assigned ${staff.name} to ${refCode}`,
      target: `DeliveryAssignment:${refCode}`,
      beforeAfter: existing ? `${existing.deliveryBoyName} → ${staff.name}` : `Unassigned → ${staff.name}`,
      timestamp: 'Just now',
    };

    setState((prev) => {
      if (existing) {
        return {
          ...prev,
          deliveryAssignments: prev.deliveryAssignments.map((d) =>
            d.id === existing.id ? { ...d, deliveryBoyId: staff.id, deliveryBoyName: staff.name } : d
          ),
          restaurantOrders: prev.restaurantOrders.map((o) =>
            o.id === orderId ? { ...o, assignedDeliveryBoyId: staff.id } : o
          ),
          auditLogs: [entry, ...prev.auditLogs],
        };
      }
      const delNum = Math.floor(220 + Math.random() * 700);
      const created: DeliveryAssignment = {
        id: `del-${delNum}`,
        code: `#DEL-${delNum}`,
        referenceCode: refCode,
        store: order.store,
        meetingPoint: order.meetingPoint,
        hostName: order.customerOrHostName.replace(/^Host:\s*/, ''),
        hostHandle: order.customerOrHostHandle,
        deliveryBoyId: staff.id,
        deliveryBoyName: staff.name,
        itemsSummary: order.items.map((i) => `${i.qty}× ${i.name}`),
        cashToCollect: order.total,
        otp: order.otp,
        failedAttempts: 0,
        status: 'Assigned',
      };
      return {
        ...prev,
        deliveryAssignments: [created, ...prev.deliveryAssignments],
        restaurantOrders: prev.restaurantOrders.map((o) =>
          o.id === orderId ? { ...o, assignedDeliveryBoyId: staff.id } : o
        ),
        auditLogs: [entry, ...prev.auditLogs],
      };
    });
  };

  const resetDemoData = () => {
    const fresh = buildInitialState();
    window.history.pushState({}, '', '/');
    setState({ ...fresh, route: 'customer-home' });
  };

  return (
    <RitualsContext.Provider
      value={{
        ...state,
        now,
        navigate,
        setActiveStore,
        getStoreDeliveryFee,
        loginAsRole,
        registerCustomer,
        checkRegistrationConflict,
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
        resetDemoData,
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
