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
let sessionId = 0;
let accessTokenExpiresAt: number | null = null;
const listeners = new Set<() => void>();
let remembered = false;
let storageWork = Promise.resolve();

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64Url(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLength);
    if (typeof globalThis.atob === 'function') {
      return globalThis.atob(padded);
    }
    let output = '';
    for (let i = 0; i < padded.length; i += 4) {
      const a = BASE64_CHARS.indexOf(padded[i] ?? '');
      const b = BASE64_CHARS.indexOf(padded[i + 1] ?? '');
      const c = padded[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 2] ?? '');
      const d = padded[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(padded[i + 3] ?? '');
      if (a < 0 || b < 0) return null;
      const chunk = (a << 18) | (b << 12) | ((c < 0 ? 0 : c) << 6) | (d < 0 ? 0 : d);
      output += String.fromCharCode((chunk >> 16) & 255);
      if (c >= 0) output += String.fromCharCode((chunk >> 8) & 255);
      if (d >= 0) output += String.fromCharCode(chunk & 255);
    }
    return output;
  } catch {
    return null;
  }
}

/** Đọc mốc hết hạn (ms) từ JWT `exp` hoặc fallback theo `expiresIn` (giây). */
function resolveAccessTokenExpiryMs(token: string, expiresInSeconds?: number | null): number | null {
  const parts = token.split('.');
  if (parts.length === 3 && parts[1]) {
    const decoded = decodeBase64Url(parts[1]);
    if (decoded) {
      try {
        const payload = JSON.parse(decoded) as { exp?: unknown };
        if (typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp > 0) {
          return payload.exp * 1000;
        }
      } catch {
        // Bỏ qua nếu payload không phải JSON chuẩn.
      }
    }
  }
  if (typeof expiresInSeconds === 'number' && Number.isFinite(expiresInSeconds) && expiresInSeconds > 0) {
    return Date.now() + expiresInSeconds * 1000;
  }
  return null;
}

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
  /** Chỉ tăng khi đăng nhập mới hoặc đăng xuất — KHÔNG đổi khi refresh token cùng phiên. */
  getSessionId: () => sessionId,
  getAccessTokenExpiresAt: () => accessTokenExpiresAt,
  isAccessTokenExpiringSoon: (bufferMs = 60_000) =>
    accessTokenExpiresAt !== null && Date.now() + bufferMs >= accessTokenExpiresAt,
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
    accessTokenExpiresAt = token && user ? resolveAccessTokenExpiryMs(token) : null;
    sessionId += 1;
    setState(token && user ? { status: 'signedIn', token, user } : { status: 'signedOut', token: null, user: null });
  },

  /**
   * Bắt đầu phiên sau khi `login` thành công.
   * `remember: false` → chỉ giữ trong bộ nhớ, đóng app là phải đăng nhập lại.
   */
  async signIn(
    token: string,
    user: SessionUser,
    {
      remember = true,
      refreshToken: nextRefresh = null,
      expiresIn = null,
    }: { remember?: boolean; refreshToken?: string | null; expiresIn?: number | null } = {},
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
    accessTokenExpiresAt = resolveAccessTokenExpiryMs(token, expiresIn);
    sessionId += 1;
    setState({ status: 'signedIn', token, user });
  },

  /** Cập nhật cặp access/refresh token sau khi refresh thành công (giữ nguyên `sessionId`). */
  async updateTokens(
    token: string,
    nextRefresh?: string | null,
    options?: { expiresIn?: number | null; expectedSessionId?: number },
  ) {
    if (state.status !== 'signedIn') return;
    const targetSessionId = options?.expectedSessionId ?? sessionId;
    await changeStorage(async () => {
      if (state.status !== 'signedIn' || sessionId !== targetSessionId) return;
      if (remembered) {
        await secureStorage.set(STORAGE_KEYS.accessToken, token);
        if (nextRefresh !== undefined) {
          if (nextRefresh) await secureStorage.set(STORAGE_KEYS.refreshToken, nextRefresh);
          else await secureStorage.remove(STORAGE_KEYS.refreshToken);
        }
      }
      if (nextRefresh !== undefined) refreshToken = nextRefresh;
      accessTokenExpiresAt = resolveAccessTokenExpiryMs(token, options?.expiresIn);
      if (state.status === 'signedIn' && sessionId === targetSessionId) {
        setState({ ...state, token });
      }
    });
  },

  /** Cập nhật thông tin user (VD sau khi sửa hồ sơ hoặc đổi avatar). */
  async updateUser(patch: Partial<SessionUser>) {
    if (state.status !== 'signedIn') return;
    const targetSessionId = sessionId;
    await changeStorage(async () => {
      if (state.status !== 'signedIn' || sessionId !== targetSessionId) return;
      const user = { ...state.user, ...patch };
      if (remembered) await secureStorage.setJSON(STORAGE_KEYS.sessionUser, user);
      if (state.status === 'signedIn' && sessionId === targetSessionId) setState({ ...state, user });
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
      accessTokenExpiresAt = null;
      sessionId += 1;
      setState({ status: 'signedOut', token: null, user: null });
    });
  },
};

/** Đọc phiên đăng nhập trong component; tự render lại khi đăng nhập/đăng xuất. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, session.getState, session.getState);
}
