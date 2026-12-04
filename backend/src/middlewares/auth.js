import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/index.js';
import { User } from '../models/User.js';
import { forbidden, unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Verify JWT Bearer token and hydrate req.user from live database state so suspended or
 * role-changed accounts are enforced immediately.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw unauthorized('Missing or malformed Authorization header.');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw unauthorized('Missing authentication token.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw unauthorized('Invalid or expired authentication token.');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw unauthorized('Account associated with this token no longer exists.');
  }

  if (user.status === ACCOUNT_STATUS.PENDING) {
    throw forbidden('Please verify your email OTP before accessing this resource.', 'ACCOUNT_UNVERIFIED');
  }
  if (user.status === ACCOUNT_STATUS.SUSPENDED) {
    throw forbidden('This account is suspended. Please contact an administrator.', 'ACCOUNT_SUSPENDED');
  }

  req.user = {
    id: String(user._id),
    role: user.role,
    name: user.name,
    handle: user.handle,
    email: user.email,
    initials: user.initials,
    bio: user.bio || '',
    status: user.status,
  };
  next();
});

/**
 * Enforce role-based access control on backend routes regardless of frontend visibility.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(forbidden(`Role '${req.user.role}' is not authorized to access this endpoint.`));
    }
    return next();
  };
}
