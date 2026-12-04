import * as notificationService from '../services/notificationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const notifications = await notificationService.listUserNotifications(req.user.id);
  return sendSuccess(res, notifications);
});

export const markRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markRead(req.user.id, req.params.id);
  return sendSuccess(res, result);
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllRead(req.user.id);
  return sendSuccess(res, result);
});
