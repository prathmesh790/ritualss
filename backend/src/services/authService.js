import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS, ROLES } from '../constants/index.js';
import { sendRegistrationOtpEmail } from '../integrations/email.js';
import * as userRepo from '../repositories/userRepository.js';
import * as auditService from './auditService.js';
import { conflict, forbidden, notFound, tooManyRequests, unauthorized, badRequest } from '../utils/AppError.js';
import { generateNumericOtp, hashOtp, verifyOtpHash } from '../utils/otpCrypto.js';
import { computeInitials, normalizeHandle } from '../utils/sanitize.js';

const BCRYPT_ROUNDS = 10;

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      handle: user.handle,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * Register a pending customer account, send 6-digit email OTP, and fail safely if SMTP fails.
 */
export async function registerCustomer({ name, handle, email, password }) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanHandle = normalizeHandle(handle);

  const [existingEmail, existingHandle] = await Promise.all([
    userRepo.findByEmail(cleanEmail),
    userRepo.findByHandle(cleanHandle),
  ]);

  if (existingEmail) {
    throw conflict('An account with this email address already exists.', 'DUPLICATE_EMAIL');
  }
  if (existingHandle) {
    throw conflict('This public User ID is already taken. Please choose another handle.', 'DUPLICATE_HANDLE');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const otp = generateNumericOtp(6);
  const otpExpiresAt = new Date(Date.now() + env.otpExpirySeconds * 1000);

  const user = await userRepo.createUser({
    name: name.trim(),
    handle: cleanHandle,
    email: cleanEmail,
    passwordHash,
    role: ROLES.CUSTOMER,
    status: ACCOUNT_STATUS.PENDING,
    bio: 'Campus Member',
    initials: computeInitials(name),
    emailOtpHash: hashOtp(otp),
    emailOtpExpiresAt: otpExpiresAt,
    emailOtpAttempts: 0,
    emailOtpResendCount: 0,
  });

  let mailResult;
  try {
    mailResult = await sendRegistrationOtpEmail({
      to: cleanEmail,
      name: user.name,
      otp,
      expiresMinutes: Math.ceil(env.otpExpirySeconds / 60),
    });
  } catch (err) {
    // Avoid leaving an unverified orphaned pending account when initial SMTP fails (PRD §9).
    await user.deleteOne();
    throw err;
  }

  return {
    user: user.toSafeSession(),
    expiresInSeconds: env.otpExpirySeconds,
    ...(mailResult?.devOtp ? { devOtp: mailResult.devOtp } : {}),
  };
}

/**
 * Verify 6-digit registration email OTP with expiry and attempt limits.
 */
export async function verifyRegistrationOtp({ email, otp }) {
  const cleanEmail = email.trim().toLowerCase();
  const user = await userRepo.findByEmail(
    cleanEmail,
    '+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpResendCount'
  );

  if (!user) {
    throw notFound('No pending account found for this email.', 'ACCOUNT_NOT_FOUND');
  }
  if (user.status === ACCOUNT_STATUS.VERIFIED || user.status === ACCOUNT_STATUS.ACTIVE) {
    throw conflict('This account is already verified.', 'ALREADY_VERIFIED');
  }
  if (user.status === ACCOUNT_STATUS.SUSPENDED) {
    throw forbidden('This account is suspended.', 'ACCOUNT_SUSPENDED');
  }

  if (!user.emailOtpExpiresAt || user.emailOtpExpiresAt.getTime() <= Date.now()) {
    await auditService.recordAudit({
      actorId: user._id,
      actor: cleanEmail,
      actorRole: user.role,
      action: 'failed email OTP verification (expired)',
      target: `User:${user.handle}`,
      outcome: 'failure',
    });
    throw badRequest('This OTP has expired. Please request a fresh OTP.', [], 'OTP_EXPIRED');
  }

  if ((user.emailOtpAttempts || 0) >= env.otpMaxAttempts) {
    throw tooManyRequests(
      'Maximum OTP verification attempts exceeded. Request a new OTP to continue.',
      'OTP_ATTEMPTS_EXCEEDED'
    );
  }

  const matches = verifyOtpHash(otp, user.emailOtpHash);
  if (!matches) {
    user.emailOtpAttempts = (user.emailOtpAttempts || 0) + 1;
    await user.save();
    await auditService.recordAudit({
      actorId: user._id,
      actor: cleanEmail,
      actorRole: user.role,
      action: `failed email OTP verification (${user.emailOtpAttempts}/${env.otpMaxAttempts})`,
      target: `User:${user.handle}`,
      outcome: 'failure',
    });
    throw badRequest(
      `Invalid OTP (${user.emailOtpAttempts}/${env.otpMaxAttempts} attempts).`,
      [],
      'INVALID_OTP'
    );
  }

  user.status = ACCOUNT_STATUS.VERIFIED;
  user.emailOtpHash = undefined;
  user.emailOtpExpiresAt = undefined;
  user.emailOtpAttempts = 0;
  user.emailOtpResendCount = 0;
  await user.save();

  const token = signAccessToken(user);
  return {
    token,
    user: user.toSafeSession(),
  };
}

/**
 * Resend registration email OTP subject to configured resend cap.
 */
export async function resendRegistrationOtp({ email }) {
  const cleanEmail = email.trim().toLowerCase();
  const user = await userRepo.findByEmail(
    cleanEmail,
    '+emailOtpHash +emailOtpExpiresAt +emailOtpAttempts +emailOtpResendCount'
  );

  if (!user) {
    throw notFound('Account not found.', 'ACCOUNT_NOT_FOUND');
  }
  if (user.status === ACCOUNT_STATUS.SUSPENDED) {
    throw forbidden('This account is suspended.', 'ACCOUNT_SUSPENDED');
  }
  if (user.status !== ACCOUNT_STATUS.PENDING) {
    throw conflict('Account is already verified or ineligible for OTP resend.', 'ALREADY_VERIFIED');
  }
  if ((user.emailOtpResendCount || 0) >= env.otpMaxResends) {
    throw tooManyRequests('Maximum OTP resend limit reached.', 'OTP_RESEND_LIMIT');
  }

  const otp = generateNumericOtp(6);
  const prevState = {
    emailOtpHash: user.emailOtpHash,
    emailOtpExpiresAt: user.emailOtpExpiresAt,
    emailOtpAttempts: user.emailOtpAttempts,
    emailOtpResendCount: user.emailOtpResendCount,
  };

  user.emailOtpHash = hashOtp(otp);
  user.emailOtpExpiresAt = new Date(Date.now() + env.otpExpirySeconds * 1000);
  user.emailOtpAttempts = 0;
  user.emailOtpResendCount = (user.emailOtpResendCount || 0) + 1;

  let mailResult;
  try {
    mailResult = await sendRegistrationOtpEmail({
      to: cleanEmail,
      name: user.name,
      otp,
      expiresMinutes: Math.ceil(env.otpExpirySeconds / 60),
    });
    await user.save();
  } catch (err) {
    Object.assign(user, prevState);
    throw err;
  }

  return {
    resendsRemaining: Math.max(0, env.otpMaxResends - user.emailOtpResendCount),
    expiresInSeconds: env.otpExpirySeconds,
    ...(mailResult?.devOtp ? { devOtp: mailResult.devOtp } : {}),
  };
}

/**
 * Authenticate verified/active user with email + bcrypt password check and issue JWT.
 */
export async function login({ email, password, role }) {
  const cleanEmail = email.trim().toLowerCase();
  const user = await userRepo.findByEmail(cleanEmail, '+passwordHash');

  if (!user) {
    await auditService.recordAudit({
      actor: cleanEmail,
      actorRole: 'system',
      action: 'failed login (unknown email)',
      target: `Auth:${cleanEmail}`,
      outcome: 'failure',
    });
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    await auditService.recordAudit({
      actorId: user._id,
      actor: cleanEmail,
      actorRole: user.role,
      action: 'failed login (invalid password)',
      target: `User:${user.handle}`,
      outcome: 'failure',
    });
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (role && user.role !== role) {
    throw forbidden(`Account role mismatch. Expected '${user.role}', got '${role}'.`, 'ROLE_MISMATCH');
  }

  if (user.status === ACCOUNT_STATUS.PENDING) {
    throw forbidden('Please verify your email OTP before signing in.', 'ACCOUNT_UNVERIFIED');
  }

  if (user.status === ACCOUNT_STATUS.SUSPENDED) {
    throw forbidden('This account is suspended. Please contact a platform administrator.', 'ACCOUNT_SUSPENDED');
  }

  const token = signAccessToken(user);
  return {
    token,
    user: user.toSafeSession(),
  };
}
