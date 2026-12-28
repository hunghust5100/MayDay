import { api } from '@/core/api';
import { toApiDate } from '@/shared/utils';

import type {
  CreateLabRequestPayload,
  LabPanelInput,
  LabRequestResponse,
  LabResult,
} from '../types';

const METRIC_META: [keyof LabPanelInput, string, string][] = [
  ['wbc', 'WBC (Bạch cầu)', 'G/L'],
  ['crp', 'CRP (Viêm)', 'mg/L'],
  ['total_ige', 'Total IgE', 'IU/mL'],
  ['eosinophils', 'Eosinophils', '%'],
  ['basophils', 'Basophils', '%'],
  ['neutrophils', 'Neutrophils', '%'],
  ['lymphocytes', 'Lymphocytes', '%'],
  ['platelets', 'Tiểu cầu (PLT)', 'G/L'],
  ['esr_1h', 'Tốc độ máu lắng 1h (ESR 1h)', 'mm/h'],
  ['esr_2h', 'Tốc độ máu lắng 2h (ESR 2h)', 'mm/h'],
  ['tsh', 'TSH', 'mIU/L'],
  ['ft4', 'FT4', 'pmol/L'],
  ['ft3', 'FT3', 'pmol/L'],
  ['anti_tpo', 'Anti-TPO', 'IU/mL'],
  ['acute_tryptase', 'Tryptase cấp', 'µg/L'],
  ['baseline_tryptase', 'Tryptase nền', 'µg/L'],
  ['asst_wheal_diameter_mm', 'Đường kính sẩn ASST', 'mm'],
];

const TEXT_META: [keyof LabPanelInput, string][] = [
  ['autologous_serum_skin_test_result', 'Test huyết thanh tự thân (ASST)'],
  ['basophil_activation_test_result', 'Basophil Activation Test (BAT)'],
  ['anti_tpo_ige_result', 'IgE kháng TPO'],
  ['anti_il24_ige_result', 'IgE kháng IL-24'],
  ['ana_hep2_result', 'ANA HEp-2'],
  ['thyroid_ultrasound', 'Siêu âm tuyến giáp'],
  ['other_tests', 'Xét nghiệm khác'],
];

async function listExamsForRecord(recordId: number, signal?: AbortSignal) {
  const res = await api.get<
    { exam_id?: number; exam_date?: string; visit_number?: number }[] |
      { items?: { exam_id?: number; exam_date?: string; visit_number?: number }[]; content?: { exam_id?: number; exam_date?: string; visit_number?: number }[] }
  >('/exams', { query: { record_id: recordId, page: 1, page_size: 50 }, signal });
  return Array.isArray(res) ? res : (res?.items ?? res?.content ?? []);
}

async function ensureExamId(recordId: number, providedExamId?: number): Promise<number> {
  if (providedExamId && providedExamId > 0) return providedExamId;
  const exams = await listExamsForRecord(recordId);
  const existingId = Number(exams[0]?.exam_id ?? 0);
  if (existingId > 0) return existingId;
  const created = await api.post<{ exam_id: number }>('/exams', {
    record_id: recordId,
    exam_date: toApiDate(new Date()),
    visit_number: 1,
  });
  return Number(created.exam_id);
}

function flattenPanel(
  panel: Record<string, unknown>,
  recordId: number,
  examId: number,
  visitLabel: string,
): LabResult[] {
  const results: LabResult[] = [];
  const performedAt = String(panel.performed_at ?? panel.updated_at ?? '');
  const notes = panel.other_lab_notes ? String(panel.other_lab_notes) : null;
  let seq = 1;

  for (const [field, label, unit] of METRIC_META) {
    const val = panel[field];
    if (val !== undefined && val !== null && val !== '') {
      results.push({
        id: examId * 100 + seq++,
        exam_id: examId,
        medical_record_id: recordId,
        test_name: `${label} (${visitLabel})`,
        result_value: `${val} ${unit}`.trim(),
        note: notes,
        status: 'completed',
        created_at: performedAt,
      });
    }
  }

  for (const [field, label] of TEXT_META) {
    const val = panel[field];
    if (typeof val === 'string' && val.trim()) {
      results.push({
        id: examId * 100 + seq++,
        exam_id: examId,
        medical_record_id: recordId,
        test_name: `${label} (${visitLabel})`,
        result_value: val.trim(),
        note: notes,
        status: 'completed',
        created_at: performedAt,
      });
    }
  }

  if (results.length === 0 && notes) {
    results.push({
      id: examId * 100 + 99,
      exam_id: examId,
      medical_record_id: recordId,
      test_name: `Ghi chú xét nghiệm (${visitLabel})`,
      note: notes,
      status: 'pending',
      created_at: performedAt,
    });
  }

  return results;
}

export const labsApi = {
  examsForRecord: listExamsForRecord,

  getPanel: async (examId: number, signal?: AbortSignal): Promise<Record<string, unknown>> => {
    try {
      return await api.get<Record<string, unknown>>('/lab-results', {
        query: { exam_id: examId },
        signal,
      });
    } catch {
      return {};
    }
  },

  getResults: async (recordId: number, signal?: AbortSignal): Promise<LabResult[]> => {
    const exams = await listExamsForRecord(recordId, signal);
    if (!exams.length) return [];

    const settled = await Promise.allSettled(
      exams
        .filter((e) => Number(e.exam_id) > 0)
        .map(async (e) => {
          const examId = Number(e.exam_id);
          const panel = await api.get<Record<string, unknown>>('/lab-results', {
            query: { exam_id: examId },
            signal,
          });
          const label = e.visit_number ? `Lần khám #${e.visit_number}` : `Khám #${examId}`;
          return flattenPanel(panel, recordId, examId, label);
        }),
    );

    return settled
      .filter((r): r is PromiseFulfilledResult<LabResult[]> => r.status === 'fulfilled')
      .flatMap((r) => r.value);
  },

  upsertPanel: async (panel: LabPanelInput) => {
    const examId = await ensureExamId(panel.record_id, panel.exam_id);
    return api.put<Record<string, unknown>>('/lab-results', {
      ...panel,
      exam_id: examId,
    });
  },

  createRequest: async (payload: CreateLabRequestPayload): Promise<LabRequestResponse> => {
    const examId = await ensureExamId(payload.medical_record_id, payload.exam_id);
    const existing = await api
      .get<Record<string, unknown>>('/lab-results', { query: { exam_id: examId } })
      .catch(() => null);

    const preserved: Record<string, unknown> = {};
    if (existing && typeof existing === 'object') {
      const readOnlyKeys = new Set(['lab_result_id', 'loai', 'nlr', 'plr', 'updated_at']);
      for (const [k, v] of Object.entries(existing)) {
        if (!readOnlyKeys.has(k) && v !== null && v !== undefined && v !== '') {
          preserved[k] = v;
        }
      }
    }

    const addedTests = payload.items
      .map((i) => (i.description ? `${i.test_name}: ${i.description}` : i.test_name))
      .join('; ');
    const prevOtherTests = typeof preserved.other_tests === 'string' ? preserved.other_tests.trim() : '';
    const mergedOtherTests = [prevOtherTests, addedTests].filter(Boolean).join('; ');

    await api.put<Record<string, unknown>>('/lab-results', {
      ...preserved,
      record_id: payload.medical_record_id,
      exam_id: examId,
      other_tests: mergedOtherTests || undefined,
      other_lab_notes: payload.note || (typeof preserved.other_lab_notes === 'string' ? preserved.other_lab_notes : undefined),
    });
    return {
      id: examId,
      medical_record_id: payload.medical_record_id,
      note: payload.note ?? null,
      items: [],
      created_at: new Date().toISOString(),
    };
  },
};
