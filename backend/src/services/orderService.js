import crypto from 'crypto';
import { ORDER_STATUS } from '../constants/index.js';
import { emitToUsers } from '../integrations/socket.js';
import { GroupOrder } from '../models/GroupOrder.js';
import * as cartRepo from '../repositories/cartRepository.js';
import * as chargeRepo from '../repositories/chargeRepository.js';
import * as groupRepo from '../repositories/groupOrderRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import * as productRepo from '../repositories/productRepository.js';
import * as restaurantRepo from '../repositories/restaurantRepository.js';
import * as userRepo from '../repositories/userRepository.js';
import { conflict, forbidden, notFound, unprocessable } from '../utils/AppError.js';
import { paiseToInr } from '../utils/money.js';
import { decryptOtp, encryptOtp, generateNumericOtp, hashOtp } from '../utils/otpCrypto.js';

export function generateOrderCode(prefix = 'ORD') {
  const num = crypto.randomInt(1000, 9999);
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `#${prefix}-${num}${suffix}`;
}

/**
 * Notify the manager associated with a restaurant over Socket.IO without failing the caller.
 */
export async function notifyRestaurantManager(restaurantOrId, eventName, payload) {
  try {
    const restaurant =
      restaurantOrId && typeof restaurantOrId === 'object' && 'managerEmail' in restaurantOrId
        ? restaurantOrId
        : await restaurantRepo.findById(restaurantOrId);
    if (!restaurant) return;

    const recipientIds = [];
    if (restaurant.managerId) {
      recipientIds.push(String(restaurant.managerId));
    } else if (restaurant.managerEmail) {
      const mgr = await userRepo.findByEmail(restaurant.managerEmail);
      if (mgr) recipientIds.push(String(mgr._id));
    }
    if (recipientIds.length > 0) {
      emitToUsers(recipientIds, eventName, payload);
    }
  } catch {
    // Non-fatal real-time notification failure
  }
}

export function serializeOrderForCustomer(order) {
  return {
    id: String(order._id),
    code: order.code,
    label: order.label,
    isGroup: order.isGroup,
    store: order.storeName,
    customerName: order.customerName,
    customerHandle: order.customerHandle,
    meetingPoint: order.meetingPoint,
    offlinePaymentMode: order.offlinePaymentMode,
    items: order.items.map((i) => ({
      productId: String(i.productId),
      name: i.name,
      qty: i.qty,
      price: paiseToInr(i.pricePaise),
      pricePaise: i.pricePaise,
    })),
    subtotal: paiseToInr(order.subtotalPaise),
    subtotalPaise: order.subtotalPaise,
    platformFee: paiseToInr(order.platformFeeSnapshotPaise),
    platformFeePaise: order.platformFeeSnapshotPaise,
    deliveryFee: paiseToInr(order.deliveryFeePaise),
    deliveryFeePaise: order.deliveryFeePaise,
    total: paiseToInr(order.totalPaise),
    totalPaise: order.totalPaise,
    status: order.status,
    createdAt: order.createdAt,
  };
}

/**
 * Create an individual offline order from the customer's cart with idempotency and fee snapshots.
 */
export async function placeIndividualOrder(user, { meetingPoint, offlinePaymentMode, idempotencyKey }) {
  if (idempotencyKey) {
    const existing = await orderRepo.findByIdempotencyKey(user.id, idempotencyKey);
    if (existing) {
      return { order: serializeOrderForCustomer(existing), deduplicated: true };
    }
  }

  const cart = await cartRepo.findByUserId(user.id);
  if (!cart || !cart.items || cart.items.length === 0) {
    throw unprocessable('Your cart is empty.', 'EMPTY_CART');
  }

  const restaurant = await restaurantRepo.findById(cart.restaurantId);
  if (!restaurant || !restaurant.active) {
    throw unprocessable('Selected restaurant is currently inactive.', 'STORE_INACTIVE');
  }

  const productIds = cart.items.map((i) => i.productId);
  const liveProducts = await productRepo.findProductsByIds(productIds);
  const productMap = new Map(liveProducts.map((p) => [String(p._id), p]));

  const validatedItems = [];
  let subtotalPaise = 0;

  for (const cartItem of cart.items) {
    const prod = productMap.get(String(cartItem.productId));
    if (!prod || !prod.available) {
      throw unprocessable(
        `Product "${cartItem.name}" is no longer available. Please update your cart.`,
        'PRODUCT_UNAVAILABLE'
      );
    }
    if (String(prod.restaurantId) !== String(restaurant._id)) {
      throw conflict('Cart contains items from multiple stores.', 'CART_STORE_MISMATCH');
    }
    subtotalPaise += prod.pricePaise * cartItem.qty;
    validatedItems.push({
      productId: prod._id,
      name: prod.name,
      pricePaise: prod.pricePaise,
      qty: cartItem.qty,
    });
  }

  const charge = await chargeRepo.getActivePlatformCharge();
  const platformFeeSnapshotPaise = charge.active ? charge.amountPaise : 0;
  const deliveryFeePaise = restaurant.deliveryFeePaise;
  const totalPaise = subtotalPaise + platformFeeSnapshotPaise + deliveryFeePaise;

  const otp = generateNumericOtp(4);
  const code = generateOrderCode('ORD');

  let created;
  try {
    created = await orderRepo.createOrder({
      code,
      label: `Individual ${code}`,
      isGroup: false,
      customerId: user.id,
      customerName: user.name,
      customerHandle: user.handle,
      restaurantId: restaurant._id,
      storeName: restaurant.name,
      meetingPoint: meetingPoint.trim(),
      offlinePaymentMode,
      items: validatedItems,
      subtotalPaise,
      platformFeeSnapshotPaise,
      deliveryFeePaise,
      totalPaise,
      status: ORDER_STATUS.PENDING_ACCEPT,
      idempotencyKey: idempotencyKey || undefined,
      deliveryOtpEncrypted: encryptOtp(otp),
      deliveryOtpHash: hashOtp(otp),
    });
  } catch (err) {
    if (err.code === 11000 && idempotencyKey) {
      const existing = await orderRepo.findByIdempotencyKey(user.id, idempotencyKey);
      if (existing) {
        return { order: serializeOrderForCustomer(existing), deduplicated: true };
      }
    }
    throw err;
  }

  await cartRepo.clearCart(user.id);
  await notifyRestaurantManager(restaurant, 'order:updated', {
    orderId: String(created._id),
    status: created.status,
  });

  return { order: serializeOrderForCustomer(created), deduplicated: false };
}

/**
 * Customer order history combining individual orders and participated group runs (never leaks OTP).
 */
export async function getCustomerOrderHistory(userId) {
  const [individualOrders, participations] = await Promise.all([
    orderRepo.findCustomerIndividualOrders(userId),
    groupRepo.findParticipationsByUser(userId),
  ]);

  const groupIds = participations.map((p) => p.groupOrderId);
  const groups = groupIds.length
    ? await GroupOrder.find({ _id: { $in: groupIds } }).sort({ createdAt: -1 }).lean()
    : [];
  const partMap = new Map(participations.map((p) => [String(p.groupOrderId), p]));

  const groupRuns = await Promise.all(
    groups.map(async (g) => {
      const me = partMap.get(String(g._id));
      const allParts = await groupRepo.findParticipantsSorted(g._id);
      return {
        id: String(g._id),
        type: 'group',
        code: g.code,
        store: g.storeName,
        status: g.status,
        isHost: String(g.hostId) === String(userId),
        meetingPoint: g.meetingPoint,
        offlinePaymentMode: g.offlinePaymentMode,
        participantCount: allParts.length,
        deliveryFeePaise: g.deliveryFeePaise,
        deliveryFee: paiseToInr(g.deliveryFeePaise),
        myDeliverySharePaise: me?.deliverySharePaise ?? 0,
        myDeliveryShare: paiseToInr(me?.deliverySharePaise ?? 0),
        platformFeeSnapshotPaise: g.platformFeeSnapshotPaise,
        platformFeeSnapshot: paiseToInr(g.platformFeeSnapshotPaise),
        myItems: (me?.items || []).map((i) => ({
          productId: String(i.productId),
          name: i.name,
          qty: i.qty,
          price: paiseToInr(i.pricePaise),
          pricePaise: i.pricePaise,
        })),
        myTotalDuePaise: (me?.itemsSubtotalPaise ?? 0) + (me?.deliverySharePaise ?? 0),
        myTotalDue: paiseToInr((me?.itemsSubtotalPaise ?? 0) + (me?.deliverySharePaise ?? 0)),
        deadlineAt: g.deadlineAt,
        createdAt: g.createdAt,
      };
    })
  );

  return {
    individualOrders: individualOrders.map(serializeOrderForCustomer),
    groupRuns,
  };
}

/**
 * Reveal 4-digit delivery OTP strictly to the order owner / group host (NFR-PRIV-02).
 */
export async function getOwnerOrderOtp(userId, orderId) {
  const order = await orderRepo.findById(orderId, '+deliveryOtpEncrypted');
  if (!order) throw notFound('Order not found.');
  if (String(order.customerId) !== String(userId)) {
    throw forbidden('Delivery OTP is private to the order owner/host.');
  }
  const otp = decryptOtp(order.deliveryOtpEncrypted);
  if (!otp) throw notFound('OTP not available for this order.');
  return { orderId: String(order._id), code: order.code, otp };
}
