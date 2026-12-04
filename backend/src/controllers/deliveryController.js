import * as deliveryService from '../services/deliveryService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listAssignments = asyncHandler(async (req, res) => {
  const assignments = await deliveryService.listMyAssignments(req.user.id, { status: req.query.status });
  return sendSuccess(res, assignments);
});

export const updateStatus = asyncHandler(async (req, res) => {
  const updated = await deliveryService.updateAssignmentStatus(req.user, req.params.id, req.body.status);
  return sendSuccess(res, updated, 200, `Delivery status updated to ${updated.status}.`);
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const completed = await deliveryService.verifyDeliveryOtp(req.user, req.params.id, req.body.otp);
  return sendSuccess(res, completed, 200, 'OTP verified! Delivery completed.');
});
