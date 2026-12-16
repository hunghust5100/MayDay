import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { triageApi } from '../api/triage-api';
import type { SubmitTriageRequest } from '../types';

export function useTriageConfig() {
  return useQuery({
    queryKey: ['triage', 'config'],
    queryFn: ({ signal }) => triageApi.getConfig(signal),
    staleTime: 60_000,
  });
}

export function useTriageHistory(patientId?: number) {
  return useQuery({
    queryKey: ['triage', 'history', patientId ?? 0],
    queryFn: ({ signal }) => triageApi.list(patientId, signal),
    enabled: Boolean(patientId && patientId > 0),
  });
}

export function useSubmitTriage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: SubmitTriageRequest) => {
      const result = await triageApi.submit(body);
      if (result.application_session_id && !result.patient_id) {
        try {
          return await triageApi.attachPatient(result.application_session_id);
        } catch {
          return result;
        }
      }
      return result;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['triage', 'history'] }),
  });
}

export function useRecordEmergencyCall() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => triageApi.recordEmergencyCall(sessionId),
    onSuccess: () => client.invalidateQueries({ queryKey: ['triage', 'history'] }),
  });
}
