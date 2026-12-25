export type TriageQuestion = {
  field_key: string;
  label: string;
  description?: string;
};

export type TriageConfig = {
  questionnaire_version: string;
  default_emergency_phone: string;
  emergency_warning_message: string;
  questions: TriageQuestion[];
};

export type TriageScreening = {
  screening_id: number;
  application_session_id: string;
  patient_id: number;
  questionnaire_version?: string;
  has_breathing_difficulty: boolean;
  has_dizziness_or_chest_tightness: boolean;
  has_lip_tongue_or_throat_swelling: boolean;
  has_abdominal_pain_or_persistent_vomiting: boolean;
  has_anaphylaxis_risk: boolean;
  routing_result?: string;
  confirmed_emergency_call?: boolean;
  emergency_call_button_pressed?: boolean;
  emergency_phone_number?: string;
  recommended_emergency_phone?: string;
  completed_at?: string;
};

export type SubmitTriageRequest = {
  application_session_id?: string;
  confirmed_emergency_call?: boolean;
  questionnaire_version?: string;
  has_breathing_difficulty: boolean;
  has_dizziness_or_chest_tightness: boolean;
  has_lip_tongue_or_throat_swelling: boolean;
  has_abdominal_pain_or_persistent_vomiting: boolean;
  started_at?: string;
  completed_at?: string;
};
