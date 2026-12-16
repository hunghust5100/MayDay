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
