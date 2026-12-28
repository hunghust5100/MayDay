import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { resolveMediaUrl } from '@/core/api';
import { isPatientUser, session, useSession } from '@/core/auth';
import { toast } from '@/shared/ui';
import { shortName } from '@/shared/utils';

import { profileApi } from '../api/profile-api';

const PROFILE_KEY = ['profile'] as const;
const EMPLOYEE_PROFILE_KEY = ['profile', 'employee'] as const;

export function useProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: ({ signal }) => profileApi.get(signal) });
}

export function useEmployeeProfile(enabled = true) {
  const auth = useSession();
  const isStaffOrAdmin = auth.status === 'signedIn' && !isPatientUser(auth.user);
  return useQuery({
    queryKey: EMPLOYEE_PROFILE_KEY,
    queryFn: ({ signal }) => profileApi.getEmployee(signal),
    enabled: enabled && isStaffOrAdmin,
  });
}

/** Cập nhật hồ sơ; đổi họ tên thì cập nhật luôn tên hiển thị trong phiên. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.update,
    onSuccess: async (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
      await session.updateUser({ full_name: profile.full_name, display_name: shortName(profile.full_name) });
    },
  });
}

export function useUpdateEmployeeProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.updateEmployee,
    onSuccess: (employee) => {
      queryClient.setQueryData(EMPLOYEE_PROFILE_KEY, employee);
    },
  });
}

/** Cập nhật ảnh đại diện cho tài khoản hiện tại. */
export function useUpdateAvatar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: profileApi.updateAvatar,
    onSuccess: async (updated) => {
      const rawUrl = updated.avatar_url ?? null;
      const avatarUrl = rawUrl ? resolveMediaUrl(rawUrl, { cacheBust: Date.now() }) : null;
      await session.updateUser({ avatar_url: avatarUrl });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PROFILE_KEY }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
      ]);
      toast.success(avatarUrl ? 'Đã cập nhật ảnh đại diện.' : 'Đã xóa ảnh đại diện.');
    },
  });
}
