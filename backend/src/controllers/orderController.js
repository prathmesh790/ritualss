import * as orderService from '../services/orderService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const createOrder = asyncHandler(async (req, res) => {
  const result = await orderService.placeIndividualOrder(req.user, req.body);
  return sendSuccess(
    res,
    result.order,
    result.deduplicated ? 200 : 201,
    result.deduplicated ? 'Existing order returned for idempotency key.' : 'Order placed successfully.'
  );
});

export const getOrderHistory = asyncHandler(async (req, res) => {
  const history = await orderService.getCustomerOrderHistory(req.user.id);
  return sendSuccess(res, history);
});

export const getOrderOtp = asyncHandler(async (req, res) => {
  const otpPayload = await orderService.getOwnerOrderOtp(req.user.id, req.params.id);
  return sendSuccess(res, otpPayload);
});
