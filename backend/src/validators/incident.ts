import { z } from 'zod';
import { categories, priorities, statuses } from '../domain/incident.js';
const title = z.string().trim().min(3).max(160);
const description = z.string().trim().min(10).max(10000);
const affectedService = z.string().trim().min(1).max(160);
export const createIncidentSchema = z
  .object({
    title,
    description,
    affectedService,
    category: z.enum(categories),
    priority: z.enum(priorities),
  })
  .strict();
export const editIncidentSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    affectedService: affectedService.optional(),
    category: z.enum(categories).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export const assignSchema = z
  .object({ engineerId: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();
export const resolveSchema = z
  .object({
    rootCause: z.string().trim().min(1).max(4000),
    resolutionSummary: z.string().trim().min(5).max(8000),
  })
  .strict();
export const listSchema = z
  .object({
    search: z.string().trim().max(160).optional(),
    category: z.enum(categories).optional(),
    priority: z.enum(priorities).optional(),
    status: z.enum(statuses).optional(),
    engineerId: z
      .string()
      .regex(/^[a-f\d]{24}$/i)
      .optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(['newest', 'oldest', 'priority']).default('newest'),
  })
  .strict();
