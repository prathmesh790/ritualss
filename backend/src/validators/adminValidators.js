import { z } from 'zod';
import { ACCOUNT_STATUS, ALL_ROLES } from '../constants/index.js';

const objectIdString = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format.');

export const idParamSchema = {
  params: z.object({ id: objectIdString }),
};

export const updateUserStatusSchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    status: z.enum([ACCOUNT_STATUS.VERIFIED, ACCOUNT_STATUS.ACTIVE, ACCOUNT_STATUS.SUSPENDED]),
  }),
};

export const updateUserRoleSchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    role: z.enum(ALL_ROLES),
  }),
};

export const createRestaurantSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    meetingContext: z.string().trim().min(2).max(140),
    deliveryFeeInr: z.coerce.number().finite().min(0),
    managerEmail: z.string().trim().email(),
  }),
};

export const createDeliveryStaffSchema = {
  body: z.object({
    name: z.string().trim().min(2).max(80),
    handle: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^@?[a-zA-Z0-9_]+$/),
    email: z.string().trim().email(),
    password: z.string().min(6).max(128).optional(),
  }),
};

export const assignDeliverySchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    deliveryBoyId: objectIdString,
  }),
};

const emptyToUndefined = (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val);

export const createAdSchema = {
  body: z.object({
    title: z.string().trim().min(2).max(120),
    subtitle: z.string().trim().min(2).max(240),
    placement: z.preprocess(emptyToUndefined, z.string().trim().min(2).max(80).default('Customer Home')),
    activeWindow: z.preprocess(emptyToUndefined, z.string().trim().min(2).max(80).default('All day')),
  }),
};

export const updateChargeSchema = {
  body: z.object({
    amountInr: z.coerce.number().finite().min(0, 'Charge amount must be non-negative.'),
    active: z.boolean().optional().default(true),
  }),
};
