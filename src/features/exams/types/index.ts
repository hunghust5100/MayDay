export type ExamStatus = 'draft' | 'completed';

export type ExamItem = {
  exam_id: number;
  record_id: number;
  doctor_id?: number | null;
  clinic_id?: number | null;
  record_type?: string | null;
  status?: ExamStatus | string | null;
  exam_date?: string | null;
  visit_number?: number | null;
  exam_session_type?: string | null;
  serum_sample_collected?: boolean | null;
  has_fever?: boolean | null;
  fever_temperature_c?: number | null;
  follow_up_date?: string | null;
  visit_summary?: string | null;
  next_visit_plan?: string | null;
  instructions?: string | null;
  doctor?: { doctor_id?: number; doctor_name?: string; person_id?: number; full_name?: string } | null;
  clinic?: { clinic_id?: number; clinic_name?: string } | null;
  clinical_findings?: Record<string, unknown> | null;
};

export type CreateExamInput = {
  record_id: number;
  clinic_id?: number;
  exam_date?: string;
  visit_number?: number;
  exam_session_type?: string;
  has_fever?: boolean;
  fever_temperature_c?: number;
  follow_up_date?: string;
  visit_summary?: string;
  next_visit_plan?: string;
  instructions?: string;
  status?: ExamStatus;
};

export type MedicationAdherence =
  | 'dung_deu'
  | 'dung_khong_deu'
  | 'tu_dung_thuoc'
  | 'khong_duoc_ke_don';

export type NonAdherenceReason =
  | 'quen_uong'
  | 'tu_dung_giam_lieu'
  | 'tac_dung_phu'
  | 'dung_khong_do'
  | 'khong_mua_duoc'
  | 'khac';

export type TreatmentResponse =
  | 'het_trieu_chung'
  | 'do_nhieu'
  | 'do_mot_phan'
  | 'khong_do'
  | 'nang_hon';

export type PreVisitReport = {
  report_id: number;
  exam_id: number;
  record_id: number;
  follow_up_date?: string | null;
  medication_adherence: MedicationAdherence;
  non_adherence_reasons?: NonAdherenceReason[] | null;
  non_adherence_other_reason?: string | null;
  has_side_effects: boolean;
  side_effects_description?: string | null;
  treatment_response: TreatmentResponse;
  question_for_doctor?: string | null;
  locked: boolean;
  created_at?: string | null;
  updated_at?: string | null;
};

export type UpsertPreVisitReportInput = {
  medication_adherence: MedicationAdherence;
  non_adherence_reasons?: NonAdherenceReason[];
  non_adherence_other_reason?: string;
  has_side_effects: boolean;
  side_effects_description?: string;
  treatment_response: TreatmentResponse;
  question_for_doctor?: string;
};

export type VitalSignsItem = {
  vital_sign_id: number;
  exam_id: number;
  measured_at?: string | null;
  consciousness_level?: string | null;
  temperature?: number | null;
  heart_rate?: number | null;
  systolic_blood_pressure?: number | null;
  diastolic_blood_pressure?: number | null;
  respiratory_rate?: number | null;
  oxygen_saturation?: number | null;
};

export type AddVitalSignsInput = {
  exam_id: string;
  thoi_diem_do?: string;
  mach_lan_phut?: number;
  huyet_ap_tam_thu?: number;
  huyet_ap_tam_truong?: number;
  nhip_tho_lan_phut?: number;
  spo2_phan_tram?: number;
  temperature?: number;
  consciousness_level?: string;
};

export type LesionDetailItem = {
  lesion_detail_id: number;
  exam_id: number;
  record_type?: string | null;
  location?: string | null;
  lesion_type?: string | null;
  medication_status?: string | null;
  quantity?: number | null;
  size?: number | null;
  maximum_size_mm?: number | null;
  wheal_characteristic_name?: string | null;
  wheal_count?: number | null;
  associated_angioedema?: boolean | null;
  duration?: number | null;
};

export type StimulationResultItem = {
  stimulation_test_result_id: number;
  stimulation_test_session_id: number;
  test_type_id: number;
  test_type_name?: string | null;
  result?: string | null;
  other_trigger_name?: string | null;
  numeric_threshold?: number | null;
  text_threshold?: string | null;
  unit?: string | null;
  itch_nrs_score?: number | null;
  pain_nrs_score?: number | null;
  burning_nrs_score?: number | null;
};

export type StimulationSession = {
  stimulation_test_session_id: number;
  exam_id: number;
  antihistamine_discontinued?: boolean | null;
  antihistamine_discontinuation_days?: number | null;
  corticosteroid_discontinued?: boolean | null;
  corticosteroid_discontinuation_days?: number | null;
  results: StimulationResultItem[];
};
