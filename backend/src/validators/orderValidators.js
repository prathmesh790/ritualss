import { z } from 'zod';
import { OFFLINE_PAYMENT_MODES } from '../constants/index.js';

export const createIndividualOrderSchema = {
  body: z.object({
    meetingPoint: z.string().trim().min(3, 'Meeting point must be at least 3 characters.').max(120),
    offlinePaymentMode: z.enum(OFFLINE_PAYMENT_MODES).default('Cash at meeting point'),
    idempotencyKey: z.string().trim().min(4).max(100).optional(),
  }),
};

export const orderIdParamSchema = {
  params: z.object({
    id: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid order ID.'),
  }),
};
