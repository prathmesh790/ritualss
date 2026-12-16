import { z } from 'zod';
import { ORDER_STATUS } from '../constants/index.js';

const objectIdString = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format.');

export const createProductSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Product name is required.').max(100),
    priceInr: z.coerce.number().finite().positive('Price must be a positive INR amount.'),
    description: z.string().trim().max(300).optional(),
    available: z
      .union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')])
      .optional()
      .default(true),
    visualTone: z.enum(['citrus', 'berry', 'tropical', 'mart']).optional(),
  }),
};

export const updateProductSchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    priceInr: z.coerce.number().finite().positive('Price must be a positive INR amount.').optional(),
    description: z.string().trim().max(300).optional(),
    available: z
      .union([z.boolean(), z.enum(['true', 'false']).transform((v) => v === 'true')])
      .optional(),
    visualTone: z.enum(['citrus', 'berry', 'tropical', 'mart']).optional(),
  }),
};

export const updateRestaurantOrderStatusSchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    status: z.enum([ORDER_STATUS.PREPARING, ORDER_STATUS.READY_FOR_PICKUP]),
    deliveryBoyId: objectIdString.optional(),
  }),
};
