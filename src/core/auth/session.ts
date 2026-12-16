import { useSyncExternalStore } from 'react';

import { secureStorage, STORAGE_KEYS } from '@/core/storage';

/** Thông tin người dùng lưu trong phiên (khớp UserInfo từ backend). */
export type SessionUser = {
  user_id: number;
  person_id?: number;
  username?: string;
  full_name: string;
  display_name: string;
  phone: string;
  role_id: number;
  role_name?: string;
  avatar_url?: string | null;
};

export type SessionState =
  | { status: 'loading'; token: null; user: null }
  | { status: 'signedOut'; token: null; user: null }
  | { status: 'signedIn'; token: string; user: SessionUser };

let state: SessionState = { status: 'loading', token: null, user: null };
let refreshToken: string | null = null;
const listeners = new Set<() => void>();
let remembered = false;
let storageWork = Promise.resolve();

function changeStorage(work: () => Promise<void>) {
  const next = storageWork.then(work);
  storageWork = next.catch(() => {});
  return next;
}

function setState(next: SessionState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Phiên đăng nhập: giữ JWT + refresh token + user trong bộ nhớ, đồng bộ với secure storage.
 * Gọi được ngoài React (API client đọc token qua `session.getToken()`).
 */
export const session = {
  getState: () => state,
  /** Lắng nghe thay đổi phiên (ngoài React); trả hàm hủy. */
  subscribe,
  getToken: () => state.token,
  getRefreshToken: () => refreshToken,
  isRemembered: () => remembered,

  /** Đọc phiên đã lưu khi mở app. */
  async restore() {
    const [token, storedRefresh, user] = await Promise.all([
      secureStorage.get(STORAGE_KEYS.accessToken),
      secureStorage.get(STORAGE_KEYS.refreshToken),
      secureStorage.getJSON<SessionUser>(STORAGE_KEYS.sessionUser),
    ]);
    remembered = Boolean(token && user);
    refreshToken = remembered ? storedRefresh : null;
    setState(token && user ? { status: 'signedIn', token, user } : { status: 'signedOut', token: null, user: null });
  },

  /**
   * Bắt đầu phiên sau khi `login` thành công.
   * `remember: false` → chỉ giữ trong bộ nhớ, đóng app là phải đăng nhập lại.
   */
  async signIn(
    token: string,
    user: SessionUser,
    { remember = true, refreshToken: nextRefresh = null }: { remember?: boolean; refreshToken?: string | null } = {},
  ) {
    await changeStorage(async () => {
      // Commit the token last. A partial write cannot restore the wrong user.
      await secureStorage.remove(STORAGE_KEYS.accessToken);
      if (remember) {
        await secureStorage.setJSON(STORAGE_KEYS.sessionUser, user);
        if (nextRefresh) await secureStorage.set(STORAGE_KEYS.refreshToken, nextRefresh);
        else await secureStorage.remove(STORAGE_KEYS.refreshToken);
        await secureStorage.set(STORAGE_KEYS.accessToken, token);
      } else {
        await secureStorage.remove(STORAGE_KEYS.sessionUser);
        await secureStorage.remove(STORAGE_KEYS.refreshToken);
      }
    });
    remembered = remember;
    refreshToken = nextRefresh;
    setState({ status: 'signedIn', token, user });
  },

  /** Cập nhật cặp access/refresh token sau khi refresh thành công. */
  async updateTokens(token: string, nextRefresh?: string | null) {
    if (state.status !== 'signedIn') return;
    const prevToken = state.token;
    await changeStorage(async () => {
      if (state.status !== 'signedIn' || state.token !== prevToken) return;
      if (remembered) {
        await secureStorage.set(STORAGE_KEYS.accessToken, token);
        if (nextRefresh !== undefined) {
          if (nextRefresh) await secureStorage.set(STORAGE_KEYS.refreshToken, nextRefresh);
          else await secureStorage.remove(STORAGE_KEYS.refreshToken);
        }
      }
      if (nextRefresh !== undefined) refreshToken = nextRefresh;
      if (state.status === 'signedIn' && state.token === prevToken) setState({ ...state, token });
    });
  },

  /** Cập nhật thông tin user (VD sau khi sửa hồ sơ hoặc đổi avatar). */
  async updateUser(patch: Partial<SessionUser>) {
    if (state.status !== 'signedIn') return;
    const { token } = state;
    await changeStorage(async () => {
      if (state.status !== 'signedIn' || state.token !== token) return;
      const user = { ...state.user, ...patch };
      if (remembered) await secureStorage.setJSON(STORAGE_KEYS.sessionUser, user);
      if (state.status === 'signedIn' && state.token === token) setState({ ...state, user });
    });
  },

  /** Xóa phiên cục bộ (sau `logout`, hoặc khi token hết hạn/không hợp lệ). */
  async signOut() {
    await changeStorage(async () => {
      const results = await Promise.allSettled([
        secureStorage.remove(STORAGE_KEYS.accessToken),
        secureStorage.remove(STORAGE_KEYS.refreshToken),
        secureStorage.remove(STORAGE_KEYS.sessionUser),
      ]);
      // Either missing entry makes the session unrestorable.
      if (results.every((result) => result.status === 'rejected')) throw new Error('Không thể xóa phiên đã lưu.');
      remembered = false;
      refreshToken = null;
      setState({ status: 'signedOut', token: null, user: null });
    });
  },
};

/** Đọc phiên đăng nhập trong component; tự render lại khi đăng nhập/đăng xuất. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, session.getState, session.getState);
}
