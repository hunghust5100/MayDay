import { api, ApiError } from '@/core/api';

import type { Branch, Clinic } from '../types';
import { normalizeBranch, normalizeClinic } from './management-api';

export type BranchFilters = {
  keyword?: string;
  is_active?: boolean;
};

export const facilitiesApi = {
  branches: async (filters?: BranchFilters, signal?: AbortSignal): Promise<Branch[]> => {
    const query = {
      keyword: filters?.keyword,
      is_active: filters?.is_active,
      page: 1,
      page_size: 100,
    };
    try {
      const page = await api.getPage<Record<string, unknown>>('/branches', {
        query,
        signal,
      });
      return page.items.map(normalizeBranch);
    } catch (err) {
      if (!filters?.keyword?.trim() && err instanceof ApiError && (err.httpStatus === 500 || err.code === '1012')) {
        const page = await api.getPage<Record<string, unknown>>('/branches', {
          query: { ...query, keyword: '%' },
          signal,
        });
        return page.items.map(normalizeBranch);
      }
      throw err;
    }
  },

  clinics: async (branchId: number, signal?: AbortSignal): Promise<Clinic[]> => {
    const rows = await api.get<Record<string, unknown>[]>(`/branches/${branchId}/clinics`, { signal });
    return (Array.isArray(rows) ? rows : []).map(normalizeClinic);
  },
};
