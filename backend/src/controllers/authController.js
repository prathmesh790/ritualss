import * as authService from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerCustomer(req.body);
  return sendSuccess(res, result, 201, 'Verification OTP sent to your email.');
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyRegistrationOtp(req.body);
  return sendSuccess(res, result, 200, 'Email verified successfully.');
});

export const resendOtp = asyncHandler(async (req, res) => {
  const result = await authService.resendRegistrationOtp(req.body);
  return sendSuccess(res, result, 200, 'New verification OTP sent.');
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  return sendSuccess(res, result, 200, 'Signed in successfully.');
});
