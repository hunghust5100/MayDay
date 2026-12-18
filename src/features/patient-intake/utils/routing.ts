import { session } from '@/core/auth';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';

export type PostTriageRoute =
  | '/(auth)/identify'
  | '/(auth)/login'
  | '/patient/intake/classify';

/**
 * Định tuyến 3 kịch bản sau Bước 0 (Sàng lọc Báo động đỏ an toàn):
 * 1) Đã đăng nhập -> thẳng Bước 2 (hoặc trang chủ)
 * 2) Lần đầu dùng app trên máy (!deviceHasLoggedIn) -> Màn 1.1 (bên trái Slide 4)
 * 3) Đã login >= 1 lần trên máy (deviceHasLoggedIn) -> thẳng Màn Login
 */
export async function resolvePostTriageRoute(): Promise<PostTriageRoute> {
  if (session.getState().status === 'signedIn') {
    return '/patient/intake/classify';
  }
  const hasLoggedInBefore = await secureStorage.get(STORAGE_KEYS.deviceHasLoggedIn);
  return hasLoggedInBefore === '1' ? '/(auth)/login' : '/(auth)/identify';
}
