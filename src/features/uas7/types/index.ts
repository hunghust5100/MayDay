export type Uas7Eligibility = {
  eligible: boolean;
  medical_record_id: number | null;
  active_cycle_id?: number | null;
  current_day_in_cycle?: number | null;
  scored_today?: boolean;
  today_score_id?: number | null;
};

export type Uas7Score = {
  id: number;
  patient_id: number;
  medical_record_id: number;
  cycle_id?: number | null;
  cycle_day_number?: number | null;
  score_date: string;
  iss7: number;
  hss7: number;
  daily_score: number;
  note: string | null;
  daily_status?: string | null;
  created_at: string;
  updated_at: string;
};

export type Uas7Cycle = {
  cycle_id: string;
  patient_id: string;
  start_date: string;
  end_date?: string | null;
  cycle_status: string;
  eligible_day_count?: number;
  created_at?: string;
};

export type CreateUas7Payload = {
  medical_record_id: number;
  score_date: string; // YYYY-MM-DD
  iss7: number; // 0-3 (điểm ngứa)
  hss7: number; // 0-3 (điểm nốt sẩn phù)
  note?: string;
};

export type UpdateUas7Payload = {
  scoreId: number;
  iss7: number;
  hss7: number;
  note?: string;
  daily_status?: string;
};

export type Aas7Score = {
  id: number;
  patient_id: number;
  medical_record_id: number | null;
  tracking_date: string;
  has_swelling_episode: boolean;
  onset_at: string | null;
  discomfort_level: number | null;
  activity_limitation: number | null;
  appearance_impact: number | null;
  overall_severity: number | null;
  daily_aas_score: number;
  updated_at: string;
};

export type CreateAas7Payload = {
  record_id?: number;
  date?: string;
  has_swelling_episode: boolean;
  onset_at?: string;
  discomfort_level?: number;
  activity_limitation?: number;
  appearance_impact?: number;
  overall_severity?: number;
};

export type UpdateAas7Payload = {
  scoreId: number;
  has_swelling_episode?: boolean;
  onset_at?: string;
  discomfort_level?: number;
  activity_limitation?: number;
  appearance_impact?: number;
  overall_severity?: number;
};
