import type { MedicalRecordStatus } from '@/shared/types';
import type { AnswerInput, FormQuestion } from '@/shared/types/clinical-form';

export type RecordType = 'CAP' | 'MAN';

export type MedicalRecord = {
  medical_record_id: number;
  record_id?: number;
  patient_id: number;
  record_type?: RecordType | string;
  assigned_doctor_id: number | null;
  created_by?: number;
  template_id: string | null;
  status: MedicalRecordStatus;
  instructions?: string | null;
  created_at: string;
  updated_at?: string;
  completed_at?: string | null;
  patient_name?: string;
  assigned_doctor_name?: string | null;
  referral_diagnosis?: string | null;
  initial_clinic_diagnosis?: string | null;
  onset_duration_weeks?: number | null;
  first_examination_at?: string | null;
  outpatient_treatment_start_date?: string | null;
  outpatient_treatment_end_date?: string | null;
  insurance_treatment_outcome?: string | null;
  family_history?: string | null;
  family_history_details?: string | null;
  treated_before_first_visit?: boolean | null;
  diagnosis?: Record<string, unknown> | null;
  self_history?: Record<string, unknown> | null;
  allergy_context?: Record<string, unknown> | null;
  previous_episodes?: Record<string, unknown> | null;
  infection_status?: Record<string, unknown> | null;
};

export type RecordSummary = {
  medical_record_id: number;
  status: MedicalRecordStatus;
  patient_name: string;
  created_at: string;
};

export type RecordAnswer = AnswerInput & {
  id: number;
  medical_record_id: number;
  answered_by: number;
  created_at?: string;
  updated_at?: string;
};

export type RecordFilters = {
  status?: MedicalRecordStatus;
  patient_id?: number;
  record_type?: RecordType | string;
};

export type ClassificationQuestion = FormQuestion;

export type CreateRecordRequest = {
  patient_id?: number;
  template_id?: string;
  loai_benh_an?: RecordType | string;
  answers?: AnswerInput[];
  referral_diagnosis?: string;
  initial_clinic_diagnosis?: string;
  onset_duration_weeks?: number;
  family_history?: string;
  family_history_details?: string;
  treated_before_first_visit?: boolean;
};

export type UpdateRecordRequest = {
  status?: MedicalRecordStatus;
  instructions?: string;
  referral_diagnosis?: string;
  initial_clinic_diagnosis?: string;
  onset_duration_weeks?: number;
  insurance_treatment_outcome?: string;
  family_history?: string;
  family_history_details?: string;
  treated_before_first_visit?: boolean;
};

export type UpsertSelfHistoryRequest = {
  record_id: number;
  tien_su_co_dia?: string;
  co_dia_viem_da_co_dia?: boolean;
  co_dia_hen?: boolean;
  co_dia_viem_mui_di_ung?: boolean;
  co_dia_khac?: boolean;
  co_dia_khac_ghi_ro?: string;
  tien_su_tuyen_giap?: boolean;
  tien_su_tuyen_giap_ghi_ro?: string;
  tien_su_tu_mien?: boolean;
  tien_su_tu_mien_ghi_ro?: string;
  tien_su_di_ung?: string;
  di_ung_thuoc?: boolean;
  di_ung_thuoc_ghi_ro?: string;
  di_ung_thuc_an?: boolean;
  di_ung_thuc_an_ghi_ro?: string;
  di_ung_di_nguyen_khac?: boolean;
  di_ung_di_nguyen_khac_ghi_ro?: string;
  tien_su_phan_ve?: boolean;
  tien_su_phan_ve_ghi_ro?: string;
  tien_su_viem_nhiem_man?: boolean;
  tien_su_viem_nhiem_man_ghi_ro?: string;
  tien_su_benh_khac?: boolean;
  tien_su_benh_khac_ghi_ro?: string;
};

export type UpsertAllergyContextRequest = {
  record_id: number;
  suspected_food?: string;
  food_exposure_duration?: number;
  previous_food_reaction?: boolean;
  food_history_type?: string;
  food_history_details?: string;
  suspected_medication?: string;
  medication_exposure_duration?: number;
  previous_medication_reaction?: boolean;
  medication_history_type?: string;
  medication_history_details?: string;
  suspected_insect?: string;
  insect_exposure_duration?: number;
  previous_insect_reaction?: boolean;
  insect_history_type?: string;
  insect_history_details?: string;
  other_suspected_trigger?: string;
  other_symptom_duration?: number;
  previous_other_trigger_reaction?: boolean;
  other_trigger_history_type?: string;
  other_trigger_history_details?: string;
};

export type UpsertInfectionStatusRequest = {
  record_id: number;
  cough?: boolean;
  sore_throat?: boolean;
  sneezing?: boolean;
  runny_nose?: boolean;
  respiratory_symptom_duration?: number;
  respiratory_symptom_interval?: number;
  painful_urination?: boolean;
  burning_urination?: boolean;
  urinary_symptom_duration?: number;
  urinary_symptom_interval?: number;
  acne?: boolean;
  skin_abscess?: boolean;
  skin_symptom_duration?: number;
  skin_symptom_interval?: number;
  other_infection_details?: string;
  other_symptom_duration?: number;
  other_symptom_interval?: number;
};

export type UpsertPreviousEpisodesRequest = {
  record_id: number;
  had_similar_previous_episodes?: boolean;
  age_at_onset?: number;
  previous_episode_count?: number;
  episode_course?: string;
  wheal_manifestation?: boolean;
  angioedema_manifestation?: boolean;
  other_manifestation_details?: string;
  previous_hospitalization?: string;
  hospitalization_count?: number;
  time_since_last_episode?: number;
  previous_episode_course?: string;
};

export type UpsertAcuteDiagnosisRequest = {
  record_id: number;
  nhap_vien?: boolean;
  cd_soc_phan_ve?: boolean;
  cd_phan_ve?: boolean;
  cd_may_day_cap_nang?: boolean;
  cd_may_day_cap_thong_thuong?: boolean;
  nhom_yeu_to_nghi_ngo?: string;
  ten_yeu_to_nghi_ngo?: string;
  co_nghi_ngo_dot_nay?: boolean;
  da_dieu_tri_benh_dot_nay?: boolean;
  benh_phu?: string;
  [key: string]: unknown;
};

export type UpsertChronicDiagnosisRequest = {
  record_id: number;
  chan_doan_chinh?: string;
  phan_nhom_csu?: string;
  chung_da_ve_noi?: boolean;
  may_day_cholinergic?: boolean;
  may_day_do_lanh?: boolean;
  may_day_adrenergic?: boolean;
  may_day_do_nuoc?: boolean;
  may_day_do_anh_sang?: boolean;
  may_day_cam_ung_khac?: boolean;
  may_day_cam_ung_khac_ghi_ro?: string;
  bieu_hien_qua_trinh_benh?: string;
};
