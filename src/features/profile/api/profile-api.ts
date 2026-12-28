import { api, createFormData, type UploadFile } from '@/core/api';
import { isPatientUser, session } from '@/core/auth';
import { normalizeGender } from '@/shared/constants';

import {
  normalizeOccupation,
  type EmployeeProfile,
  type PatientHealthProfile,
  type PatientProfile,
  type PersonProfile,
  type UpdateEmployeeProfileRequest,
  type UpdatePatientHealthProfileRequest,
  type UpdatePersonProfileRequest,
  type UpdateProfileRequest,
} from '../types';

function trimOrUndef(value: string | null | undefined): string | undefined {
  const t = value?.trim();
  return t ? t : undefined;
}

function mergeProfile(
  person: PersonProfile,
  patient: PatientHealthProfile | null,
): PatientProfile {
  const auth = session.getState();
  const user = auth.status === 'signedIn' ? auth.user : null;
  return {
    user_id: user?.user_id ?? person.person_id,
    person_id: person.person_id,
    full_name: person.full_name,
    phone: person.phone_number,
    role_id: user?.role_id ?? 0,
    avatar_url: person.avatar_url ?? null,
    is_active: 1,
    gender: normalizeGender(person.gender) ?? null,
    year_of_birth: person.date_of_birth ?? null,
    career: patient?.occupation ?? null,
    ethnic: patient?.ethnicity ?? null,
    hamlet_address: person.street_address ?? null,
    commune_address: person.ward_commune ?? null,
    city_address: person.province_city ?? null,
    work_place: null,
    health_insurance_number: patient?.health_insurance_number ?? null,
    health_insurance_validate: patient?.health_insurance_valid_until ?? null,
    next_of_kin_name: patient?.emergency_contact_name_and_address ?? null,
    next_of_kin_phone: patient?.emergency_contact_phone_number ?? null,
    first_visit: null,
    created_at: person.created_at ?? '',
  };
}

export const profileApi = {
  getPerson: (signal?: AbortSignal) => api.get<PersonProfile>('/profile/person', { signal }),
  getPatient: (signal?: AbortSignal) => api.get<PatientHealthProfile>('/profile/patient', { signal }),
  getEmployee: (signal?: AbortSignal) => api.get<EmployeeProfile>('/profile/employee', { signal }),
  updateEmployee: (body: UpdateEmployeeProfileRequest) =>
    api.put<EmployeeProfile>('/profile/employee', body),

  get: async (signal?: AbortSignal): Promise<PatientProfile> => {
    const auth = session.getState();
    const user = auth.status === 'signedIn' ? auth.user : null;
    const person = await api.get<PersonProfile>('/profile/person', { signal });

    let patient: PatientHealthProfile | null = null;
    if (!user || isPatientUser(user)) {
      try {
        patient = await api.get<PatientHealthProfile>('/profile/patient', { signal });
      } catch {
        patient = null;
      }
    }
    return mergeProfile(person, patient);
  },

  update: async (body: UpdateProfileRequest): Promise<PatientProfile> => {
    const personPayload: UpdatePersonProfileRequest = {
      full_name: trimOrUndef(body.full_name),
      phone_number: trimOrUndef(body.phone),
      date_of_birth: body.year_of_birth ? `${body.year_of_birth}-01-01` : undefined,
      gender: normalizeGender(body.gender) ?? undefined,
      province_city: trimOrUndef(body.city_address),
      ward_commune: trimOrUndef(body.commune_address),
      street_address: trimOrUndef(body.hamlet_address),
    };
    const updatedPerson = Object.values(personPayload).some((value) => value !== undefined)
      ? await api.put<PersonProfile>('/profile/person', personPayload)
      : await profileApi.getPerson();

    const auth = session.getState();
    const user = auth.status === 'signedIn' ? auth.user : null;
    const hasPatientFields =
      body.career !== undefined ||
      body.ethnic !== undefined ||
      body.health_insurance_number !== undefined ||
      body.health_insurance_validate !== undefined ||
      body.next_of_kin_name !== undefined ||
      body.next_of_kin_phone !== undefined;

    let updatedPatient: PatientHealthProfile | null = null;
    if ((!user || isPatientUser(user)) && hasPatientFields) {
      const patientPayload: UpdatePatientHealthProfileRequest = {
        person_id: updatedPerson.person_id,
        occupation: normalizeOccupation(body.career),
        ethnicity: trimOrUndef(body.ethnic),
        health_insurance_number: trimOrUndef(body.health_insurance_number),
        health_insurance_valid_until: trimOrUndef(body.health_insurance_validate),
        emergency_contact_name_and_address: trimOrUndef(body.next_of_kin_name),
        emergency_contact_phone_number: trimOrUndef(body.next_of_kin_phone),
      };
      updatedPatient = await api.put<PatientHealthProfile>('/profile/patient', patientPayload);
    }

    // Khi chỉ sửa thông tin cá nhân, vẫn giữ các trường từ hồ sơ bệnh nhân trong cache.
    if (user && isPatientUser(user) && !hasPatientFields) {
      updatedPatient = await profileApi.getPatient().catch(() => null);
    }
    return mergeProfile(updatedPerson, updatedPatient);
  },

  /** Cập nhật hoặc xóa ảnh đại diện qua multipart PUT / DELETE `/profile/avatar`. */
  updateAvatar: async (file: UploadFile | null): Promise<{ avatar_url: string | null }> => {
    if (!file) {
      await api.delete<void>('/profile/avatar');
      return { avatar_url: null };
    }
    const formData = await createFormData({}, { file });
    const raw = await api.uploadPut<unknown>('/profile/avatar', formData);
    if (typeof raw === 'string') {
      return { avatar_url: raw.trim() || null };
    }
    if (raw && typeof raw === 'object') {
      const rec = raw as Record<string, unknown>;
      const candidate = rec.avatar_url ?? rec.url ?? rec.file_url ?? null;
      return { avatar_url: typeof candidate === 'string' && candidate.trim() ? candidate.trim() : null };
    }
    return { avatar_url: null };
  },
};
