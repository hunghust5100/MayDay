import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePageQuery, usePaginatedQuery, WEB_DEFAULT_PAGE_SIZE } from '@/core/api';

import { adminApi } from '../api/admin-api';
import type { AssignWorkplaceRequest, EditUserRequest, UserFilters } from '../types';

const USERS = ['admin', 'users'] as const;

export function useUsers(filters: UserFilters, options?: { enabled?: boolean; limit?: number }) {
  return usePaginatedQuery({
    queryKey: [...USERS, 'list', filters],
    queryFn: ({ page, limit, signal }) => adminApi.users({ ...filters, page, limit }, signal),
    enabled: options?.enabled,
    limit: options?.limit,
    pageErrorFeedback: true,
  });
}

export function useUsersPage(
  filters: UserFilters,
  options: { page: number; limit?: number; enabled?: boolean },
) {
  return usePageQuery({
    queryKey: [...USERS, 'page', filters],
    queryFn: ({ page, limit, signal }) => adminApi.users({ ...filters, page, limit }, signal),
    page: options.page,
    limit: options.limit ?? WEB_DEFAULT_PAGE_SIZE,
    enabled: options.enabled,
  });
}

export function useStaffList(enabled = true) {
  return useQuery({
    queryKey: [...USERS, 'staff-list'],
    queryFn: ({ signal }) => adminApi.staffList(signal),
    enabled,
    staleTime: 60_000,
  });
}

export function useUser(id: number) {
  return useQuery({
    queryKey: [...USERS, 'detail', id],
    queryFn: ({ signal }) => adminApi.user(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  });
}

/** Số liệu tổng quan cho trang chủ admin. */
export function useUserStats() {
  return useQuery({
    queryKey: [...USERS, 'stats'],
    queryFn: async ({ signal }) => {
      const roles = await adminApi.roles(signal).catch(() => []);
      const patientRoleId = roles.find(
        (r) => r.role_name === 'benh_nhan' || r.role_name === 'patient',
      )?.id;

      const count = (filters: UserFilters) =>
        adminApi.users({ ...filters, page: 1, limit: 1 }, signal).then((r) => r.total);
      const [total, patients, locked] = await Promise.all([
        count({}),
        patientRoleId ? count({ role_id: patientRoleId }) : Promise.resolve(0),
        count({ is_active: false }),
      ]);
      return { total, patients, staff: Math.max(0, total - patients), locked };
    },
  });
}

function useInvalidateUsers() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: USERS });
}

export function useCreateUser() {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: adminApi.createUser, onSuccess: invalidate, meta: { silent: true } });
}

export function useCreateStaff() {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: adminApi.createStaff, onSuccess: invalidate, meta: { silent: true } });
}

export function useEditUser(id: number) {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: (body: EditUserRequest) => adminApi.editUser(id, body), onSuccess: invalidate });
}

export function useToggleUserActive() {
  const invalidate = useInvalidateUsers();
  return useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      adminApi.editUser(userId, { is_active: isActive }),
    onSuccess: invalidate,
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: [...USERS, 'detail', id] });
      return queryClient.invalidateQueries({ queryKey: USERS });
    },
  });
}

export function useAssignUser(id: number) {
  const invalidate = useInvalidateUsers();
  return useMutation({ mutationFn: (body: AssignWorkplaceRequest) => adminApi.assignUser(id, body), onSuccess: invalidate });
}
