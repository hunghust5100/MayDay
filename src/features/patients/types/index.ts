import type { Gender } from '@/shared/types';
export type Patient = {
  user_id: number;
  full_name: string;
  phone: string;
  gender: Gender | null;
  year_of_birth: number | null;
  current_record?: {
    record_id: number;
    initial_clinic_diagnosis?: string | null;
    primary_diagnosis?: string | null;
    latest_exam?: {
      exam_id: number;
      visit_number: number;
      exam_date?: string | null;
      follow_up_diagnosis?: string | null;
    } | null;
    latest_uct?: { uct_score?: number | null } | null;
    latest_uas7?: { latest_score?: number | null } | null;
  } | null;
  his_code?: string | null;
  birth_date?: string | null;
  career?: string | null;
  ethnic?: string | null;
  hamlet_address?: string | null;
  commune_address?: string | null;
  city_address?: string | null;
  work_place?: string | null;
  health_insurance_number?: string | null;
  health_insurance_validate?: string | null;
  next_of_kin_name?: string | null;
  next_of_kin_phone?: string | null;
};
export type PatientFilters = { keyword?: string; gender?: Gender; min_year?: number; max_year?: number };
export type CreatePatientRequest = Omit<Patient, 'user_id'> & { password: string };
