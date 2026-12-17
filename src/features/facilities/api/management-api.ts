import { api } from '@/core/api';

import type { Branch, Clinic } from '../types';

export type FacilityKind = 'branches' | 'clinics';
export type Facility = Branch | Clinic;

export type FacilityInput = {
  name: string;
  address?: string;
  phone?: string;
  is_active?: boolean;
  branch_id?: number;
};

export const facilityLabels: Record<FacilityKind, string> = {
  branches: 'Chi nhánh',
  clinics: 'Phòng khám',
};

export function isFacilityKind(value: unknown): value is FacilityKind {
  return value === 'branches' || value === 'clinics';
}

export function normalizeBranch(raw: Record<string, unknown>): Branch {
  const branchId = Number(raw.branch_id ?? raw.id ?? 0);
  const branchName = String(raw.branch_name ?? raw.name ?? '');
  const phone = raw.phone_number ?? raw.phone;
  return {
    id: branchId,
    branch_id: branchId,
    name: branchName,
    branch_name: branchName,
    address: String(raw.address ?? ''),
    phone: phone ? String(phone) : '',
    phone_number: phone ? String(phone) : null,
    is_active: raw.is_active === undefined ? true : Boolean(raw.is_active),
  };
}

export function normalizeClinic(raw: Record<string, unknown>): Clinic {
  const clinicId = Number(raw.clinic_id ?? raw.id ?? 0);
  const clinicName = String(raw.clinic_name ?? raw.name ?? '');
  return {
    id: clinicId,
    clinic_id: clinicId,
    branch_id: Number(raw.branch_id ?? 0),
    name: clinicName,
    clinic_name: clinicName,
  };
}

export const managementApi = {
  detail: async (kind: FacilityKind, id: number, signal?: AbortSignal): Promise<Facility> => {
    const raw = await api.get<Record<string, unknown>>(`/${kind}/${id}`, { signal });
    return kind === 'branches' ? normalizeBranch(raw) : normalizeClinic(raw);
  },

  create: async (kind: FacilityKind, body: FacilityInput): Promise<Facility> => {
    if (kind === 'branches') {
      const payload = {
        branch_name: body.name,
        address: body.address ?? '',
        phone_number: body.phone?.trim() || undefined,
        is_active: body.is_active ?? true,
      };
      const raw = await api.post<Record<string, unknown>>('/branches', payload);
      return normalizeBranch(raw);
    }
    const raw = await api.post<Record<string, unknown>>(`/branches/${body.branch_id}/clinics`, {
      clinic_name: body.name,
    });
    return normalizeClinic(raw);
  },

  edit: async (kind: FacilityKind, id: number, body: FacilityInput): Promise<Facility> => {
    if (kind === 'branches') {
      const phoneProvided = body.phone !== undefined;
      const phoneTrimmed = body.phone?.trim() ?? '';
      const payload = {
        branch_name: body.name,
        address: body.address ?? '',
        phone_number: phoneTrimmed || undefined,
        phoneNumberProvided: phoneProvided,
        is_active: body.is_active ?? true,
      };
      const raw = await api.put<Record<string, unknown>>(`/branches/${id}`, payload);
      return normalizeBranch(raw);
    }
    const raw = await api.put<Record<string, unknown>>(`/clinics/${id}`, {
      clinic_name: body.name,
    });
    return normalizeClinic(raw);
  },

  remove: (kind: FacilityKind, id: number) => api.delete(`/${kind}/${id}`),
};
