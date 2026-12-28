export type LabRequestItem = {
  test_name: string;
  description?: string;
};

export type CreateLabRequestPayload = {
  medical_record_id: number;
  exam_id?: number;
  note?: string;
  items: LabRequestItem[];
};

export type LabPanelInput = {
  record_id: number;
  exam_id?: number;
  wbc?: number;
  crp?: number;
  total_ige?: number;
  eosinophils?: number;
  basophils?: number;
  lymphocytes?: number;
  neutrophils?: number;
  platelets?: number;
  esr_1h?: number;
  esr_2h?: number;
  tsh?: number;
  ft4?: number;
  ft3?: number;
  anti_tpo?: number;
  acute_tryptase?: number;
  baseline_tryptase?: number;
  autologous_serum_skin_test_result?: string;
  asst_wheal_diameter_mm?: number;
  basophil_activation_test_result?: string;
  anti_tpo_ige_result?: string;
  anti_il24_ige_result?: string;
  ana_hep2_result?: string;
  thyroid_ultrasound?: string;
  other_tests?: string;
  other_lab_notes?: string;
};

export type LabResultStatus = 'pending' | 'completed';

export type LabResult = {
  id: number;
  lab_request_id?: number;
  exam_id?: number;
  medical_record_id: number;
  test_name: string;
  description?: string | null;
  note?: string | null;
  result_value?: string | null;
  reference_range?: string | null;
  status?: LabResultStatus;
  created_at: string;
  updated_at?: string;
};

export type LabRequestResponse = {
  id: number;
  medical_record_id: number;
  note?: string | null;
  items: LabResult[];
  created_at: string;
};
