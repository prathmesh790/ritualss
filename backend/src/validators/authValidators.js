import { z } from 'zod';
import { ALL_ROLES } from '../constants/index.js';

export const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(80),
    handle: z
      .string()
      .trim()
      .min(3, 'Public User ID must be at least 3 characters.')
      .max(30)
      .regex(/^@?[a-zA-Z0-9_]+$/, 'Public User ID may contain only letters, numbers, and underscores.'),
    email: z.string().trim().email('Please enter a valid email address.').max(120),
    password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  }),
};

export const verifyOtpSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required.'),
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code.'),
  }),
};

export const resendOtpSchema = {
  body: z.object({
    email: z.string().trim().email('Valid email is required.'),
  }),
};

export const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Please enter a valid account email address.'),
    password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
    role: z.enum(ALL_ROLES).optional(),
  }),
};
