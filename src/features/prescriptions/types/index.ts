export type MedicineCatalogItem = {
  medicine_id: string;
  medicine_name: string;
  active_ingredient?: string | null;
  treatment_group?: string | null;
};

export type PrescriptionItem = {
  id?: number;
  medicine_id?: string | null;
  medicine_name: string;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instruction?: string | null;
};

export type StopInstruction = {
  stop_instruction_id?: string;
  medication_to_stop: string;
  stop_from_date?: string | null;
  duration_off_days?: number | null;
  purpose?: string | null;
  other_purpose_details?: string | null;
};

export type StopMedicationInfo = {
  prescription_id: string;
  stop_medication_next_time?: boolean;
  instructions: StopInstruction[];
};

export type Prescription = {
  exam_id?: number;
  id: number;
  medical_record_id: number;
  doctor_id?: number;
  doctor_name?: string | null;
  prescribed_date?: string | null;
  prescription_status?: string | null;
  note?: string | null;
  stop_medication_next_time?: boolean;
  medications_to_stop_before_follow_up?: string | null;
  items: PrescriptionItem[];
  created_at: string;
  updated_at?: string;
};

export type CreatePrescriptionPayload = {
  exam_id?: number;
  medical_record_id: number;
  prescribed_date?: string;
  prescription_status?: string;
  note?: string;
  stop_medication_next_time?: boolean;
  medications_to_stop_before_follow_up?: string;
  items: {
    medicine_id?: string;
    medicine_name: string;
    dosage?: string;
    frequency?: string;
    duration?: string;
    instruction?: string;
  }[];
};
