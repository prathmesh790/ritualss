import { Order } from '../models/Order.js';

export async function createOrder(data) {
  return Order.create(data);
}

export async function findById(id, selectFields = '') {
  const q = Order.findById(id);
  return selectFields ? q.select(selectFields) : q;
}

export async function findByGroupOrderId(groupOrderId) {
  return Order.findOne({ groupOrderId });
}

export async function findByIdempotencyKey(customerId, idempotencyKey) {
  if (!idempotencyKey) return null;
  return Order.findOne({ customerId, idempotencyKey });
}

export async function findCustomerIndividualOrders(customerId) {
  return Order.find({ customerId, isGroup: false }).sort({ createdAt: -1 }).lean();
}

export async function findRestaurantOrders(restaurantId, { status } = {}) {
  const query = { restaurantId };
  if (status) query.status = status;
  return Order.find(query).sort({ createdAt: -1 }).lean();
}

export async function findReadyOrders() {
  return Order.find({ status: 'Ready for Pickup' }).sort({ createdAt: -1 }).lean();
}
