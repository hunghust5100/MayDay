import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { adminApi } from '../api/admin-api';
import type { PermissionRequest, Role, UpdateRoleRequest } from '../types';

const ROLES = ['admin', 'roles'] as const;
const PERMISSIONS = ['admin', 'permissions'] as const;

export function useRoles(enabled = true) {
  return useQuery({
    queryKey: ROLES,
    queryFn: ({ signal }) => adminApi.roles(signal),
    enabled,
    staleTime: 60_000,
  });
}

/** Tên hiển thị của vai trò: ưu tiên `display_name` / `description`, không có thì `name`. */
export const roleTitle = (role: Pick<Role, 'name' | 'description'> & { display_name?: string }) =>
  role.display_name || role.description || role.name;

/** Hàm tra tên vai trò theo `role_id` (dùng danh sách vai trò đã tải). */
export function useRoleLabel(enabled = true) {
  const { data: roles } = useRoles(enabled);
  return (roleId: number) => {
    const role = roles?.find((r) => r.id === roleId);
    return role ? roleTitle(role) : `Vai trò #${roleId}`;
  };
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.createRole,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ROLES }),
    meta: { silent: true },
  });
}

export function useUpdateRole(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateRoleRequest) => adminApi.updateRole(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ROLES }),
    meta: { silent: true },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.deleteRole,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ROLES }),
    meta: { silent: true },
  });
}

export function usePermissions(enabled = true) {
  return useQuery({
    queryKey: PERMISSIONS,
    queryFn: ({ signal }) => adminApi.permissions(signal),
    enabled,
  });
}

export function useEditPermission(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PermissionRequest) => adminApi.editPermission(id, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: PERMISSIONS }),
        queryClient.invalidateQueries({ queryKey: ROLES }),
      ]),
    meta: { silent: true },
  });
}

export function useRolePermissions(roleId: number) {
  return useQuery({
    queryKey: [...ROLES, roleId, 'permissions'],
    queryFn: ({ signal }) => adminApi.rolePermissions(roleId, signal),
    enabled: Number.isInteger(roleId) && roleId > 0,
  });
}

export function useAssignPermissions(roleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (permissionIds: number[]) => adminApi.assignPermissions(roleId, permissionIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...ROLES, roleId, 'permissions'] }),
    meta: { silent: true },
  });
}

export function useRevokePermission(roleId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (permissionId: number) => adminApi.revokePermission(roleId, permissionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...ROLES, roleId, 'permissions'] }),
  });
}
