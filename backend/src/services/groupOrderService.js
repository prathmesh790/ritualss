import { ACCOUNT_STATUS, GROUP_ORDER_STATUS, ORDER_STATUS } from '../constants/index.js';
import { emitToUsers } from '../integrations/socket.js';
import { GroupOrder } from '../models/GroupOrder.js';
import * as cartRepo from '../repositories/cartRepository.js';
import * as chargeRepo from '../repositories/chargeRepository.js';
import * as followRepo from '../repositories/followRepository.js';
import * as groupRepo from '../repositories/groupOrderRepository.js';
import * as notificationRepo from '../repositories/notificationRepository.js';
import * as orderRepo from '../repositories/orderRepository.js';
import * as productRepo from '../repositories/productRepository.js';
import * as restaurantRepo from '../repositories/restaurantRepository.js';
import * as auditService from './auditService.js';
import { generateOrderCode, notifyRestaurantManager } from './orderService.js';
import { badRequest, conflict, forbidden, notFound, unprocessable } from '../utils/AppError.js';
import { computeDeliverySharesPaise, paiseToInr } from '../utils/money.js';
import { decryptOtp, encryptOtp, generateNumericOtp, hashOtp } from '../utils/otpCrypto.js';

/**
 * Validate requested [{ productId, qty }] against active products of a single restaurant.
 */
async function resolveStoreItems(restaurantId, rawItems) {
  const productIds = rawItems.map((i) => i.productId);
  const products = await productRepo.findProductsByIds(productIds);
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const merged = new Map();
  for (const item of rawItems) {
    const prod = productMap.get(String(item.productId));
    if (!prod) {
      throw notFound(`Product ${item.productId} not found.`);
    }
    if (String(prod.restaurantId) !== String(restaurantId)) {
      throw unprocessable(`Product "${prod.name}" does not belong to the group store.`, 'PRODUCT_STORE_MISMATCH');
    }
    if (!prod.available) {
      throw unprocessable(`Product "${prod.name}" is currently unavailable.`, 'PRODUCT_UNAVAILABLE');
    }

    const key = String(prod._id);
    const prev = merged.get(key);
    merged.set(key, {
      productId: prod._id,
      name: prod.name,
      pricePaise: prod.pricePaise,
      qty: (prev ? prev.qty : 0) + item.qty,
    });
  }

  const items = Array.from(merged.values());
  const itemsSubtotalPaise = items.reduce((sum, i) => sum + i.pricePaise * i.qty, 0);
  return { items, itemsSubtotalPaise };
}

/**
 * Recompute deterministic integer-paise delivery shares across all current participants.
 */
async function recalculateShares(groupOrderId, deliveryFeePaise) {
  const participants = await groupRepo.findParticipantsSorted(groupOrderId);
  const shares = computeDeliverySharesPaise(deliveryFeePaise, participants.length);
  await Promise.all(
    participants.map((p, idx) => {
      p.deliverySharePaise = shares[idx] ?? 0;
      return p.save();
    })
  );
  return participants;
}

/**
 * Serialize group order + participants without ever exposing deliveryOtp.
 */
export function serializeGroupDetail(group, participants, nowMs = Date.now()) {
  const deadlineMs = new Date(group.deadlineAt).getTime();
  const remainingMs = Math.max(0, deadlineMs - nowMs);
  const totalItemsSubtotalPaise = participants.reduce((s, p) => s + p.itemsSubtotalPaise, 0);

  return {
    id: String(group._id),
    code: group.code,
    store: group.storeName,
    restaurantId: String(group.restaurantId),
    hostId: String(group.hostId),
    hostName: group.hostName,
    hostHandle: group.hostHandle,
    meetingPoint: group.meetingPoint,
    deliveryFee: paiseToInr(group.deliveryFeePaise),
    deliveryFeePaise: group.deliveryFeePaise,
    platformFeeSnapshot: paiseToInr(group.platformFeeSnapshotPaise),
    platformFeeSnapshotPaise: group.platformFeeSnapshotPaise,
    offlinePaymentMode: group.offlinePaymentMode,
    deadlineAt: deadlineMs,
    remainingMs,
    closedAt: group.closedAt ? new Date(group.closedAt).getTime() : null,
    status: group.status,
    combinedItemsTotalPaise: totalItemsSubtotalPaise,
    combinedItemsTotal: paiseToInr(totalItemsSubtotalPaise),
    combinedGroupTotalPaise: totalItemsSubtotalPaise + group.deliveryFeePaise,
    combinedGroupTotal: paiseToInr(totalItemsSubtotalPaise + group.deliveryFeePaise),
    participants: participants.map((p) => ({
      userId: String(p.userId),
      name: p.name,
      handle: p.handle,
      initials: p.initials,
      isHost: p.isHost,
      joinedAtMs: new Date(p.joinedAt).getTime(),
      items: p.items.map((i) => ({
        productId: String(i.productId),
        name: i.name,
        qty: i.qty,
        price: paiseToInr(i.pricePaise),
        pricePaise: i.pricePaise,
      })),
      itemsSubtotalPaise: p.itemsSubtotalPaise,
      itemsSubtotal: paiseToInr(p.itemsSubtotalPaise),
      deliverySharePaise: p.deliverySharePaise,
      deliveryShare: paiseToInr(p.deliverySharePaise),
      totalDuePaise: p.itemsSubtotalPaise + p.deliverySharePaise,
      totalDue: paiseToInr(p.itemsSubtotalPaise + p.deliverySharePaise),
    })),
  };
}

/**
 * Create a new OPEN group order, add host as first participant, persist follower notifications, and emit Socket.IO alerts.
 */
export async function createGroupOrder(user, { storeId, storeName, meetingPoint, windowMinutes, offlinePaymentMode, items }) {
  const restaurant = storeId
    ? await restaurantRepo.findById(storeId)
    : await restaurantRepo.findByName(storeName);

  if (!restaurant || !restaurant.active) {
    throw notFound('Selected restaurant was not found or is inactive.');
  }

  let requestedItems = items;
  if (!requestedItems || requestedItems.length === 0) {
    const cart = await cartRepo.findByUserId(user.id);
    if (cart && cart.items.length > 0 && String(cart.restaurantId) === String(restaurant._id)) {
      requestedItems = cart.items.map((i) => ({ productId: String(i.productId), qty: i.qty }));
    }
  }

  if (!requestedItems || requestedItems.length === 0) {
    throw badRequest('Add at least one item to start a group order.', [], 'HOST_ITEMS_REQUIRED');
  }

  const resolved = await resolveStoreItems(restaurant._id, requestedItems);
  const charge = await chargeRepo.getActivePlatformCharge();
  const platformFeeSnapshotPaise = charge.active ? charge.amountPaise : 0;

  const now = new Date();
  const deadlineAt = new Date(now.getTime() + windowMinutes * 60 * 1000);
  const otp = generateNumericOtp(4);
  const code = generateOrderCode('GRP');

  const group = await groupRepo.createGroupOrder({
    code,
    hostId: user.id,
    hostName: user.name,
    hostHandle: user.handle,
    restaurantId: restaurant._id,
    storeName: restaurant.name,
    meetingPoint: meetingPoint.trim(),
    deliveryFeePaise: restaurant.deliveryFeePaise,
    platformFeeSnapshotPaise,
    offlinePaymentMode,
    deadlineAt,
    status: GROUP_ORDER_STATUS.OPEN,
    deliveryOtpEncrypted: encryptOtp(otp),
    deliveryOtpHash: hashOtp(otp),
  });

  let participants;
  try {
    await groupRepo.createParticipant({
      groupOrderId: group._id,
      userId: user.id,
      name: user.name,
      handle: user.handle,
      initials: user.initials,
      isHost: true,
      joinedAt: now,
      items: resolved.items,
      itemsSubtotalPaise: resolved.itemsSubtotalPaise,
      deliverySharePaise: restaurant.deliveryFeePaise,
    });

    participants = await recalculateShares(group._id, group.deliveryFeePaise);
  } catch (err) {
    await group.deleteOne().catch(() => {});
    throw err;
  }

  // Persist notifications strictly for host's followers (BR-02 / FR-GRP-02)
  const followerIds = await followRepo.findFollowerIds(user.id);
  if (followerIds.length > 0) {
    const notifDocs = followerIds.map((followerId) => ({
      recipientId: followerId,
      hostName: user.name,
      hostHandle: user.handle,
      storeName: restaurant.name,
      meetingPoint: group.meetingPoint,
      groupOrderId: group._id,
      kind: 'group_open',
      unread: true,
    }));
    await notificationRepo.createManyNotifications(notifDocs);

    emitToUsers(followerIds, 'group:created', {
      groupId: String(group._id),
      code: group.code,
      hostName: user.name,
      hostHandle: user.handle,
      store: restaurant.name,
      meetingPoint: group.meetingPoint,
      deadlineAt: deadlineAt.getTime(),
    });
  }

  return serializeGroupDetail(group, participants);
}

/**
 * Close an OPEN group atomically, recalculate fee split, and create the fulfilment Order for the kitchen.
 */
export async function closeGroupOrder(groupId, { actorId, actorRole = 'system', reason = 'deadline_reached' } = {}) {
  const now = new Date();
  const closedGroup = await groupRepo.atomicallyCloseOpenGroup(groupId, now);
  if (!closedGroup) {
    // Already closed concurrently — fetch existing group cleanly
    const existing = await groupRepo.findGroupById(groupId);
    if (!existing) throw notFound('Group order not found.');
    const participants = await groupRepo.findParticipantsSorted(groupId);
    return { group: serializeGroupDetail(existing, participants), alreadyClosed: true };
  }

  const participants = await recalculateShares(closedGroup._id, closedGroup.deliveryFeePaise);

  // Aggregate items across all participants for the restaurant fulfilment order
  const aggMap = new Map();
  let itemsSubtotalPaise = 0;
  for (const participant of participants) {
    for (const item of participant.items) {
      itemsSubtotalPaise += item.pricePaise * item.qty;
      const key = String(item.productId);
      const prev = aggMap.get(key);
      aggMap.set(key, {
        productId: item.productId,
        name: item.name,
        pricePaise: item.pricePaise,
        qty: (prev ? prev.qty : 0) + item.qty,
      });
    }
  }

  // Copy encrypted + hashed host OTP onto fulfilment Order without decrypting/exposing it
  const groupWithSecret = await groupRepo.findGroupById(closedGroup._id, '+deliveryOtpEncrypted +deliveryOtpHash');

  const existingFulfilment = await orderRepo.findByGroupOrderId(closedGroup._id);
  let createdOrder = existingFulfilment;
  if (!existingFulfilment) {
    try {
      createdOrder = await orderRepo.createOrder({
        code: closedGroup.code,
        label: `Group ${closedGroup.code} · ${participants.length} participants`,
        isGroup: true,
        groupOrderId: closedGroup._id,
        customerId: closedGroup.hostId,
        customerName: `Host: ${closedGroup.hostName}`,
        customerHandle: closedGroup.hostHandle,
        restaurantId: closedGroup.restaurantId,
        storeName: closedGroup.storeName,
        meetingPoint: closedGroup.meetingPoint,
        offlinePaymentMode: closedGroup.offlinePaymentMode,
        items: Array.from(aggMap.values()),
        subtotalPaise: itemsSubtotalPaise,
        platformFeeSnapshotPaise: closedGroup.platformFeeSnapshotPaise,
        deliveryFeePaise: closedGroup.deliveryFeePaise,
        totalPaise: itemsSubtotalPaise + closedGroup.deliveryFeePaise,
        status: ORDER_STATUS.PENDING_ACCEPT,
        deliveryOtpEncrypted: groupWithSecret.deliveryOtpEncrypted,
        deliveryOtpHash: groupWithSecret.deliveryOtpHash,
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }

  await auditService.recordAudit({
    actorId,
    actor: reason === 'host_manual_close' ? closedGroup.hostHandle : 'system',
    actorRole,
    action: `closed group ${closedGroup.code} (${reason})`,
    target: `GroupOrder:${closedGroup.code}`,
    beforeAfter: 'open → preparing',
  });

  const participantUserIds = participants.map((p) => String(p.userId));
  const detail = serializeGroupDetail(closedGroup, participants);
  emitToUsers(participantUserIds, 'group:updated', detail);
  if (createdOrder) {
    await notifyRestaurantManager(closedGroup.restaurantId, 'order:updated', {
      orderId: String(createdOrder._id),
      groupOrderId: String(closedGroup._id),
      status: createdOrder.status,
    });
  }

  return { group: detail, alreadyClosed: false };
}

/**
 * Sweep and close all groups whose backend deadline has elapsed (called by background worker & tests).
 */
export async function closeExpiredGroups() {
  const expired = await groupRepo.findExpiredOpenGroups(new Date());
  const results = [];
  for (const grp of expired) {
    const res = await closeGroupOrder(grp._id, { reason: 'deadline_reached' });
    results.push(res);
  }
  return results;
}

/**
 * Ensure group is still open; if deadline passed, close it immediately on server time.
 */
async function ensureGroupOpenOrClose(groupId) {
  const group = await groupRepo.findGroupById(groupId);
  if (!group) throw notFound('Group order not found.');

  if (group.status === GROUP_ORDER_STATUS.OPEN && new Date(group.deadlineAt).getTime() <= Date.now()) {
    await closeGroupOrder(group._id, { reason: 'deadline_reached' });
    throw conflict('Deadline reached. Group order is now closed; late joins and edits are rejected.', 'GROUP_CLOSED');
  }

  if (group.status !== GROUP_ORDER_STATUS.OPEN) {
    throw conflict('Group order is closed; item changes are no longer accepted.', 'GROUP_CLOSED');
  }

  return group;
}

async function assertEligibleForGroup(userId, group) {
  if (String(group.hostId) === String(userId)) return;
  const followsHost = await followRepo.existsFollow(userId, group.hostId);
  if (!followsHost) {
    throw forbidden('Only followers of the host can view or join this group order.', 'NOT_A_FOLLOWER');
  }
}

export async function listOpenFollowerGroups(userId) {
  await closeExpiredGroups();
  const following = await followRepo.findFollowingUsers(userId);
  const activeFollowedIds = following
    .filter(
      (f) =>
        f.followedId &&
        f.followedId.status !== ACCOUNT_STATUS.SUSPENDED &&
        f.followedId.status !== ACCOUNT_STATUS.PENDING
    )
    .map((f) => f.followedId._id);
  const hostIds = [userId, ...activeFollowedIds];

  const openGroups = await groupRepo.findOpenGroupsByHosts(hostIds);
  // Also include closed/in-progress groups the user participates in
  const myParticipations = await groupRepo.findParticipationsByUser(userId);
  const myGroupIds = myParticipations.map((p) => String(p.groupOrderId));
  const openIds = new Set(openGroups.map((g) => String(g._id)));
  const extraIds = myGroupIds.filter((id) => !openIds.has(id));
  const extraGroups = extraIds.length
    ? await GroupOrder.find({ _id: { $in: extraIds } }).sort({ createdAt: -1 }).limit(20).lean()
    : [];

  const combined = [...openGroups, ...extraGroups];
  const serialized = await Promise.all(
    combined.map(async (grp) => {
      const participants = await groupRepo.findParticipantsSorted(grp._id);
      return serializeGroupDetail(grp, participants);
    })
  );
  return serialized;
}

export async function getGroupDetail(userId, groupId) {
  let group = await groupRepo.findGroupById(groupId);
  if (!group) throw notFound('Group order not found.');

  if (group.status === GROUP_ORDER_STATUS.OPEN && new Date(group.deadlineAt).getTime() <= Date.now()) {
    await closeGroupOrder(group._id, { reason: 'deadline_reached' });
    group = await groupRepo.findGroupById(groupId);
  }

  const existingPart = await groupRepo.findParticipant(group._id, userId);
  if (!existingPart) {
    await assertEligibleForGroup(userId, group);
  }

  const participants = await groupRepo.findParticipantsSorted(group._id);
  return serializeGroupDetail(group, participants);
}

/**
 * Follower joins an open group order before deadline (rejects duplicate joins with 409).
 */
export async function joinGroup(user, groupId, { items }) {
  const group = await ensureGroupOpenOrClose(groupId);
  await assertEligibleForGroup(user.id, group);

  const existing = await groupRepo.findParticipant(group._id, user.id);
  if (existing) {
    throw conflict('You have already joined this group order. Update your items instead.', 'ALREADY_JOINED');
  }

  let requestedItems = items;
  if (!requestedItems || requestedItems.length === 0) {
    const cart = await cartRepo.findByUserId(user.id);
    if (cart && cart.items.length > 0 && String(cart.restaurantId) === String(group.restaurantId)) {
      requestedItems = cart.items.map((i) => ({ productId: String(i.productId), qty: i.qty }));
    }
  }
  if (!requestedItems || requestedItems.length === 0) {
    throw badRequest('Select at least one item from the store to join this group.', [], 'ITEMS_REQUIRED');
  }

  const resolved = await resolveStoreItems(group.restaurantId, requestedItems);

  // Re-verify atomic server deadline right before insert
  const stillOpen = await GroupOrder.findOne({
    _id: group._id,
    status: GROUP_ORDER_STATUS.OPEN,
    deadlineAt: { $gt: new Date() },
  });
  if (!stillOpen) {
    await closeGroupOrder(group._id, { reason: 'deadline_reached' });
    throw conflict('Deadline reached. Late joins are rejected.', 'GROUP_CLOSED');
  }

  try {
    await groupRepo.createParticipant({
      groupOrderId: group._id,
      userId: user.id,
      name: user.name,
      handle: user.handle,
      initials: user.initials,
      isHost: false,
      joinedAt: new Date(),
      items: resolved.items,
      itemsSubtotalPaise: resolved.itemsSubtotalPaise,
      deliverySharePaise: 0,
    });
  } catch (err) {
    if (err.code === 11000) {
      throw conflict('You have already joined this group order.', 'ALREADY_JOINED');
    }
    throw err;
  }

  const participants = await recalculateShares(group._id, group.deliveryFeePaise);
  const detail = serializeGroupDetail(stillOpen, participants);
  emitToUsers(
    participants.map((p) => String(p.userId)),
    'group:updated',
    detail
  );
  return detail;
}

/**
 * Existing participant (or host) updates their items while group is open and before deadline.
 */
export async function updateParticipantItems(user, groupId, { items }) {
  const group = await ensureGroupOpenOrClose(groupId);
  const participant = await groupRepo.findParticipant(group._id, user.id);
  if (!participant) {
    throw forbidden('Join the group order before updating participant items.', 'NOT_A_PARTICIPANT');
  }

  const resolved = await resolveStoreItems(group.restaurantId, items);

  const stillOpen = await GroupOrder.findOne({
    _id: group._id,
    status: GROUP_ORDER_STATUS.OPEN,
    deadlineAt: { $gt: new Date() },
  });
  if (!stillOpen) {
    await closeGroupOrder(group._id, { reason: 'deadline_reached' });
    throw conflict('Group order is closed; item changes are no longer accepted.', 'GROUP_CLOSED');
  }

  participant.items = resolved.items;
  participant.itemsSubtotalPaise = resolved.itemsSubtotalPaise;
  await participant.save();

  const participants = await recalculateShares(group._id, group.deliveryFeePaise);
  const detail = serializeGroupDetail(stillOpen, participants);
  emitToUsers(
    participants.map((p) => String(p.userId)),
    'group:updated',
    detail
  );
  return detail;
}

/**
 * Non-host participant leaves an open group before deadline; delivery shares are recalculated.
 */
export async function leaveGroup(userId, groupId) {
  const group = await ensureGroupOpenOrClose(groupId);
  if (String(group.hostId) === String(userId)) {
    throw badRequest('Host cannot leave their own group order.', [], 'HOST_CANNOT_LEAVE');
  }

  const participant = await groupRepo.findParticipant(group._id, userId);
  if (!participant) {
    throw notFound('You are not a participant in this group order.');
  }

  const stillOpen = await GroupOrder.findOne({
    _id: group._id,
    status: GROUP_ORDER_STATUS.OPEN,
    deadlineAt: { $gt: new Date() },
  });
  if (!stillOpen) {
    await closeGroupOrder(group._id, { reason: 'deadline_reached' });
    throw conflict('Group order is closed; leaving is no longer permitted.', 'GROUP_CLOSED');
  }

  await groupRepo.deleteParticipant(group._id, userId);
  const participants = await recalculateShares(group._id, group.deliveryFeePaise);
  const detail = serializeGroupDetail(stillOpen, participants);

  emitToUsers(
    [...participants.map((p) => String(p.userId)), String(userId)],
    'group:updated',
    detail
  );
  return detail;
}

/**
 * Host manually closes group early and submits fulfilment order to kitchen.
 */
export async function hostCloseGroup(userId, groupId) {
  const group = await groupRepo.findGroupById(groupId);
  if (!group) throw notFound('Group order not found.');
  if (String(group.hostId) !== String(userId)) {
    throw forbidden('Only the group host can close this group order early.');
  }
  if (group.status !== GROUP_ORDER_STATUS.OPEN) {
    throw conflict('Group order is already closed.', 'GROUP_CLOSED');
  }

  const res = await closeGroupOrder(groupId, {
    actorId: userId,
    actorRole: 'customer',
    reason: 'host_manual_close',
  });
  return res.group;
}

/**
 * Host-only delivery OTP retrieval (NFR-PRIV-02). Never exposed to participants or partners.
 */
export async function getHostGroupOtp(userId, groupId) {
  const group = await groupRepo.findGroupById(groupId, '+deliveryOtpEncrypted');
  if (!group) throw notFound('Group order not found.');
  if (String(group.hostId) !== String(userId)) {
    throw forbidden('Delivery OTP is private to the group host.');
  }
  const otp = decryptOtp(group.deliveryOtpEncrypted);
  if (!otp) throw notFound('Delivery OTP unavailable.');
  return { groupId: String(group._id), code: group.code, otp };
}
