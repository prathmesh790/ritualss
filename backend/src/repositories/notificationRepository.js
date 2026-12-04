import { Notification } from '../models/Notification.js';

export async function createManyNotifications(docs) {
  if (!docs.length) return [];
  return Notification.insertMany(docs);
}

export async function findUserNotifications(recipientId, limit = 50) {
  return Notification.find({ recipientId }).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function markNotificationRead(notificationId, recipientId) {
  return Notification.findOneAndUpdate(
    { _id: notificationId, recipientId },
    { $set: { unread: false } },
    { new: true }
  );
}

export async function markAllRead(recipientId) {
  return Notification.updateMany({ recipientId, unread: true }, { $set: { unread: false } });
}
