import * as notificationRepo from '../repositories/notificationRepository.js';
import { notFound } from '../utils/AppError.js';

export async function listUserNotifications(userId) {
  const rows = await notificationRepo.findUserNotifications(userId);
  return rows.map((n) => ({
    id: String(n._id),
    hostName: n.hostName,
    hostHandle: n.hostHandle,
    store: n.storeName,
    meetingPoint: n.meetingPoint,
    groupId: n.groupOrderId ? String(n.groupOrderId) : null,
    kind: n.kind,
    customMessage: n.customMessage,
    unread: n.unread,
    createdAt: n.createdAt,
  }));
}

export async function markRead(userId, notificationId) {
  const updated = await notificationRepo.markNotificationRead(notificationId, userId);
  if (!updated) throw notFound('Notification not found.');
  return { id: String(updated._id), unread: updated.unread };
}

export async function markAllRead(userId) {
  await notificationRepo.markAllRead(userId);
  return { markedAllRead: true };
}
