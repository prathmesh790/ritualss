import crypto from 'crypto';
import { env } from '../config/env.js';

function getAesKey() {
  return crypto.createHash('sha256').update(env.otpEncryptionKey).digest();
}

/**
 * Generate a cryptographically random numeric OTP of `digits` length.
 */
export function generateNumericOtp(digits = 4) {
  const min = 10 ** (digits - 1);
  const max = 10 ** digits;
  return String(crypto.randomInt(min, max));
}

/**
 * Hash an OTP with SHA-256 + server pepper for constant-time comparison.
 */
export function hashOtp(otp) {
  return crypto.createHmac('sha256', env.otpEncryptionKey).update(String(otp).trim()).digest('hex');
}

/**
 * Timing-safe verification of a candidate OTP against a stored HMAC-SHA256 digest.
 */
export function verifyOtpHash(candidateOtp, storedHash) {
  if (!candidateOtp || !storedHash) return false;
  const candidateHash = hashOtp(candidateOtp);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Encrypt a host-only OTP using AES-256-GCM so only authorized host endpoints can reveal it.
 */
export function encryptOtp(otp) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(otp), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt a previously encrypted host-only OTP.
 */
export function decryptOtp(payload) {
  if (!payload) return null;
  const [ivHex, tagHex, dataHex] = payload.split(':');
  if (!ivHex || !tagHex || !dataHex) return null;
  const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}
