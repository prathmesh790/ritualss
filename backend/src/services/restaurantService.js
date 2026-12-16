import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS, GROUP_ORDER_STATUS, ORDER_STATUS, RESTAURANT_TRANSITIONS, ROLES } from '../constants/index.js';
import { emitToRole, emitToUsers } from '../integrations/socket.js';
import { removeUploadedFile } from '../middlewares/upload.js';
import * as groupRepo from '../repositories/groupOrderRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import * as productRepo from '../repositories/productRepository.js';
import * as restaurantRepo from '../repositories/restaurantRepository.js';
import * as userRepo from '../repositories/userRepository.js';
import * as auditService from './auditService.js';
import { serializeProduct, serializeRestaurant } from './catalogueService.js';
import { assertActiveDriver, assignDeliveryToOrderInternal } from './deliveryService.js';
import { forbidden, notFound, unprocessable } from '../utils/AppError.js';
import { inrToPaise, paiseToInr } from '../utils/money.js';

async function resolveAssignedRestaurant(user) {
  const restaurant = await restaurantRepo.findByManager({ id: user.id, email: user.email });
  if (!restaurant) {
    throw forbidden('No restaurant is assigned to this manager account.');
  }
  return restaurant;
}

function serializeIncomingOrder(o) {
  return {
    id: String(o._id),
    code: o.code,
    label: o.label,
    isGroup: o.isGroup,
    groupId: o.groupOrderId ? String(o.groupOrderId) : null,
    customerOrHostName: o.customerName,
    customerOrHostHandle: o.customerHandle,
    meetingPoint: o.meetingPoint,
    store: o.storeName,
    items: o.items.map((i) => ({ name: i.name, qty: i.qty })),
    total: paiseToInr(o.totalPaise),
    totalPaise: o.totalPaise,
    status: o.status,
    assignedDeliveryBoyId: o.assignedDeliveryBoyId ? String(o.assignedDeliveryBoyId) : null,
    createdAt: o.createdAt,
  };
}

export async function getAssignedRestaurantProfile(user) {
  const restaurant = await resolveAssignedRestaurant(user);
  return serializeRestaurant(restaurant);
}

export async function listMyRestaurantProducts(user) {
  const restaurant = await resolveAssignedRestaurant(user);
  const products = await productRepo.findProducts({ restaurantId: restaurant._id });
  return products.map(serializeProduct);
}

export async function createProductForRestaurant(user, data, file) {
  try {
    const restaurant = await resolveAssignedRestaurant(user);
    const imageUrl = file ? `/uploads/${file.filename}` : undefined;

    const product = await productRepo.createProduct({
      restaurantId: restaurant._id,
      storeName: restaurant.name,
      name: data.name.trim(),
      pricePaise: inrToPaise(data.priceInr),
      description: data.description?.trim() || '',
      available: data.available ?? true,
      imageUrl,
      imageAlt: data.name.trim(),
      visualTone: data.visualTone,
    });

    await auditService.recordAudit({
      actorId: user.id,
      actor: user.email,
      actorRole: user.role,
      action: `created product "${product.name}" for ${restaurant.name}`,
      target: `Product:${product._id}`,
      beforeAfter: `₹${paiseToInr(product.pricePaise)}`,
    });

    return serializeProduct(product);
  } catch (err) {
    removeUploadedFile(file);
    throw err;
  }
}

export async function updateProductForRestaurant(user, productId, data, file) {
  try {
    const restaurant = await resolveAssignedRestaurant(user);
    const product = await productRepo.findById(productId);
    if (!product) {
      throw notFound('Product not found.');
    }
    if (String(product.restaurantId) !== String(restaurant._id)) {
      throw forbidden('You can only modify products belonging to your assigned restaurant.');
    }

    const prevImageUrl = product.imageUrl;

    if (typeof data.name === 'string') {
      product.name = data.name.trim();
      product.imageAlt = product.name;
    }
    if (typeof data.priceInr === 'number') product.pricePaise = inrToPaise(data.priceInr);
    if (typeof data.description === 'string') product.description = data.description.trim();
    if (typeof data.available === 'boolean') product.available = data.available;
    if (typeof data.visualTone === 'string') product.visualTone = data.visualTone;
    if (file) product.imageUrl = `/uploads/${file.filename}`;

    await product.save();

    if (file && prevImageUrl && prevImageUrl.startsWith('/uploads/')) {
      const oldPath = path.join(env.uploadDir, path.basename(prevImageUrl));
      fs.unlink(oldPath, () => {});
    }

    await auditService.recordAudit({
      actorId: user.id,
      actor: user.email,
      actorRole: user.role,
      action: `updated product "${product.name}" (${restaurant.name})`,
      target: `Product:${product._id}`,
      beforeAfter: product.available ? 'Active' : 'Inactive',
    });

    return serializeProduct(product);
  } catch (err) {
    removeUploadedFile(file);
    throw err;
  }
}

export async function listActiveDeliveryStaff() {
  const staff = await userRepo.searchUsers({ role: ROLES.DELIVERY });
  return staff
    .filter((s) => s.status !== ACCOUNT_STATUS.SUSPENDED && s.status !== ACCOUNT_STATUS.PENDING)
    .map((s) => ({
      id: String(s._id),
      name: s.name,
      email: '',
      handle: s.handle,
      active: true,
    }));
}

export async function listIncomingOrders(user, { status } = {}) {
  const restaurant = await resolveAssignedRestaurant(user);
  const orders = await orderRepo.findRestaurantOrders(restaurant._id, { status });
  return orders.map(serializeIncomingOrder);
}

export async function updateOrderStatus(user, orderId, { status: nextStatus, deliveryBoyId }) {
  const restaurant = await resolveAssignedRestaurant(user);
  const order = await orderRepo.findById(orderId);
  if (!order) throw notFound('Order not found.');

  if (String(order.restaurantId) !== String(restaurant._id)) {
    throw forbidden('You can only update orders belonging to your assigned restaurant.');
  }

  const allowed = RESTAURANT_TRANSITIONS[order.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw unprocessable(
      `Invalid restaurant status transition from "${order.status}" to "${nextStatus}".`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  if (nextStatus === ORDER_STATUS.READY_FOR_PICKUP && deliveryBoyId) {
    await assertActiveDriver(deliveryBoyId);
  }

  const prevStatus = order.status;
  order.status = nextStatus;
  await order.save();

  const notifyIds = [String(order.customerId)];
  if (order.isGroup && order.groupOrderId) {
    const group = await groupRepo.findGroupById(order.groupOrderId);
    if (group) {
      group.status =
        nextStatus === ORDER_STATUS.READY_FOR_PICKUP ? GROUP_ORDER_STATUS.READY : GROUP_ORDER_STATUS.PREPARING;
      await group.save();
    }
    const parts = await groupRepo.findParticipantsSorted(order.groupOrderId);
    for (const p of parts) notifyIds.push(String(p.userId));
  }

  if (nextStatus === ORDER_STATUS.READY_FOR_PICKUP && deliveryBoyId) {
    await assignDeliveryToOrderInternal({ order, deliveryBoyId, actor: user });
  }

  await auditService.recordAudit({
    actorId: user.id,
    actor: user.email,
    actorRole: user.role,
    action: `updated order ${order.code} status`,
    target: `Order:${order.code}`,
    beforeAfter: `${prevStatus} → ${nextStatus}`,
  });

  emitToUsers(notifyIds, 'order:updated', {
    orderId: String(order._id),
    groupOrderId: order.groupOrderId ? String(order.groupOrderId) : null,
    status: nextStatus,
  });

  if (nextStatus === ORDER_STATUS.READY_FOR_PICKUP) {
    emitToRole(ROLES.ADMIN, 'order:updated', {
      orderId: String(order._id),
      status: nextStatus,
    });
  }

  return serializeIncomingOrder(order);
}
