import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { serviceUnavailable } from '../utils/AppError.js';

let customTransport = null;

/**
 * Allow tests to inject a mock/capture transport without real network calls.
 */
export function setEmailTransportForTesting(transport) {
  customTransport = transport;
}

function createTransport() {
  if (customTransport) return customTransport;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }
  return nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });
}

/**
 * Send registration email OTP via configured SMTP.
 * Never logs the OTP value and always raises a controlled 503 if delivery fails.
 */
export async function sendRegistrationOtpEmail({ to, name, otp, expiresMinutes }) {
  const transport = createTransport();
  if (!transport) {
    if (env.nodeEnv === 'development' && !env.isProduction && !env.isTest) {
      logger.warn('SMTP not configured; returning development OTP preview', { recipient: to });
      return { deliveredVia: 'dev_preview', devOtp: otp };
    }
    logger.error('SMTP transport is not configured', { recipient: to });
    throw serviceUnavailable('Email delivery service is not configured. Please contact support.', 'SMTP_UNAVAILABLE');
  }

  try {
    await transport.sendMail({
      from: env.smtp.from,
      to,
      subject: 'Rituals — Your Email Verification OTP',
      text: `Hi ${name},\n\nYour Rituals verification code is ${otp}. It expires in ${expiresMinutes} minutes.\n\nIf you did not request this, please ignore this email.`,
    });
    logger.info('Registration OTP email dispatched', { recipient: to });
    return { deliveredVia: 'smtp' };
  } catch (err) {
    logger.error('SMTP delivery failed for registration OTP', { recipient: to, err });
    throw serviceUnavailable('Failed to send verification email via SMTP. Please try again later.', 'SMTP_FAILURE');
  }
}
