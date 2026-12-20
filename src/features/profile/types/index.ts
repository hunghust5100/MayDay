import type { UploadFile } from '@/core/api';
import type { Gender } from '@/shared/types';

export type { Gender };

export const OCCUPATION_OPTIONS = [
  { value: 'Cong nhan', label: 'Công nhân' },
  { value: 'Nong dan', label: 'Nông dân' },
  { value: 'Hoc sinh - Sinh vien', label: 'Học sinh - Sinh viên' },
  { value: 'Can bo cong chuc', label: 'Cán bộ công chức' },
  { value: 'Khac', label: 'Khác' },
] as const;

export type OccupationCode = (typeof OCCUPATION_OPTIONS)[number]['value'];

export function occupationLabel(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  return OCCUPATION_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function normalizeOccupation(value: string | null | undefined): OccupationCode | undefined {
  if (!value?.trim()) return undefined;
  const matched = OCCUPATION_OPTIONS.find((o) => o.value === value.trim());
  return matched ? matched.value : 'Khac';
}

/** GET /profile/person */
export type PersonProfile = {
  person_id: number;
  full_name: string;
  /** Năm sinh (backend trả int32, VD 1990). */
  date_of_birth: number | null;
  gender: Gender | null;
  phone_number: string;
  province_city: string | null;
  ward_commune: string | null;
  street_address: string | null;
  created_at: string;
  updated_at?: string;
  avatar_url?: string | null;
};

/** PUT /profile/person */
export type UpdatePersonProfileRequest = {
  full_name?: string;
  /** `YYYY-MM-DD` */
  date_of_birth?: string;
  gender?: 'Nam' | 'Nu';
  phone_number?: string;
  province_city?: string;
  ward_commune?: string;
  street_address?: string;
};

/** GET /profile/patient */
export type PatientHealthProfile = {
  person_id: number;
  occupation: string | null;
  ethnicity: string | null;
  health_insurance_number: string | null;
  /** `YYYY-MM-DD` */
  health_insurance_valid_until: string | null;
  emergency_contact_name_and_address: string | null;
  emergency_contact_phone_number: string | null;
};

/** PUT /profile/patient */
export type UpdatePatientHealthProfileRequest = {
  person_id: number;
  occupation?: OccupationCode;
  ethnicity?: string;
  health_insurance_number?: string;
  health_insurance_valid_until?: string;
  emergency_contact_name_and_address?: string;
  emergency_contact_phone_number?: string;
};

/** GET/PUT /profile/employee */
export type EmployeeProfile = {
  person_id: number;
  branch_id: number;
};

export type UpdateEmployeeProfileRequest = {
  person_id: number;
  branch_id: number;
};

export type AvatarUploadFile = UploadFile | null;

/** Hồ sơ hợp nhất dùng trên UI (gộp Person + Patient cho người bệnh và Admin user detail). */
export type PatientProfile = {
  user_id: number;
  person_id?: number;
  full_name: string;
  phone: string;
  role_id: number;
  avatar_url?: string | null;
  is_active: number;
  gender: Gender | null;
  year_of_birth: number | null;
  career: string | null;
  ethnic: string | null;
  hamlet_address: string | null;
  commune_address: string | null;
  city_address: string | null;
  work_place: string | null;
  health_insurance_number: string | null;
  /** `YYYY-MM-DD` */
  health_insurance_validate: string | null;
  next_of_kin_name: string | null;
  next_of_kin_phone: string | null;
  first_visit: string | null;
  created_at: string;
};

export type UpdateProfileRequest = Partial<
  Pick<
    PatientProfile,
    | 'full_name'
    | 'phone'
    | 'gender'
    | 'year_of_birth'
    | 'career'
    | 'ethnic'
    | 'hamlet_address'
    | 'commune_address'
    | 'city_address'
    | 'work_place'
    | 'health_insurance_number'
    | 'health_insurance_validate'
    | 'next_of_kin_name'
    | 'next_of_kin_phone'
  >
>;
