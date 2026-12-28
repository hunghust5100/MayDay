import { api } from '@/core/api';
import type { SessionUser } from '@/core/auth';
import { shortName } from '@/shared/utils';

import type {
  ChangePasswordRequest,
  LoginRequest,
  LoginResponse,
  ResetPasswordRequest,
  SignupRequest,
  SignupResponse,
} from '../types';

type Empty = Record<string, never>;

type RawLoginPayload = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  token?: string;
  user?: {
    user_id: number;
    person_id?: number;
    username?: string;
    full_name: string;
    phone_number?: string;
    phone?: string;
    role_id: number;
    role_name?: string;
    avatar_url?: string | null;
  };
  user_info?: SessionUser;
};

function normalizeLogin(raw: RawLoginPayload): LoginResponse {
  const token = raw.access_token ?? raw.token ?? '';
  const source = raw.user ?? raw.user_info;
  const fullName = source?.full_name ?? '';
  const phone = (source && 'phone_number' in source ? source.phone_number : undefined) ?? source?.phone ?? '';
  return {
    token,
    refreshToken: raw.refresh_token ?? null,
    expiresIn: typeof raw.expires_in === 'number' ? raw.expires_in : null,
    user_info: {
      user_id: source?.user_id ?? 0,
      person_id: source && 'person_id' in source ? source.person_id : undefined,
      username: source && 'username' in source ? source.username : undefined,
      full_name: fullName,
      display_name: (source && 'display_name' in source && source.display_name) || shortName(fullName),
      phone,
      role_id: source?.role_id ?? 0,
      role_name: source && 'role_name' in source ? source.role_name : undefined,
      avatar_url: source?.avatar_url ?? null,
    },
  };
}

export const authApi = {
  /** auth01 — Đăng ký tài khoản bệnh nhân. */
  signup: (body: SignupRequest) => api.post<SignupResponse>('/auth/register', body, { auth: false }),

  /** auth02 — Đăng nhập bằng SĐT hoặc tên đăng nhập + mật khẩu. */
  login: async (body: LoginRequest): Promise<LoginResponse> =>
    normalizeLogin(await api.post<RawLoginPayload>('/auth/login', body, { auth: false })),

  /** auth03 — Đăng xuất: thu hồi refresh token trên server. */
  logout: (logoutToken: string, options?: { fcmToken?: string; refreshToken?: string | null } | string) => {
    const opts = typeof options === 'string' ? {} : (options ?? {});
    const body: Record<string, string> = {};
    if (opts.refreshToken) body.refresh_token = opts.refreshToken;
    return api.post<Empty>('/auth/logout', body, { logoutToken, timeout: 3000 });
  },

  /** auth04 — Gửi OTP đặt lại mật khẩu qua SMS. */
  forgotPassword: (phoneNumber: string) =>
    api.post<Empty>('/auth/forgot-password', { phone_number: phoneNumber }, { auth: false }),

  /** auth05 — Đặt lại mật khẩu bằng OTP. */
  resetPassword: (body: ResetPasswordRequest) => api.post<Empty>('/auth/reset-password', body, { auth: false }),

  /** auth06 — Đổi mật khẩu (token hiện tại bị thu hồi → phải đăng nhập lại). */
  changePassword: (body: ChangePasswordRequest) => api.put<Empty>('/auth/change-password', body),
};
