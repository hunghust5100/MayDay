import { api } from '@/core/api';

import type { SubmitTriageRequest, TriageConfig, TriageScreening } from '../types';

export const triageApi = {
  getConfig: (signal?: AbortSignal) =>
    api.get<TriageConfig>('/triage/red-alert/config', { signal, auth: false }),

  list: async (patientId?: number, signal?: AbortSignal): Promise<TriageScreening[]> => {
    const rows = await api.get<TriageScreening[]>('/triage/red-alert', {
      query: { patient_id: patientId },
      signal,
    });
    return Array.isArray(rows) ? rows : [];
  },

  submit: (body: SubmitTriageRequest) => api.post<TriageScreening>('/triage/red-alert', body),

  attachPatient: (sessionId: string) =>
    api.post<TriageScreening>(`/triage/red-alert/${encodeURIComponent(sessionId)}/attach-patient`),

  recordEmergencyCall: (
    sessionId: string,
    phoneNumber = '115',
    emergencyCallPressedAt = new Date().toISOString(),
  ) =>
    api.put<TriageScreening>(`/triage/red-alert/${encodeURIComponent(sessionId)}/emergency-call`, {
      confirmed_emergency_call: true,
      emergency_call_button_pressed: true,
      emergency_phone_number: phoneNumber,
      emergency_call_pressed_at: emergencyCallPressedAt,
    }),
};
