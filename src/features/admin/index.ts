// Public API: feature quản trị người dùng & phân quyền (Admin)
export { roleTitle, useRoleLabel, useRoles } from './hooks/useRbac';
export { useUserStats, useUsers } from './hooks/useUsers';
export { AdminUsersScreen } from './screens/AdminUsersScreen';
export { AssignWorkplaceScreen } from './screens/AssignWorkplaceScreen';
export { PermissionCreateScreen, PermissionEditScreen } from './screens/PermissionFormScreen';
export { RbacScreen } from './screens/RbacScreen';
export { RoleCreateScreen } from './screens/RoleCreateScreen';
export { RoleDetailScreen } from './screens/RoleDetailScreen';
export { StaffCreateScreen } from './screens/StaffCreateScreen';
export { UserCreateScreen } from './screens/UserCreateScreen';
export { UserDetailScreen } from './screens/UserDetailScreen';
export { UserEditScreen } from './screens/UserEditScreen';
export type * from './types';
