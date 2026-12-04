import { DeliveryAssignment } from '../models/DeliveryAssignment.js';

export async function createAssignment(data) {
  return DeliveryAssignment.create(data);
}

export async function findById(id, selectFields = '') {
  const q = DeliveryAssignment.findById(id);
  return selectFields ? q.select(selectFields) : q;
}

export async function findByOrderId(orderId) {
  return DeliveryAssignment.findOne({ orderId });
}

export async function findForDriver(deliveryBoyId, { status } = {}) {
  const query = { deliveryBoyId };
  if (status) query.status = status;
  return DeliveryAssignment.find(query).sort({ createdAt: -1 }).lean();
}
