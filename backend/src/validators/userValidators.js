import { z } from 'zod';

export const updateProfileSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(80).optional(),
    bio: z.string().trim().max(200, 'Bio cannot exceed 200 characters.').optional(),
  }),
};

export const lookupUserSchema = {
  query: z.object({
    handle: z.string().trim().min(2, 'Please provide a public user ID.'),
  }),
};

export const handleParamSchema = {
  params: z.object({
    handle: z.string().trim().min(2),
  }),
};
