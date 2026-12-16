import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const isTest = process.env.NODE_ENV === 'test';
const jwtSecret = process.env.JWT_SECRET || (isTest ? 'test-jwt-secret-for-rituals-backend-suite-32chars' : '');

if (!jwtSecret || jwtSecret.length < 16) {
  throw new Error('JWT_SECRET environment variable must be set (min 16 characters).');
}

const otpEncKey = process.env.OTP_ENCRYPTION_KEY || jwtSecret;
const frontendOriginRaw =
  process.env.FRONTEND_URL || 'https://ritualss.vercel.app,http://localhost:5173,http://localhost:3000';
const allowedOrigins = Array.from(
  new Set([
    ...frontendOriginRaw
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
    'https://ritualss.vercel.app',
    'http://localhost:5173',
    'http://localhost:3000',
  ])
);

const VERCEL_PREVIEW_RE = /^https:\/\/ritualss(?:-[a-z0-9-]+)?\.vercel\.app$/i;

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  return allowedOrigins.includes(normalized) || VERCEL_PREVIEW_RE.test(normalized);
}

export function corsOriginValidator(origin, callback) {
  if (isAllowedOrigin(origin)) {
    return callback(null, true);
  }
  return callback(new AppError(`Origin ${origin} not allowed by CORS`, 403, 'CORS_NOT_ALLOWED'));
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest,
  port: toInt(process.env.PORT, 5000),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rituals',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  otpEncryptionKey: otpEncKey,
  frontendUrl: allowedOrigins[0] || 'https://ritualss.vercel.app',
  allowedOrigins,
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: toInt(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.EMAIL_FROM || 'Rituals <no-reply@example.test>',
  },
  uploadDir: path.resolve(backendRoot, process.env.UPLOAD_DIR || 'uploads'),
  otpExpirySeconds: toInt(process.env.OTP_EXPIRY_SECONDS, 600),
  otpMaxAttempts: toInt(process.env.OTP_MAX_ATTEMPTS, 3),
  otpMaxResends: toInt(process.env.OTP_MAX_RESENDS, 3),
  groupClosureIntervalMs: toInt(process.env.GROUP_CLOSURE_INTERVAL_MS, 5000),
};
