import { env } from '../config/env.js';
import {
  ACCOUNT_STATUS,
  DELIVERY_STATUS,
  GROUP_ORDER_STATUS,
  ORDER_STATUS,
  ROLES,
} from '../constants/index.js';
import { emitToRole, emitToUsers } from '../integrations/socket.js';
import * as deliveryRepo from '../repositories/deliveryRepository.js';
import * as groupRepo from '../repositories/groupOrderRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import * as userRepo from '../repositories/userRepository.js';
import * as auditService from './auditService.js';
import { generateOrderCode } from './orderService.js';
import { badRequest, conflict, forbidden, notFound, tooManyRequests, unprocessable } from '../utils/AppError.js';
import { paiseToInr } from '../utils/money.js';
import { verifyOtpHash } from '../utils/otpCrypto.js';

export async function assertActiveDriver(deliveryBoyId) {
  const driver = await userRepo.findById(deliveryBoyId);
  if (
    !driver ||
    driver.role !== ROLES.DELIVERY ||
    driver.status === ACCOUNT_STATUS.SUSPENDED ||
    driver.status === ACCOUNT_STATUS.PENDING
  ) {
    throw notFound('Active delivery boy account not found.');
  }
  return driver;
}

/**
 * Shared helper used by both Restaurant Manager (on Ready for Pickup) and Admin dispatch
 * to create or reassign a DeliveryAssignment without ever exposing the delivery OTP.
 */
export async function assignDeliveryToOrderInternal({ order, deliveryBoyId, actor }) {
  const driver = await assertActiveDriver(deliveryBoyId);

  const orderWithHash = await orderRepo.findById(order._id, '+deliveryOtpHash');
  const existing = await deliveryRepo.findByOrderId(order._id);

  if (existing) {
    if (existing.status === DELIVERY_STATUS.DELIVERED) {
      throw conflict('Cannot reassign a delivery that is already completed.', 'ALREADY_DELIVERED');
    }
    if (existing.status !== DELIVERY_STATUS.ASSIGNED) {
      throw conflict(
        `Cannot reassign delivery after status is "${existing.status}".`,
        'REASSIGNMENT_NOT_ALLOWED'
      );
    }
    const prevDriverName = existing.deliveryBoyName;
    existing.deliveryBoyId = driver._id;
    existing.deliveryBoyName = driver.name;
    await existing.save();

    order.assignedDeliveryBoyId = driver._id;
    await order.save();

    await auditService.recordAudit({
      actorId: actor.id,
      actor: actor.email || actor.handle,
      actorRole: actor.role,
      action: `reassigned delivery ${existing.code} to ${driver.name}`,
      target: `DeliveryAssignment:${order.code}`,
      beforeAfter: `${prevDriverName} → ${driver.name}`,
    });

    emitToUsers([String(driver._id)], 'delivery:assigned', {
      assignmentId: String(existing._id),
      code: existing.code,
      referenceCode: existing.referenceCode,
      store: existing.storeName,
      meetingPoint: existing.meetingPoint,
    });

    return existing;
  }

  const created = await deliveryRepo.createAssignment({
    code: generateOrderCode('DEL'),
    orderId: order._id,
    groupOrderId: order.groupOrderId || undefined,
    referenceCode: order.isGroup ? `Group ${order.code}` : `Individual ${order.code}`,
    restaurantId: order.restaurantId,
    storeName: order.storeName,
    meetingPoint: order.meetingPoint,
    hostId: order.customerId,
    hostName: order.customerName.replace(/^Host:\s*/, ''),
    hostHandle: order.customerHandle,
    deliveryBoyId: driver._id,
    deliveryBoyName: driver.name,
    itemsSummary: order.items.map((i) => `${i.qty}× ${i.name}`),
    cashToCollectPaise: order.totalPaise,
    otpHash: orderWithHash.deliveryOtpHash,
    otpUsed: false,
    failedAttempts: 0,
    status: DELIVERY_STATUS.ASSIGNED,
  });

  order.assignedDeliveryBoyId = driver._id;
  await order.save();

  await auditService.recordAudit({
    actorId: actor.id,
    actor: actor.email || actor.handle,
    actorRole: actor.role,
    action: `assigned ${driver.name} to ${order.code}`,
    target: `DeliveryAssignment:${order.code}`,
    beforeAfter: `Unassigned → ${driver.name}`,
  });

  emitToUsers([String(driver._id)], 'delivery:assigned', {
    assignmentId: String(created._id),
    code: created.code,
    referenceCode: created.referenceCode,
    store: created.storeName,
    meetingPoint: created.meetingPoint,
  });

  return created;
}

export function serializeAssignment(a) {
  return {
    id: String(a._id),
    code: a.code,
    orderId: String(a.orderId),
    groupOrderId: a.groupOrderId ? String(a.groupOrderId) : null,
    referenceCode: a.referenceCode,
    store: a.storeName,
    meetingPoint: a.meetingPoint,
    hostName: a.hostName,
    hostHandle: a.hostHandle,
    deliveryBoyId: String(a.deliveryBoyId),
    deliveryBoyName: a.deliveryBoyName,
    itemsSummary: a.itemsSummary,
    cashToCollect: paiseToInr(a.cashToCollectPaise),
    cashToCollectPaise: a.cashToCollectPaise,
    failedAttempts: a.failedAttempts,
    status: a.status,
    completedAt: a.completedAt || null,
  };
}

export async function listMyAssignments(driverId, { status } = {}) {
  const rows = await deliveryRepo.findForDriver(driverId, { status });
  return rows.map(serializeAssignment);
}

/**
 * Sequential delivery status update (Assigned -> Picked Up -> Out for Delivery).
 * Completing delivery is strictly disallowed here; must go through verifyDeliveryOtp (BR-07).
 */
export async function updateAssignmentStatus(driver, assignmentId, nextStatus) {
  const assignment = await deliveryRepo.findById(assignmentId);
  if (!assignment) throw notFound('Delivery assignment not found.');

  if (String(assignment.deliveryBoyId) !== String(driver.id)) {
    await auditService.recordAudit({
      actorId: driver.id,
      actor: driver.email,
      actorRole: driver.role,
      action: 'unauthorized delivery status update attempt',
      target: `DeliveryAssignment:${assignment.code}`,
      outcome: 'failure',
    });
    throw forbidden('You can only update deliveries assigned to your account.');
  }

  const allowedNext = {
    [DELIVERY_STATUS.ASSIGNED]: DELIVERY_STATUS.PICKED_UP,
    [DELIVERY_STATUS.PICKED_UP]: DELIVERY_STATUS.OUT_FOR_DELIVERY,
  }[assignment.status];

  if (allowedNext !== nextStatus) {
    throw unprocessable(
      `Out-of-sequence status transition from "${assignment.status}" to "${nextStatus}" rejected.`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const prevStatus = assignment.status;
  assignment.status = nextStatus;
  await assignment.save();

  const notifyIds = [String(assignment.hostId)];

  if (nextStatus === DELIVERY_STATUS.OUT_FOR_DELIVERY) {
    const order = await orderRepo.findById(assignment.orderId);
    if (order) {
      order.status = ORDER_STATUS.OUT_FOR_DELIVERY;
      await order.save();
    }
    if (assignment.groupOrderId) {
      const group = await groupRepo.findGroupById(assignment.groupOrderId);
      if (group) {
        group.status = GROUP_ORDER_STATUS.OUT_FOR_DELIVERY;
        await group.save();
      }
      const parts = await groupRepo.findParticipantsSorted(assignment.groupOrderId);
      for (const p of parts) notifyIds.push(String(p.userId));
    }
  }

  await auditService.recordAudit({
    actorId: driver.id,
    actor: driver.email,
    actorRole: driver.role,
    action: `updated delivery ${assignment.code} status`,
    target: `DeliveryAssignment:${assignment.code}`,
    beforeAfter: `${prevStatus} → ${nextStatus}`,
  });

  emitToUsers(notifyIds, 'order:updated', {
    orderId: String(assignment.orderId),
    groupOrderId: assignment.groupOrderId ? String(assignment.groupOrderId) : null,
    status: nextStatus,
  });
  if (nextStatus === DELIVERY_STATUS.OUT_FOR_DELIVERY) {
    emitToRole(ROLES.ADMIN, 'order:updated', {
      orderId: String(assignment.orderId),
      status: ORDER_STATUS.OUT_FOR_DELIVERY,
    });
  }

  return serializeAssignment(assignment);
}

/**
 * Verify 4-digit host delivery OTP (assigned delivery boy only, sequential, max 3 attempts, single-use).
 * Never logs the OTP value itself.
 */
export async function verifyDeliveryOtp(driver, assignmentId, otp) {
  const assignment = await deliveryRepo.findById(assignmentId, '+otpHash');
  if (!assignment) throw notFound('Delivery assignment not found.');

  if (String(assignment.deliveryBoyId) !== String(driver.id)) {
    await auditService.recordAudit({
      actorId: driver.id,
      actor: driver.email,
      actorRole: driver.role,
      action: 'unauthorized delivery OTP submission attempt',
      target: `DeliveryAssignment:${assignment.code}`,
      outcome: 'failure',
    });
    throw forbidden('Only the assigned delivery boy may verify this delivery OTP.');
  }

  if (assignment.otpUsed || assignment.status === DELIVERY_STATUS.DELIVERED) {
    throw conflict('Completed delivery OTP cannot be reused.', 'OTP_ALREADY_USED');
  }

  if (assignment.status !== DELIVERY_STATUS.OUT_FOR_DELIVERY) {
    throw unprocessable(
      'Delivery must be Out for Delivery before verifying host OTP.',
      'INVALID_STATUS_TRANSITION'
    );
  }

  if (assignment.failedAttempts >= env.otpMaxAttempts) {
    throw tooManyRequests(
      `Maximum OTP retry attempts reached (${env.otpMaxAttempts}/${env.otpMaxAttempts}). Contact Operations/Admin.`,
      'OTP_ATTEMPTS_EXCEEDED'
    );
  }

  if (!verifyOtpHash(otp, assignment.otpHash)) {
    assignment.failedAttempts += 1;
    await assignment.save();
    await auditService.recordAudit({
      actorId: driver.id,
      actor: driver.email,
      actorRole: driver.role,
      action: `failed delivery OTP verification (${assignment.failedAttempts}/${env.otpMaxAttempts})`,
      target: `DeliveryAssignment:${assignment.code}`,
      outcome: 'failure',
    });
    throw badRequest(
      `Invalid delivery OTP (${assignment.failedAttempts}/${env.otpMaxAttempts} attempts used).`,
      [],
      'INVALID_DELIVERY_OTP'
    );
  }

  assignment.otpUsed = true;
  assignment.status = DELIVERY_STATUS.DELIVERED;
  assignment.completedAt = new Date();
  await assignment.save();

  const order = await orderRepo.findById(assignment.orderId);
  if (order) {
    order.status = ORDER_STATUS.DELIVERED;
    await order.save();
  }

  const notifyIds = [String(assignment.hostId)];
  if (assignment.groupOrderId) {
    const group = await groupRepo.findGroupById(assignment.groupOrderId);
    if (group) {
      group.status = GROUP_ORDER_STATUS.DELIVERED;
      await group.save();
    }
    const parts = await groupRepo.findParticipantsSorted(assignment.groupOrderId);
    for (const p of parts) notifyIds.push(String(p.userId));
  }

  await auditService.recordAudit({
    actorId: driver.id,
    actor: driver.email,
    actorRole: driver.role,
    action: `verified host OTP and completed delivery ${assignment.code}`,
    target: `DeliveryAssignment:${assignment.code}`,
    beforeAfter: 'Out for Delivery → Delivered · OTP Verified',
  });

  emitToUsers(notifyIds, 'order:updated', {
    orderId: String(assignment.orderId),
    groupOrderId: assignment.groupOrderId ? String(assignment.groupOrderId) : null,
    status: ORDER_STATUS.DELIVERED,
  });

  return serializeAssignment(assignment);
}
