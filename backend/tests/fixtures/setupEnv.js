import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-rituals-backend-suite-32chars';
process.env.OTP_ENCRYPTION_KEY =
  process.env.OTP_ENCRYPTION_KEY || 'test-otp-encryption-key-for-rituals-32chars';
process.env.MONGOMS_DOWNLOAD_DIR =
  process.env.MONGOMS_DOWNLOAD_DIR || path.resolve(__dirname, '../../.cache/mongodb-binaries');
