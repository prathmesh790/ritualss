import { z } from 'zod';

const objectIdString = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid productId format.');

export const addCartItemSchema = {
  body: z.object({
    productId: objectIdString,
    qty: z.number().int('Quantity must be a positive integer.').min(1).max(50).default(1),
  }),
};

export const updateCartItemSchema = {
  params: z.object({
    productId: objectIdString,
  }),
  body: z.object({
    qty: z.number().int('Quantity must be a non-negative integer.').min(0).max(50),
  }),
};

export const replaceCartSchema = {
  body: z.object({
    items: z
      .array(
        z.object({
          productId: objectIdString,
          qty: z.number().int().min(1).max(50),
        })
      )
      .min(1, 'At least one item is required.')
      .max(50),
  }),
};
