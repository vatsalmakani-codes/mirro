import { z } from 'zod';

export const uuidSchema = z.string().uuid('Invalid UUID format');

export const registerSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(255),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const createObjectSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(['sticky', 'rect', 'ellipse', 'text', 'connector', 'frame']),
  x: z.number().finite().min(-1_000_000).max(1_000_000).default(0),
  y: z.number().finite().min(-1_000_000).max(1_000_000).default(0),
  w: z.number().finite().min(-100_000).max(100_000).optional(),
  h: z.number().finite().min(-100_000).max(100_000).optional(),
  text: z.string().max(10_000).default(''),
  color: z.string().max(40).optional(),
  strokeColor: z.string().max(40).optional(),
  fontSize: z.number().min(8).max(120).optional(),
  fromId: z.string().max(100).optional(),
  toId: z.string().max(100).optional(),
  zIndex: z.number().int().optional(),
  frameId: z.string().max(100).optional(),
});

export const patchObjectSchema = createObjectSchema.partial();

export const createCommentSchema = z.object({
  objectId: z.string().max(100).nullable().optional(),
  parentId: z.string().uuid().nullable().optional(),
  body: z.string().trim().min(1, 'Comment cannot be empty').max(4000),
});
