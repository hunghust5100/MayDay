import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { session } from '@/core/auth';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';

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
    networkMode: 'always',
    mutationFn: async (body: SubmitTriageRequest) => {
      const result = await triageApi.submit(body);
      const isSignedIn = session.getState().status === 'signedIn';
      if (result.application_session_id && !result.patient_id) {
        if (isSignedIn) {
          try {
            return await triageApi.attachPatient(result.application_session_id);
          } catch {
            return result;
          }
        }
        await secureStorage.set(STORAGE_KEYS.pendingTriageSessionId, result.application_session_id).catch(() => {});
      }
      return result;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['triage', 'history'] }),
  });
}

export function useRecordEmergencyCall() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ sessionId, phoneNumber }: { sessionId: string; phoneNumber?: string }) =>
      triageApi.recordEmergencyCall(sessionId, phoneNumber),
    onSuccess: () => client.invalidateQueries({ queryKey: ['triage', 'history'] }),
  });
}
