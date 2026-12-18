import { useQuery } from '@tanstack/react-query';

import { facilitiesApi, type BranchFilters } from '../api/facilities-api';

export function useBranches(enabled = true, filters?: BranchFilters) {
  const hasFilters = Boolean(filters && (filters.keyword || filters.is_active !== undefined));
  return useQuery({
    queryKey: hasFilters ? ['facilities', 'branches', filters] : ['facilities', 'branches'],
    queryFn: ({ signal }) => facilitiesApi.branches(filters, signal),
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
