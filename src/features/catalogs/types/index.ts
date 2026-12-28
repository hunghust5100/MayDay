export const MEDICINE_TREATMENT_GROUPS = [
  { value: '', label: 'Không chọn' },
  { value: 'Khang histamine H1 TH2', label: 'Kháng histamine H1 thế hệ 2' },
  { value: 'Sinh hoc/dich', label: 'Sinh học / đích' },
  { value: 'Corticosteroid toan than', label: 'Corticosteroid toàn thân' },
  { value: 'Uc che mien dich', label: 'Ức chế miễn dịch' },
  { value: 'Khac', label: 'Khác' },
] as const;

export function treatmentGroupLabel(value?: string | null) {
  if (!value) return undefined;
  return MEDICINE_TREATMENT_GROUPS.find((g) => g.value === value)?.label ?? value;
}

export type MedicineItem = {
  medicine_id: string;
  medicine_name: string;
  active_ingredient?: string | null;
  treatment_group?: string | null;
};

export type TestTypeItem = {
  test_type_id: number;
  test_type_name: string;
  procedure_method?: string | null;
  standard_duration?: number | null;
};

export type WhealCharacteristicItem = {
  wheal_characteristic_id: number;
  characteristic_name: string;
  description?: string | null;
};
