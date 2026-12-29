import { api } from '@/core/api';
import { isPatientUser, session } from '@/core/auth';
import type { MedicalRecordStatus } from '@/shared/types';
import type { AnswerInput } from '@/shared/types/clinical-form';

import type {
  CreateRecordRequest,
  MedicalRecord,
  RecordAnswer,
  RecordFilters,
  RecordSummary,
  UpdateRecordRequest,
  UpsertAcuteDiagnosisRequest,
  UpsertAllergyContextRequest,
  UpsertChronicDiagnosisRequest,
  UpsertInfectionStatusRequest,
  UpsertPreviousEpisodesRequest,
  UpsertSelfHistoryRequest,
} from '../types';

function normalizeRecord(raw: Record<string, unknown>): MedicalRecord {
  const id = Number(raw.record_id ?? raw.medical_record_id ?? 0);
  return {
    medical_record_id: id,
    record_id: id,
    patient_id: Number(raw.patient_id ?? 0),
    record_type: raw.record_type ? String(raw.record_type) : undefined,
    assigned_doctor_id:
      raw.assigned_doctor_id === undefined || raw.assigned_doctor_id === null
        ? null
        : Number(raw.assigned_doctor_id),
    created_by: raw.created_by === undefined ? undefined : Number(raw.created_by),
    template_id: raw.template_id ? String(raw.template_id) : null,
    status: (raw.status ? String(raw.status) : 'draft') as MedicalRecordStatus,
    instructions: raw.instructions ? String(raw.instructions) : null,
    created_at: String(raw.first_examination_at ?? raw.created_at ?? ''),
    updated_at: raw.updated_at ? String(raw.updated_at) : undefined,
    completed_at: raw.completed_at ? String(raw.completed_at) : null,
    patient_name: raw.full_name
      ? String(raw.full_name)
      : raw.patient_name
        ? String(raw.patient_name)
        : undefined,
    assigned_doctor_name: raw.assigned_doctor_name ? String(raw.assigned_doctor_name) : null,
    referral_diagnosis: raw.referral_diagnosis ? String(raw.referral_diagnosis) : null,
    initial_clinic_diagnosis: raw.initial_clinic_diagnosis ? String(raw.initial_clinic_diagnosis) : null,
    onset_duration_weeks:
      raw.onset_duration_weeks === undefined || raw.onset_duration_weeks === null
        ? null
        : Number(raw.onset_duration_weeks),
    first_examination_at: raw.first_examination_at ? String(raw.first_examination_at) : null,
    outpatient_treatment_start_date: raw.outpatient_treatment_start_date
      ? String(raw.outpatient_treatment_start_date)
      : null,
    outpatient_treatment_end_date: raw.outpatient_treatment_end_date
      ? String(raw.outpatient_treatment_end_date)
      : null,
    insurance_treatment_outcome: raw.insurance_treatment_outcome
      ? String(raw.insurance_treatment_outcome)
      : null,
    family_history: raw.family_history ? String(raw.family_history) : null,
    family_history_details: raw.family_history_details ? String(raw.family_history_details) : null,
    treated_before_first_visit:
      typeof raw.treated_before_first_visit === 'boolean' ? raw.treated_before_first_visit : null,
    diagnosis: (raw.diagnosis as Record<string, unknown> | null | undefined) ?? null,
    self_history: (raw.self_history as Record<string, unknown> | null | undefined) ?? null,
    allergy_context: (raw.allergy_context as Record<string, unknown> | null | undefined) ?? null,
    previous_episodes: (raw.previous_episodes as Record<string, unknown> | null | undefined) ?? null,
    infection_status: (raw.infection_status as Record<string, unknown> | null | undefined) ?? null,
  };
}

export const recordsApi = {
  all: async (
    { page, limit, ...filters }: RecordFilters & { page: number; limit: number },
    signal?: AbortSignal,
  ) => {
    const res = await api.getPage<Record<string, unknown>>('/medical-records', {
      query: {
        patient_id: filters.patient_id,
        record_type: filters.record_type,
        status: filters.status,
        page,
        size: limit,
      },
      signal,
    });
    return { ...res, items: res.items.map(normalizeRecord) };
  },

  history: async (
    patientId: number,
    page: number,
    limit: number,
    status?: MedicalRecordStatus,
    signal?: AbortSignal,
  ) => {
    const auth = session.getState();
    const user = auth.status === 'signedIn' ? auth.user : null;

    if (!user || !isPatientUser(user)) {
      return recordsApi.all({ patient_id: patientId, status, page, limit }, signal);
    }

    const [historyRows, eligibility] = await Promise.all([
      api
        .get<{ record_id?: number | string }[]>(`/patients/${patientId}/medical-records/history`, { signal })
        .catch(() => []),
      api
        .get<{ active_record_id?: number | string | null }>('/uas7-scores/eligibility', { signal })
        .catch(() => null),
    ]);

    const idSet = new Set<number>();
    for (const row of Array.isArray(historyRows) ? historyRows : []) {
      const id = Number(row.record_id ?? 0);
      if (id > 0) idSet.add(id);
    }
    const activeId = Number(eligibility?.active_record_id ?? 0);
    if (activeId > 0) idSet.add(activeId);

    const ids = [...idSet].sort((a, b) => b - a);
    const settled = await Promise.allSettled(ids.map((id) => recordsApi.detail(id, signal)));
    let items = settled
      .filter((r): r is PromiseFulfilledResult<MedicalRecord> => r.status === 'fulfilled')
      .map((r) => r.value);

    if (status) {
      items = items.filter((item) => item.status === status);
    }
    return { items, total: items.length };
  },

  detail: async (id: number, signal?: AbortSignal): Promise<MedicalRecord> => {
    const raw = await api.get<Record<string, unknown>>(`/medical-records/${id}`, { signal });
    return normalizeRecord(raw);
  },

  summaryFromRecord: (record: MedicalRecord): RecordSummary => ({
    medical_record_id: record.medical_record_id,
    status: record.status,
    patient_name: record.patient_name ?? `Bệnh nhân #${record.patient_id}`,
    created_at: record.created_at,
  }),

  answers: async (id: number, signal?: AbortSignal) => {
    const rows = await api.get<RecordAnswer[]>(`/medical_records/${id}/answers`, { signal });
    return Array.isArray(rows) ? rows : [];
  },

  saveAnswers: (id: number, answers: AnswerInput[]) =>
    api.put<{ count: number }>(`/medical_records/${id}/answers`, { answers }),

  create: async (body: CreateRecordRequest): Promise<MedicalRecord> => {
    const auth = session.getState();
    const user = auth.status === 'signedIn' ? auth.user : null;
    const isPatient = Boolean(user && isPatientUser(user));
    const fallbackPatientId = user ? (user.person_id ?? user.user_id) : 0;
    const patientId = body.patient_id ?? fallbackPatientId;

    // Bệnh nhân chỉ được phép tạo hồ sơ qua POST /api/v1/medical_records (FormRecordController).
    if (body.template_id || isPatient) {
      const raw = await api.post<Record<string, unknown>>('/medical_records', {
        ...(body.template_id ? { template_id: body.template_id } : {}),
        loai_benh_an: body.loai_benh_an ?? 'MAN',
        ...(patientId > 0 ? { patient_id: patientId } : {}),
        answers: body.answers ?? [],
      });
      return normalizeRecord(raw);
    }

    const raw = await api.post<Record<string, unknown>>(`/patients/${patientId}/medical-records`, {
      patient_id: patientId,
      loai_benh_an: body.loai_benh_an ?? 'MAN',
      trang_thai: 'draft',
      chan_doan_tuyen_truoc: body.referral_diagnosis || undefined,
      chan_doan_ban_dau_phong_kham: body.initial_clinic_diagnosis || undefined,
      thoi_gian_khoi_phat_tuan: body.onset_duration_weeks,
      tien_su_gia_dinh: body.family_history || undefined,
      tien_su_gia_dinh_ghi_ro: body.family_history_details || undefined,
      da_dieu_tri_truoc_kham: body.treated_before_first_visit,
    });
    return normalizeRecord(raw);
  },

  update: async (id: number, body: UpdateRecordRequest): Promise<MedicalRecord> => {
    const raw = await api.put<Record<string, unknown>>(`/medical-records/${id}`, {
      trang_thai: body.status,
      ket_qua_dieu_tri_bao_hiem: body.insurance_treatment_outcome || undefined,
      chan_doan_tuyen_truoc: body.referral_diagnosis || undefined,
      chan_doan_ban_dau_phong_kham: body.initial_clinic_diagnosis || undefined,
      thoi_gian_khoi_phat_tuan: body.onset_duration_weeks,
      tien_su_gia_dinh: body.family_history || undefined,
      tien_su_gia_dinh_ghi_ro: body.family_history_details || undefined,
      da_dieu_tri_truoc_kham: body.treated_before_first_visit,
    });
    return normalizeRecord(raw);
  },

  remove: (id: number) => api.delete<Record<string, never>>(`/medical-records/${id}`),

  upsertSelfHistory: (body: UpsertSelfHistoryRequest) =>
    api.put<Record<string, unknown>>('/medical-records/self-history', body),

  upsertAllergyContext: (body: UpsertAllergyContextRequest) =>
    api.put<Record<string, unknown>>('/allergy-context', body),

  upsertInfectionStatus: (body: UpsertInfectionStatusRequest) =>
    api.put<Record<string, unknown>>('/infection-status', body),

  upsertPreviousEpisodes: (body: UpsertPreviousEpisodesRequest) =>
    api.put<Record<string, unknown>>('/previous-episodes', body),

  upsertAcuteDiagnosis: (body: UpsertAcuteDiagnosisRequest) =>
    api.put<Record<string, unknown>>('/acute-diagnosis', body),

  upsertChronicDiagnosis: (body: UpsertChronicDiagnosisRequest) =>
    api.put<Record<string, unknown>>('/chronic-diagnosis', body),
};
