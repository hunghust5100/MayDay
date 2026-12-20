import { api } from '@/core/api';
import { toApiDate } from '@/shared/utils';

import type {
  CreatePrescriptionPayload,
  MedicineCatalogItem,
  Prescription,
  StopInstruction,
  StopMedicationInfo,
} from '../types';

function normalizePrescription(raw: Record<string, unknown>): Prescription {
  const id = Number(raw.prescription_id ?? raw.id ?? 0);
  const rawItems = Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]) : [];
  return {
    id,
    exam_id: raw.exam_id == null ? undefined : Number(raw.exam_id),
    medical_record_id: Number(raw.record_id ?? raw.medical_record_id ?? 0),
    doctor_id: raw.doctor_id === undefined ? undefined : Number(raw.doctor_id),
    doctor_name: raw.doctor_name ? String(raw.doctor_name) : null,
    prescribed_date: raw.prescribed_date ? String(raw.prescribed_date) : null,
    prescription_status: raw.prescription_status ? String(raw.prescription_status) : null,
    note: raw.treatment_notes
      ? String(raw.treatment_notes)
      : raw.note
        ? String(raw.note)
        : null,
    stop_medication_next_time: Boolean(raw.stop_medication_next_time),
    medications_to_stop_before_follow_up: raw.medications_to_stop_before_follow_up
      ? String(raw.medications_to_stop_before_follow_up)
      : null,
    items: rawItems.map((it) => ({
      id: it.prescription_item_id !== undefined ? Number(it.prescription_item_id) : (it.id as number | undefined),
      medicine_id: it.medicine_id ? String(it.medicine_id) : null,
      medicine_name: String(it.medicine_name ?? it.custom_medicine_name ?? ''),
      dosage: it.dosage ? String(it.dosage) : null,
      frequency: it.frequency ? String(it.frequency) : null,
      duration: it.duration ? String(it.duration) : null,
      instruction: it.instruction ? String(it.instruction) : null,
    })),
    created_at: String(raw.created_at ?? raw.prescribed_date ?? ''),
    updated_at: raw.updated_at ? String(raw.updated_at) : undefined,
  };
}

export const prescriptionsApi = {
  listByRecord: async (recordId: number, signal?: AbortSignal): Promise<Prescription[]> => {
    const res = await api.get<
      Record<string, unknown>[] | { items?: Record<string, unknown>[]; content?: Record<string, unknown>[] }
    >('/prescriptions', {
      query: { record_id: recordId, page: 1, page_size: 50 },
      signal,
    });
    const list = Array.isArray(res) ? res : (res?.items ?? res?.content ?? []);
    return list.map(normalizePrescription);
  },

  create: async (payload: CreatePrescriptionPayload): Promise<Prescription> => {
    const raw = await api.post<Record<string, unknown>>('/prescriptions', {
      record_id: payload.medical_record_id,
      exam_id: payload.exam_id,
      prescribed_date: payload.prescribed_date ?? toApiDate(new Date()),
      prescription_status: payload.prescription_status ?? 'DANG_DIEU_TRI',
      treatment_notes: payload.note || undefined,
      stop_medication_next_time: payload.stop_medication_next_time ?? false,
      medications_to_stop_before_follow_up: payload.medications_to_stop_before_follow_up || undefined,
      items: payload.items.map((item) => ({
        ...(item.medicine_id
          ? { medicine_id: item.medicine_id }
          : { custom_medicine_name: item.medicine_name }),
        dosage: [item.dosage, item.frequency, item.instruction].filter(Boolean).join(' · ') || undefined,
        duration: item.duration || undefined,
      })),
    });
    return normalizePrescription(raw);
  },

  update: async (
    prescriptionId: number,
    body: {
      prescription_status?: string;
      treatment_notes?: string;
      stop_medication_next_time?: boolean;
      medications_to_stop_before_follow_up?: string;
    },
  ): Promise<Prescription> =>
    normalizePrescription(await api.put<Record<string, unknown>>(`/prescriptions/${prescriptionId}`, body)),

  medicines: async (treatmentGroup?: string, signal?: AbortSignal): Promise<MedicineCatalogItem[]> => {
    const rows = await api.get<MedicineCatalogItem[]>('/medicines', {
      query: { treatment_group: treatmentGroup },
      signal,
    });
    return Array.isArray(rows) ? rows : [];
  },

  stopInstructions: (prescriptionId: number, signal?: AbortSignal) =>
    api.get<StopMedicationInfo>('/stop-instructions', {
      query: { prescription_id: prescriptionId },
      signal,
    }),

  upsertStopInstructions: (prescriptionId: number, instructions: StopInstruction[]) =>
    api.put<StopMedicationInfo>('/stop-instructions', {
      prescription_id: prescriptionId,
      instructions,
    }),
};
