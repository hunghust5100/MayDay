import { z } from 'zod';

export const recordUpdateSchema = z.object({
  status: z.enum(['completed', 'cancelled', 'in_progress', 'draft']),
  instructions: z.string().trim(),
});

export const createRecordSchema = z.object({
  loai_benh_an: z.enum(['CAP', 'MAN']).default('MAN'),
  template_id: z.string().optional(),
  patient_id: z.number().int().positive().optional(),
});
