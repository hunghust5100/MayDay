/**
 * Nhóm vai trò dùng để điều hướng (mỗi nhóm có bộ tab riêng).
 * Ưu tiên phân loại theo `role_name` từ backend thật (VD `admin`, `benh_nhan`, `bac_si`, ...),
 * và fallback về `ROLE_IDS` khớp seed mặc định của backend khi thiếu `role_name`.
 */
export const ROLE_IDS = {
  ADMIN: 1,
  DOCTOR: 2,
  NURSE: 3,
  PATIENT: 4,
  DIRECTOR: 5,
  HEAD_OF_DEPARTMENT: 6,
  INTERN_DOCTOR: 7,
} as const;

export type RoleGroup = 'admin' | 'staff' | 'patient';

function normalizeRoleName(roleName?: string | null) {
  return roleName?.trim().toLowerCase() ?? '';
}

export function getRoleGroup(roleId: number, roleName?: string | null): RoleGroup {
  const name = normalizeRoleName(roleName);
  if (name === 'admin' || name === 'quan_tri' || name === 'administrator') return 'admin';
  if (name === 'benh_nhan' || name === 'patient') return 'patient';
  if (name) return 'staff';
  if (roleId === ROLE_IDS.ADMIN) return 'admin';
  if (roleId === ROLE_IDS.PATIENT) return 'patient';
  return 'staff';
}

export const isPatientUser = (user?: { role_id: number; role_name?: string | null } | null) =>
  user ? getRoleGroup(user.role_id, user.role_name) === 'patient' : false;

/** Quyền chỉnh sửa bệnh án / kê đơn / chỉ định xét nghiệm. */
export const canEditClinicalRecord = (roleId: number, roleName?: string | null) => {
  const name = normalizeRoleName(roleName);
  if (name) {
    return (
      name !== 'benh_nhan' &&
      name !== 'patient' &&
      name !== 'admin' &&
      name !== 'dieu_duong' &&
      name !== 'nurse' &&
      name !== 'bac_si_thuc_tap' &&
      name !== 'intern_doctor'
    );
  }
  return roleId === ROLE_IDS.DOCTOR || roleId === ROLE_IDS.HEAD_OF_DEPARTMENT;
};

export const canCreatePatient = (roleId: number, roleName?: string | null) => {
  const group = getRoleGroup(roleId, roleName);
  if (normalizeRoleName(roleName)) return group === 'staff' || group === 'admin';
  return roleId === ROLE_IDS.DOCTOR || roleId === ROLE_IDS.NURSE || roleId === ROLE_IDS.HEAD_OF_DEPARTMENT;
};

/** Quyền tải ảnh đính kèm. */
export const canUploadMedia = (roleId: number, roleName?: string | null) => {
  if (normalizeRoleName(roleName)) return getRoleGroup(roleId, roleName) !== 'admin';
  return (
    roleId === ROLE_IDS.PATIENT ||
    roleId === ROLE_IDS.DOCTOR ||
    roleId === ROLE_IDS.NURSE ||
    roleId === ROLE_IDS.HEAD_OF_DEPARTMENT ||
    roleId === ROLE_IDS.INTERN_DOCTOR
  );
};

export const ROLE_GROUP_LABELS: Record<RoleGroup, string> = {
  admin: 'Quản trị viên',
  staff: 'Nhân viên y tế',
  patient: 'Bệnh nhân',
};

/** Trang chủ của từng nhóm vai trò. */
export const ROLE_HOME = {
  admin: '/admin',
  staff: '/doctor',
  patient: '/patient',
} as const satisfies Record<RoleGroup, string>;
