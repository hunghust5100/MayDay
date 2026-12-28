import { api, ApiError } from '@/core/api';

import type {
  AddVitalSignsInput,
  CreateExamInput,
  ExamItem,
  LesionDetailItem,
  PreVisitReport,
  StimulationSession,
  UpsertPreVisitReportInput,
  VitalSignsItem,
} from '../types';

export const examsApi = {
  list: async (recordId: number, signal?: AbortSignal): Promise<ExamItem[]> => {
    const res = await api.get<ExamItem[] | { items?: ExamItem[]; content?: ExamItem[] }>('/exams', {
      query: { record_id: recordId },
      signal,
    });
    return Array.isArray(res) ? res : (res?.items ?? res?.content ?? []);
  },

  detail: (examId: number, signal?: AbortSignal) => api.get<ExamItem>(`/exams/${examId}`, { signal }),

  create: (body: CreateExamInput) => api.post<ExamItem>('/exams', body),

  update: (examId: number, body: Omit<CreateExamInput, 'record_id' | 'visit_number'>) =>
    api.put<ExamItem>(`/exams/${examId}`, body),

  vitals: async (examId: number, signal?: AbortSignal): Promise<VitalSignsItem[]> => {
    const rows = await api.get<VitalSignsItem[]>('/vital-signs', { query: { exam_id: examId }, signal });
    return Array.isArray(rows) ? rows : [];
  },

  addVitals: (body: AddVitalSignsInput) => api.post<VitalSignsItem>('/vital-signs', body),

  upsertAcuteFindings: (body: Record<string, unknown>) =>
    api.put<Record<string, unknown>>('/acute-exam-findings', body),

  upsertChronicFindings: (body: Record<string, unknown>) =>
    api.put<Record<string, unknown>>('/chronic-exam-findings', body),

  lesionDetails: async (examId: number, signal?: AbortSignal): Promise<LesionDetailItem[]> => {
    const rows = await api.get<LesionDetailItem[]>('/lesion-details', {
      query: { exam_id: examId },
      signal,
    });
    return Array.isArray(rows) ? rows : [];
  },

  addLesionDetails: (examId: number, items: Record<string, unknown>[]) =>
    api.post<LesionDetailItem[]>('/lesion-details', {
      exam_id: String(examId),
      items,
    }),

  updateLesionDetail: (recordType: string, lesionDetailId: number, body: Record<string, unknown>) =>
    api.put<LesionDetailItem>(
      `/lesion-details/${encodeURIComponent(recordType)}/${lesionDetailId}`,
      body,
    ),

  deleteLesionDetail: (recordType: string, lesionDetailId: number) =>
    api.delete<void>(`/lesion-details/${encodeURIComponent(recordType)}/${lesionDetailId}`),

  stimulationSession: (recordId: number, examId: number, signal?: AbortSignal) =>
    api.get<StimulationSession>(
      `/medical-records/${recordId}/exams/${examId}/stimulation-test-session`,
      { signal },
    ),

  upsertStimulationSession: (
    recordId: number,
    examId: number,
    body: {
      antihistamine_discontinued?: boolean;
      antihistamine_discontinuation_days?: number;
      corticosteroid_discontinued?: boolean;
      corticosteroid_discontinuation_days?: number;
    },
  ) =>
    api.put<StimulationSession>(
      `/medical-records/${recordId}/exams/${examId}/stimulation-test-session`,
      body,
    ),

  addStimulationResults: (recordId: number, examId: number, items: Record<string, unknown>[]) =>
    api.post<unknown[]>(
      `/medical-records/${recordId}/exams/${examId}/stimulation-test-session/results`,
      { items },
    ),

  updateStimulationResult: (resultId: number, body: Record<string, unknown>) =>
    api.put<unknown>(`/stimulation-test-results/${resultId}`, body),

  deleteStimulationResult: (resultId: number) =>
    api.delete<void>(`/stimulation-test-results/${resultId}`),

  getPreVisitReport: async (examId: number, signal?: AbortSignal): Promise<PreVisitReport | null> => {
    try {
      return await api.get<PreVisitReport>(`/exams/${examId}/pre-visit-report`, { signal });
    } catch (error) {
      if (error instanceof ApiError && (error.httpStatus === 404 || error.code === '1004')) {
        return null;
      }
      throw error;
    }
  },

  upsertPreVisitReport: (examId: number, body: UpsertPreVisitReportInput) =>
    api.put<PreVisitReport>(`/exams/${examId}/pre-visit-report`, body),
};
