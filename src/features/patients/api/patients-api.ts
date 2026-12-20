import { api } from '@/core/api';
import { getRoleGroup, session } from '@/core/auth';
import { normalizeGender } from '@/shared/constants';
import { normalizeOccupation } from '@/features/profile/types';

import type { CreatePatientRequest, Patient, PatientFilters } from '../types';

function trimOrUndef(value: string | null | undefined): string | undefined {
  const t = value?.trim();
  return t ? t : undefined;
}

function normalizePatientItem(raw: Record<string, unknown>): Patient {
  const id = Number(raw.patient_id ?? raw.user_id ?? raw.person_id ?? 0);
  return {
    user_id: id,
    full_name: String(raw.full_name ?? ''),
    phone: String(raw.phone ?? raw.phone_number ?? ''),
    gender: normalizeGender(raw.gender ? String(raw.gender) : null) ?? null,
    year_of_birth:
      raw.year_of_birth === undefined || raw.year_of_birth === null
        ? raw.date_of_birth === undefined || raw.date_of_birth === null
          ? null
          : Number(String(raw.date_of_birth).slice(0, 4))
        : Number(raw.year_of_birth),
    current_record:raw.current_record as Patient['current_record'],
 his_code: raw.his_code ? String(raw.his_code) : null,
    birth_date: raw.date_of_birth ? String(raw.date_of_birth) : null,
    career: raw.occupation ? String(raw.occupation) : (raw.career ? String(raw.career) : null),
    ethnic: raw.ethnicity ? String(raw.ethnicity) : (raw.ethnic ? String(raw.ethnic) : null),
    hamlet_address: raw.street_address ? String(raw.street_address) : (raw.hamlet_address ? String(raw.hamlet_address) : null),
    commune_address: raw.ward_commune ? String(raw.ward_commune) : (raw.commune_address ? String(raw.commune_address) : null),
    city_address: raw.province_city ? String(raw.province_city) : (raw.city_address ? String(raw.city_address) : null),
    work_place: raw.work_place ? String(raw.work_place) : null,
    health_insurance_number: raw.health_insurance_number ? String(raw.health_insurance_number) : null,
    health_insurance_validate: raw.health_insurance_valid_until
      ? String(raw.health_insurance_valid_until)
      : raw.health_insurance_validate
        ? String(raw.health_insurance_validate)
        : null,
    next_of_kin_name: raw.emergency_contact_name_and_address
      ? String(raw.emergency_contact_name_and_address)
      : raw.next_of_kin_name
        ? String(raw.next_of_kin_name)
        : null,
    next_of_kin_phone: raw.emergency_contact_phone_number
      ? String(raw.emergency_contact_phone_number)
      : raw.next_of_kin_phone
        ? String(raw.next_of_kin_phone)
        : null,
  };
}

export const patientsApi = {
  search: async (
    { keyword, page, limit, gender, min_year, max_year }: PatientFilters & { page: number; limit: number },
    signal?: AbortSignal,
  ) => {
    const res = await api.getPage<Record<string, unknown>>('/doctor/patients/search', {
      query: { q: keyword, page, page_size: limit },
      signal,
    });
    const wantedGender = normalizeGender(gender);
    const items = res.items
      .map(normalizePatientItem)
      .filter((p) => {
        if (wantedGender && normalizeGender(p.gender) !== wantedGender) return false;
        if (min_year != null && (p.year_of_birth == null || p.year_of_birth < min_year)) return false;
        if (max_year != null && (p.year_of_birth == null || p.year_of_birth > max_year)) return false;
        return true;
      });
    return { ...res, items };
  },

  detail: async (patientId: number, signal?: AbortSignal): Promise<Patient> => {
    const raw = await api.get<Record<string, unknown>>(`/doctor/patients/${patientId}`, { signal });
    return normalizePatientItem(raw);
  },

  create: async (body: CreatePatientRequest): Promise<Patient> => {
    const registerPayload = {
      full_name: body.full_name,
      phone_number: body.phone,
      username: body.phone,
      password: body.password,
      confirm_password: body.password,
      gender: normalizeGender(body.gender),
      date_of_birth: body.year_of_birth ? `${body.year_of_birth}-01-01` : undefined,
      province_city: trimOrUndef(body.city_address),
      ward_commune: trimOrUndef(body.commune_address),
      street_address: trimOrUndef(body.hamlet_address),
    };
    const res = await api.post<{ user?: Record<string, unknown> } & Record<string, unknown>>(
      '/auth/register',
      registerPayload,
      { auth: false },
    );
    const createdUser = res.user ?? res;
    const personId = Number(createdUser.person_id ?? createdUser.user_id ?? 0);

    const auth = session.getState();
    const isAdmin =
      auth.status === 'signedIn' && getRoleGroup(auth.user.role_id, auth.user.role_name) === 'admin';
    const healthPayload = {
      occupation: normalizeOccupation(body.career),
      ethnicity: trimOrUndef(body.ethnic),
      health_insurance_number: trimOrUndef(body.health_insurance_number),
      health_insurance_valid_until: trimOrUndef(body.health_insurance_validate),
      emergency_contact_name_and_address: trimOrUndef(body.next_of_kin_name),
      emergency_contact_phone_number: trimOrUndef(body.next_of_kin_phone),
    };
    const hasHealthFields = Object.values(healthPayload).some((v) => v !== undefined);

    if (isAdmin && personId > 0 && hasHealthFields) {
      try {
        await api.post('/admin/patients', { person_id: personId, ...healthPayload });
      } catch {
        // Nếu bệnh nhân đã có hồ sơ tự động tạo sau register → fallback cập nhật.
        await api.put(`/admin/patients/${personId}`, { ...healthPayload, validUpdate: true }).catch(() => {});
      }
    }

    return {
      ...body,
      user_id: personId,
    };
  },
};
