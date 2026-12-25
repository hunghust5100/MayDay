import { z } from 'zod';

import { rules } from '@/shared/form';

export const prescriptionItemSchema = z.object({
  medicine_id: rules.optional(),
  medicine_name: rules.required('tên thuốc'),
  dosage: rules.required('liều dùng'),
  frequency: rules.optional(),
  duration: rules.required('thời gian dùng').max(100, 'Thời gian dùng tối đa 100 ký tự'),
  instruction: rules.optional(),
}).refine(
  (item) => [item.dosage, item.frequency, item.instruction].filter(Boolean).join(' · ').length <= 100,
  { path: ['dosage'], message: 'Liều dùng, tần suất và cách dùng gộp lại tối đa 100 ký tự' },
);

export const prescriptionSchema = z.object({
  note: rules.optional(),
  items: z.array(prescriptionItemSchema).min(1, 'Đơn thuốc phải có ít nhất 1 thuốc'),
});

export type PrescriptionFormValues = z.input<typeof prescriptionSchema>;
