import { session } from '@/core/auth';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';

export const INTAKE_START = '/patient/intake/identity-confirm' as const;

export type PostTriageRoute =
  | '/(auth)/identify'
  | '/(auth)/login'
  | typeof INTAKE_START;

/**
 * Định tuyến 3 kịch bản sau Bước 0 (Sàng lọc Báo động đỏ an toàn):
 * 1) Đã đăng nhập -> Bước 1 xác nhận thông tin
 * 2) Lần đầu dùng app trên máy (!deviceHasLoggedIn) -> Màn 1.1 (bên trái Slide 4)
 * 3) Đã login >= 1 lần trên máy (deviceHasLoggedIn) -> thẳng Màn Login
 */
export async function resolvePostTriageRoute(): Promise<PostTriageRoute> {
  if (session.getState().status === 'signedIn') {
    return INTAKE_START;
  }
  const hasLoggedInBefore = await secureStorage.get(STORAGE_KEYS.deviceHasLoggedIn).catch(() => null);
  return hasLoggedInBefore === '1' ? '/(auth)/login' : '/(auth)/identify';
}
