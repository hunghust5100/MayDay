import { useQuery } from '@tanstack/react-query';

import { facilitiesApi } from '../api/facilities-api';

export function useBranches(enabled = true) {
  return useQuery({
    queryKey: ['facilities', 'branches'],
    queryFn: ({ signal }) => facilitiesApi.branches(signal),
    enabled,
  });
}

export function useClinics(branchId?: number | null, enabled = true) {
  return useQuery({
    queryKey: ['facilities', 'clinics', branchId ?? 0],
    queryFn: ({ signal }) => facilitiesApi.clinics(branchId!, signal),
    enabled: enabled && Boolean(branchId && branchId > 0),
  });
}
