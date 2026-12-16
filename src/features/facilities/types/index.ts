export type Branch = {
  id: number;
  branch_id: number;
  name: string;
  branch_name: string;
  address: string;
  phone: string;
  phone_number: string | null;
  is_active: boolean;
};

export type Clinic = {
  id: number;
  clinic_id: number;
  branch_id: number;
  name: string;
  clinic_name: string;
};
