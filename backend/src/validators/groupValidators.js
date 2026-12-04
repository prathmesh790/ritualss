import { z } from 'zod';
import { OFFLINE_PAYMENT_MODES } from '../constants/index.js';

const objectIdString = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format.');

const itemInputSchema = z.object({
  productId: objectIdString,
  qty: z.number().int('Quantity must be a positive integer.').min(1).max(50),
});

export const groupIdParamSchema = {
  params: z.object({
    id: objectIdString,
  }),
};

export const createGroupSchema = {
  body: z
    .object({
      storeId: objectIdString.optional(),
      storeName: z.string().trim().min(2).max(100).optional(),
      meetingPoint: z.string().trim().min(3, 'Please specify a common campus meeting point.').max(120),
      windowMinutes: z.number().int().min(1, 'Join deadline must be at least 1 minute in the future.').max(240),
      offlinePaymentMode: z.enum(OFFLINE_PAYMENT_MODES).default('Cash at meeting point'),
      items: z.array(itemInputSchema).min(1).max(50).optional(),
    })
    .refine((d) => Boolean(d.storeId || d.storeName), {
      message: 'Either storeId or storeName is required.',
      path: ['storeName'],
    }),
};

export const joinGroupSchema = {
  params: groupIdParamSchema.params,
  body: z.object({
    items: z.array(itemInputSchema).min(1).max(50).optional(),
  }),
};

export const updateGroupItemsSchema = {
  params: groupIdParamSchema.params,
  body: z.object({
    items: z.array(itemInputSchema).min(1, 'Keep at least one item or leave the group.').max(50),
  }),
};
