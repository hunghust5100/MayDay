import { useMutation } from '@tanstack/react-query';

import { api } from '@/core/api';
import { session } from '@/core/auth';

import { authApi } from '../api/auth-api';
import { logout } from '../api/logout';
import type { ChangePasswordRequest, LoginRequest, ResetPasswordRequest, SignupRequest } from '../types';

// Màn hình tự xử lý lỗi (`meta.silent`) để hiện lỗi ngay dưới ô nhập — xem `applyFieldErrors`.

/** Đăng nhập → lưu phiên; đồng bộ thêm avatar từ `/profile/person` nếu có. */
export function useLogin() {
  return useMutation({
    mutationFn: async ({ remember, ...body }: LoginRequest & { remember: boolean }) => {
      const { token, refreshToken, user_info } = await authApi.login(body);
      await session.signIn(token, user_info, { remember, refreshToken });
      // Best effort: LoginResponse.user không chứa avatar_url → tải ngầm từ /profile/person.
      void api
        .get<{ avatar_url?: string | null }>('/profile/person')
        .then((person) => {
          if (person?.avatar_url !== undefined) {
            return session.updateUser({ avatar_url: person.avatar_url ?? null });
          }
        })
        .catch(() => {});
      return user_info;
    },
    meta: { silent: true },
  });
}

export function useSignup() {
  return useMutation({ mutationFn: (body: SignupRequest) => authApi.signup(body), meta: { silent: true } });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: (phone: string) => authApi.forgotPassword(phone), meta: { silent: true } });
}

export function useResetPassword() {
  return useMutation({ mutationFn: (body: ResetPasswordRequest) => authApi.resetPassword(body), meta: { silent: true } });
}

/** Đổi mật khẩu thành công → server đã thu hồi token → xóa phiên để đăng nhập lại. */
export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: ChangePasswordRequest) => {
      await authApi.changePassword(body);
      await session.signOut();
    },
    meta: { silent: true },
  });
}

/** Đóng phiên cục bộ ngay; báo máy chủ nếu còn kết nối. */
export function useLogout() {
  return useMutation({ mutationFn: logout });
}
