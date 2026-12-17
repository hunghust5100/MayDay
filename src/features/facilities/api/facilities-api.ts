import { api, ApiError } from '@/core/api';

import type { Branch, Clinic } from '../types';
import { normalizeBranch, normalizeClinic } from './management-api';

export const facilitiesApi = {
  branches: async (signal?: AbortSignal): Promise<Branch[]> => {
    try {
      const page = await api.getPage<Record<string, unknown>>('/branches', {
        query: { page: 1, page_size: 100 },
        signal,
      });
      return page.items.map(normalizeBranch);
    } catch (err) {
      if (err instanceof ApiError && (err.httpStatus === 500 || err.code === '1012')) {
        const page = await api.getPage<Record<string, unknown>>('/branches', {
          query: { keyword: '%', page: 1, page_size: 100 },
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
