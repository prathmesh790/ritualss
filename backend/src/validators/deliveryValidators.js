import { z } from 'zod';
import { DELIVERY_STATUS } from '../constants/index.js';

const objectIdString = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'Invalid assignment ID.');

export const updateDeliveryStatusSchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    status: z.enum([DELIVERY_STATUS.PICKED_UP, DELIVERY_STATUS.OUT_FOR_DELIVERY]),
  }),
};

export const verifyDeliveryOtpSchema = {
  params: z.object({ id: objectIdString }),
  body: z.object({
    otp: z.string().trim().regex(/^\d{4}$/, 'Delivery OTP must be a 4-digit numeric code.'),
  }),
};
