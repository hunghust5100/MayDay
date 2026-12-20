import { api, isApiError } from '@/core/api';

import type {
  CreateUas7Payload,
  Uas7Cycle,
  Uas7Eligibility,
  Uas7Score,
  UpdateUas7Payload,
} from '../types';

type RawEligibility = {
  is_eligible?: boolean | string;
  eligible?: boolean | string;
  active_record_id?: number | string | null;
  medical_record_id?: number | string | null;
  active_cycle_id?: number | string | null;
  current_day_in_cycle?: number | null;
  scored_today?: boolean;
  today_score_id?: number | string | null;
};

type RawUas7Score = {
  uas7_id?: number | string;
  uas7_score_id?: number | string;
  id?: number | string;
  patient_id?: number | string;
  record_id?: number | string;
  chronic_record_id?: number | string;
  medical_record_id?: number | string;
  cycle_id?: number | string | null;
  cycle_day_number?: number | null;
  score_date: string;
  iss_score?: number | string;
  iss7?: number | string;
  hss_score?: number | string;
  hss7?: number | string;
  total_score?: number | string;
  daily_uas_score?: number | string;
  daily_score?: number | string;
  medication_adherence_status?: string | null;
  note?: string | null;
  daily_status?: string | null;
  created_at?: string;
  updated_at?: string;
};

function toNumOrNull(val: number | string | null | undefined): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function normalizeEligibility(raw: RawEligibility): Uas7Eligibility {
  const eligible =
    raw.is_eligible === true ||
    raw.is_eligible === 'true' ||
    raw.eligible === true ||
    raw.eligible === 'true';
  return {
    eligible,
    medical_record_id: toNumOrNull(raw.active_record_id ?? raw.medical_record_id),
    active_cycle_id: toNumOrNull(raw.active_cycle_id),
    current_day_in_cycle: raw.current_day_in_cycle ?? null,
    scored_today: raw.scored_today ?? false,
    today_score_id: toNumOrNull(raw.today_score_id),
  };
}

function normalizeScore(raw: RawUas7Score, index = 0): Uas7Score {
  const iss7 = Number(raw.iss_score ?? raw.iss7 ?? 0);
  const hss7 = Number(raw.hss_score ?? raw.hss7 ?? 0);
  const dailyRaw = raw.total_score ?? raw.daily_uas_score ?? raw.daily_score;
  const daily = dailyRaw !== undefined ? Number(dailyRaw) : iss7 + hss7;
  return {
    id: toNumOrNull(raw.uas7_id ?? raw.uas7_score_id ?? raw.id) ?? index + 1,
    patient_id: Number(raw.patient_id ?? 0),
    medical_record_id: Number(raw.record_id ?? raw.chronic_record_id ?? raw.medical_record_id ?? 0),
    cycle_id: toNumOrNull(raw.cycle_id),
    cycle_day_number: raw.cycle_day_number ?? null,
    score_date: raw.score_date,
    iss7,
    hss7,
    daily_score: daily,
    note: raw.medication_adherence_status ?? raw.note ?? null,
    daily_status: raw.daily_status ?? null,
    created_at: raw.created_at ?? '',
    updated_at: raw.updated_at ?? raw.created_at ?? '',
  };
}

export const uas7Api = {
  checkEligibility: async (signal?: AbortSignal): Promise<Uas7Eligibility> => {
    try {
      return normalizeEligibility(await api.get<RawEligibility>('/uas7-scores/eligibility', { signal }));
    } catch (error) {
      // Riêng endpoint này trả 409/1005 khi chưa có bệnh án mạn tính đang hoạt động.
      if (isApiError(error) && error.httpStatus === 409 && error.code === '1005') {
        return normalizeEligibility({ eligible: false });
      }
      throw error;
    }
  },

  createScore: async (payload: CreateUas7Payload): Promise<Uas7Score> =>
    normalizeScore(
      await api.post<RawUas7Score>('/uas7-scores', {
        record_id: payload.medical_record_id,
        hss_score: payload.hss7,
        iss_score: payload.iss7,
        date: payload.score_date,
        medication_adherence_status: payload.note?.trim() || undefined,
      }),
    ),

  updateScore: async ({ scoreId, iss7, hss7, note, daily_status }: UpdateUas7Payload): Promise<Uas7Score> =>
    normalizeScore(
      await api.put<RawUas7Score>(`/uas7-scores/${scoreId}`, {
        iss_score: iss7,
        hss_score: hss7,
        medication_adherence_status: note?.trim() || undefined,
        daily_status,
      }),
    ),

  getHistory: async (patientId: number, signal?: AbortSignal): Promise<Uas7Score[]> => {
    const rows = await api.get<RawUas7Score[]>(`/uas7-scores/patient/${patientId}`, { signal });
    return (Array.isArray(rows) ? rows : []).map(normalizeScore);
  },

  cycles: async (patientId: number, signal?: AbortSignal): Promise<Uas7Cycle[]> => {
    const rows = await api.get<Uas7Cycle[]>(`/patients/${patientId}/uas7-cycles`, { signal });
    return Array.isArray(rows) ? rows : [];
  },

  createCycle: (patientId: number, startDate: string) =>
    api.post<Uas7Cycle>(`/patients/${patientId}/uas7-cycles`, { start_date: startDate }),

  updateCycleStatus: (cycleId: string | number, cycle_status: string) =>
    api.put<Uas7Cycle>(`/uas7-cycles/${cycleId}`, { cycle_status }),
};
