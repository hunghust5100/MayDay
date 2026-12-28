import type { SessionUser } from '@/core/auth';
import type { Gender } from '@/shared/types';

/** auth01 — body đăng ký bệnh nhân (`POST /auth/register`). */
export type SignupRequest = {
  full_name: string;
  phone_number: string;
  username: string;
  password: string;
  confirm_password: string;
  gender?: 'Nam' | 'Nu';
  date_of_birth?: string;
  province_city?: string;
  ward_commune?: string;
  street_address?: string;
};

/** auth01 — tài khoản vừa tạo. */
export type SignupResponse = {
  user_id: number;
  person_id?: number;
  username?: string;
  full_name: string;
  phone_number?: string;
  phone?: string;
  gender?: Gender | null;
  role_id?: number;
  role_name?: string;
  is_active: boolean | number;
  created_at: string;
};

/** auth02 — body đăng nhập (`POST /auth/login`). */
export type LoginRequest = { login_identifier: string; password: string };

/** auth02 — JWT + thông tin người dùng (đã chuẩn hóa). */
export type LoginResponse = {
  token: string;
  refreshToken: string | null;
  expiresIn?: number | null;
  user_info: SessionUser;
};

/** auth05 */
export type ResetPasswordRequest = {
  phone_number: string;
  reset_token: string;
  new_password: string;
  confirm_password: string;
};

/** auth06 */
export type ChangePasswordRequest = {
  current_password: string;
  new_password: string;
  confirm_password: string;
};
