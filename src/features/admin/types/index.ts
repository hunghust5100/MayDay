import type { PatientProfile } from '@/features/profile';
import type { Gender } from '@/shared/types';

type PaginationQuery = { page: number; limit: number };

export type Staff = {
  user_id: number;
  person_id?: number;
  full_name: string;
  gender: Gender | null;
  branch_id: number | null;
  branch_name?: string | null;
  department_id?: number | null;
  room_id?: number | null;
  created_at: string;
};

export type AdminStaffSummary = {
  person_id: number;
  full_name: string;
  phone: string;
  branch_id: number | null;
  branch_name: string | null;
};

export type UserListItem = {
  user_id: number;
  person_id?: number;
  username?: string;
  full_name: string;
  phone: string;
  role_id: number;
  role_name?: string;
  avatar_url?: string | null;
  /** `1` = hoạt động, `0` = đã khóa (chuẩn hóa từ boolean của backend). */
  is_active: number;
  created_at: string;
  updated_at?: string;
};

export type UserFilters = { keyword?: string; role_id?: number; is_active?: boolean };
export type UserListQuery = PaginationQuery & UserFilters;

export type UserDetail = UserListItem & {
  date_of_birth?: number | null;
  gender?: Gender | null;
  street_address?: string | null;
  ward_commune?: string | null;
  province_city?: string | null;
  profile: Staff | PatientProfile | null;
};

export function isPatientDetail(detail: UserDetail): detail is UserDetail & { profile: PatientProfile } {
  return detail.profile !== null && 'health_insurance_number' in detail.profile;
}

export type CreateUserRequest = {
  full_name: string;
  phone: string;
  password: string;
  gender?: Gender;
  role_id: number;
  is_active: 0 | 1 | boolean;
  username?: string;
  branch_id?: number;
};

export type CreatedUser = Pick<
  UserListItem,
  'user_id' | 'person_id' | 'username' | 'full_name' | 'phone' | 'role_id' | 'is_active' | 'created_at'
>;

export type CreateStaffRequest = {
  full_name: string;
  phone: string;
  password: string;
  gender?: Gender;
  role_id: number;
  branch_id: number;
};

export type EditUserRequest = Partial<{
  full_name: string;
  gender: Gender | null;
  role_id: number;
  is_active: 0 | 1 | boolean;
  username: string;
  person_id: number;
  current_role_id: number;
}>;

export type AssignWorkplaceRequest = { branch_id: number; person_id?: number };

export type Role = {
  id: number;
  role_id: number;
  name: string;
  role_name: string;
  display_name: string;
  description: string | null;
  role_description: string | null;
  parent_role_id?: number | null;
};

export type CreateRoleRequest = { name: string; display_name?: string; description?: string };
export type UpdateRoleRequest = Partial<CreateRoleRequest>;

export type Permission = {
  id: number;
  permission_id: number;
  name: string;
  permission_name: string;
  description: string | null;
  permission_group?: string | null;
};

export type RolePermission = Permission & {
  role_permission_id?: number;
  assigned_at?: string | null;
};

export type PermissionRequest = {
  name?: string;
  description?: string;
  permission_group?: string;
};

export type AssignPermissionsResult = { role_id: number; added_count: number; skipped_count: number };
