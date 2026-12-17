import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePaginatedQuery } from '@/core/api';

import { patientsApi } from '../api/patients-api';
import type { Patient, PatientFilters } from '../types';

export function usePatients(filters: PatientFilters, enabled = true) {
  return usePaginatedQuery({
    queryKey: ['patients', 'search', filters],
    queryFn: ({ page, limit, signal }) => patientsApi.search({ ...filters, page, limit }, signal),
    enabled,
    pageErrorFeedback: true,
  });
}

export function usePatientDetail(patientId: number | undefined) {
  const client = useQueryClient();
  const cached = patientId ? client.getQueryData<Patient>(['patients', 'selected', patientId]) : undefined;
  return useQuery({
    queryKey: ['patients', 'detail', patientId],
    queryFn: ({ signal }) => patientsApi.detail(patientId!, signal),
    enabled: Boolean(patientId && patientId > 0),
    placeholderData: cached,
  });
}

export function useCreatePatient() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: patientsApi.create,
    onSuccess: (patient) => {
      client.setQueryData(['patients', 'selected', patient.user_id], patient);
      return client.invalidateQueries({ queryKey: ['patients'] });
    },
    meta: { silent: true },
  });
}
