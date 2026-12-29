import { CancelledError, onlineManager } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { session } from '@/core/auth';
import { env } from '@/core/config';
import { canAttemptNetworkRequest, markOnline } from '@/core/providers/connectivity';
import { toast } from '@/shared/ui';

import { ApiError } from './errors';
import { CREDENTIAL_MISMATCH_CODES, SESSION_EXPIRED_CODES, SUCCESS_CODES } from './response-codes';

type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

export type RequestOptions = {
  /** Tham số query string; giá trị null/undefined/'' bị bỏ qua. */
  query?: QueryParams;
  /** Body JSON. */
  body?: unknown;
  /** Body multipart (upload ảnh) — dùng `createFormData`. */
  formData?: FormData;
  /** Hủy request (react-query truyền vào tự động). */
  signal?: AbortSignal;
  /** Gắn header Authorization (mặc định có). Tắt cho login/signup/forgot-password. */
  auth?: boolean;
  /** JWT của phiên vừa đóng, dùng để báo đăng xuất mà không ảnh hưởng phiên mới. */
  logoutToken?: string;
  timeout?: number;
};

/** Base Response của server: `{ code, message, data, total?, ...metadata }`. */
type BaseResponse<T> = { code: string; message: string; data: T; total?: number; [key: string]: unknown };

type RawPagePayload<T> =
  | T[]
  | {
      items?: T[];
      content?: T[];
      total?: number;
      total_items?: number;
      total_elements?: number;
      totalElements?: number;
      [key: string]: unknown;
    };

/** Kết quả một trang dữ liệu, giữ lại metadata ngoài `data` (VD `unread_count`). */
export type Page<T, TMeta extends object = object> = { items: T[]; total: number } & TMeta;

function buildUrl(path: string, query?: QueryParams) {
  const url = `${env.apiUrl}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const parts: string[] = [];
  for (const [key, raw] of Object.entries(query)) {
    const values = Array.isArray(raw) ? raw : [raw];
    for (const value of values) {
      if (value === null || value === undefined || value === '') continue;
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
  }
  return parts.length ? `${url}?${parts.join('&')}` : url;
}

let expiring = false;
type RefreshOutcome =
  | { status: 'refreshed'; token: string }
  | { status: 'invalid' }
  | { status: 'stale' }
  | { status: 'network_error'; code: 'NETWORK' | 'TIMEOUT' | 'UPSTREAM'; httpStatus?: number };
let refreshingPromise: Promise<RefreshOutcome> | null = null;
let refreshingSessionId: number | null = null;
let refreshAttemptSeq = 0;

/** Token hỏng/hết hạn → xóa phiên một lần, báo một lần (dù nhiều request cùng lỗi). */
async function handleSessionExpired(error: ApiError) {
  if (expiring || session.getState().status !== 'signedIn') return;
  expiring = true;
  try {
    await session.signOut();
    toast.error(error.message);
  } finally {
    expiring = false;
  }
}

function isSessionExpiredResponse(path: string, httpStatus: number, code?: string): boolean {
  if (path === '/auth/login' || path === '/auth/refresh-token') return false;
  if (code && CREDENTIAL_MISMATCH_CODES.has(code)) return false;
  if (code && SESSION_EXPIRED_CODES.has(code)) return true;
  return httpStatus === 401;
}

async function tryRefreshAccessToken(expectedSessionId: number): Promise<RefreshOutcome> {
  const rt = session.getRefreshToken?.();
  if (!rt || typeof session.updateTokens !== 'function') return { status: 'invalid' };
  if (refreshingPromise && refreshingSessionId === expectedSessionId) return refreshingPromise;

  const attemptId = ++refreshAttemptSeq;
  refreshingSessionId = expectedSessionId;
  refreshingPromise = (async (): Promise<RefreshOutcome> => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, env.apiTimeout);
    try {
      const response = await fetch(buildUrl('/auth/refresh-token'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: rt }),
        signal: controller.signal,
      });
      if (response.status >= 500) {
        return { status: 'network_error', code: 'UPSTREAM', httpStatus: response.status };
      }
      let json: BaseResponse<{
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        token?: string;
      }>;
      try {
        json = (await response.json()) as BaseResponse<{
          access_token?: string;
          refresh_token?: string;
          expires_in?: number;
          token?: string;
        }>;
      } catch {
        return response.status === 401 || response.status === 403
          ? { status: 'invalid' }
          : { status: 'network_error', code: 'UPSTREAM', httpStatus: response.status };
      }
      const nextAccess = json?.data?.access_token ?? json?.data?.token;
      if (!response.ok || !json || !SUCCESS_CODES.has(json.code) || !nextAccess) {
        return { status: 'invalid' };
      }
      const currentSessionId = session.getSessionId?.() ?? expectedSessionId;
      if (currentSessionId !== expectedSessionId || session.getState().status !== 'signedIn') {
        return { status: 'stale' };
      }
      await session.updateTokens(nextAccess, json.data?.refresh_token ?? rt, {
        expiresIn: typeof json.data?.expires_in === 'number' ? json.data.expires_in : null,
        expectedSessionId,
      });
      return { status: 'refreshed', token: nextAccess };
    } catch {
      return { status: 'network_error', code: timedOut ? 'TIMEOUT' : 'NETWORK' };
    } finally {
      clearTimeout(timer);
      if (refreshAttemptSeq === attemptId) {
        refreshingPromise = null;
        refreshingSessionId = null;
      }
    }
  })();

  return refreshingPromise;
}

const FIELD_REASON_MESSAGES: Record<string, string> = {
  required: 'Vui lòng nhập thông tin này.',
  missing: 'Vui lòng nhập thông tin này.',
  invalid_format: 'Định dạng không hợp lệ.',
  invalid_value: 'Giá trị không hợp lệ.',
  invalid_type: 'Kiểu dữ liệu không hợp lệ.',
  too_short: 'Giá trị quá ngắn.',
  too_long: 'Giá trị quá dài.',
};

const PASSWORD_FIELD_NAMES = new Set([
  'password',
  'newPassword',
  'new_password',
  'confirmPassword',
  'confirm_password',
]);

export function extractFieldErrors(data: unknown): Record<string, string> | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const record = data as { errors?: unknown; field_errors?: unknown };
  const rawErrors = Array.isArray(record.field_errors)
    ? record.field_errors
    : Array.isArray(record.errors)
      ? record.errors
      : null;
  if (!rawErrors) return undefined;
  const out: Record<string, string> = {};
  for (const item of rawErrors) {
    if (!item || typeof item !== 'object') continue;
    const { field, reason } = item as { field?: unknown; reason?: unknown };
    if (typeof field === 'string' && field.trim() && typeof reason === 'string' && reason.trim()) {
      const cleanField = field.trim();
      const cleanReason = reason.trim();
      if (
        PASSWORD_FIELD_NAMES.has(cleanField) &&
        (cleanReason === 'too_long' || cleanReason === 'too_short')
      ) {
        out[cleanField] = 'Mật khẩu phải từ 8 đến 72 ký tự.';
      } else {
        out[cleanField] = FIELD_REASON_MESSAGES[cleanReason] ?? cleanReason;
      }
    }
  }
  return Object.keys(out).length ? out : undefined;
}

async function request<T>(
  method: string,
  path: string,
  options: RequestOptions = {},
  canRetryRefresh = true,
): Promise<BaseResponse<T>> {
  if (!onlineManager.isOnline()) {
    const allowed = await canAttemptNetworkRequest();
    if (!allowed) throw new ApiError('NETWORK');
  }
  const { query, body, formData, signal, auth = true, logoutToken, timeout = env.apiTimeout } = options;
  const requestSessionId = session.getSessionId?.() ?? 0;
  let retryAllowed = canRetryRefresh;

  // Chủ động làm mới access token khi còn dưới 60 giây (tránh 401 thừa, đặc biệt khi upload ảnh).
  if (
    retryAllowed &&
    !logoutToken &&
    auth &&
    path !== '/auth/refresh-token' &&
    session.getToken() &&
    session.isAccessTokenExpiringSoon?.(60_000) &&
    session.getRefreshToken?.()
  ) {
    const proactive = await tryRefreshAccessToken(requestSessionId);
    if (proactive.status === 'stale') throw new CancelledError({ silent: true });
    if (proactive.status === 'invalid' || proactive.status === 'refreshed') retryAllowed = false;
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = logoutToken ?? (auth ? session.getToken() : null);
  if (token) headers.Authorization = `Bearer ${token}`;

  // Gộp tín hiệu hủy từ bên ngoài với timeout (Hermes chưa có AbortSignal.any).
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);
  const onExternalAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', onExternalAbort);

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: controller.signal,
    });
    if (!onlineManager.isOnline()) markOnline();
  } catch (cause) {
    if (signal?.aborted) throw cause; // bị hủy chủ động → để react-query xử lý
    if (typeof __DEV__ !== 'undefined' && __DEV__ && cause) {
      console.warn('[api] fetch failed:', method, path, cause);
    }
    throw new ApiError(timedOut ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  const isSameSession = () => (session.getSessionId?.() ?? requestSessionId) === requestSessionId;
  if (!logoutToken && token && (!isSameSession() || !session.getToken())) {
    throw new CancelledError({ silent: true });
  }

  const handleAuthExpired = async (buildError: () => ApiError): Promise<BaseResponse<T>> => {
    if (!logoutToken && auth && token) {
      // Request song song khác đã kịp refresh sang token mới trong cùng phiên → retry ngay bằng token mới.
      const latestToken = session.getToken();
      if (retryAllowed && isSameSession() && latestToken && latestToken !== token) {
        return request<T>(method, path, options, false);
      }
      if (retryAllowed) {
        const outcome = await tryRefreshAccessToken(requestSessionId);
        if (outcome.status === 'refreshed') {
          return request<T>(method, path, options, false);
        }
        if (outcome.status === 'stale') {
          throw new CancelledError({ silent: true });
        }
        if (outcome.status === 'network_error') {
          throw new ApiError(outcome.code === 'UPSTREAM' ? '1011' : outcome.code, {
            httpStatus: outcome.httpStatus,
          });
        }
      }
    }

    const error = buildError();
    if (!logoutToken && token && isSameSession() && session.getToken() === token) {
      await handleSessionExpired(error);
    }
    throw error;
  };

  let json: BaseResponse<T>;
  try {
    json = (await response.json()) as BaseResponse<T>;
  } catch {
    if (!response.ok && isSessionExpiredResponse(path, response.status)) {
      return handleAuthExpired(() => new ApiError('1002', { httpStatus: response.status }));
    }
    throw new ApiError(response.ok ? 'BAD_RESPONSE' : '9901', { httpStatus: response.status });
  }
  if (!json || typeof json.code !== 'string') {
    if (!response.ok && isSessionExpiredResponse(path, response.status)) {
      return handleAuthExpired(() => new ApiError('1002', { httpStatus: response.status }));
    }
    throw new ApiError('BAD_RESPONSE', { httpStatus: response.status });
  }

  if (!response.ok || !SUCCESS_CODES.has(json.code)) {
    const buildError = () =>
      new ApiError(json.code, {
        serverMessage: json.message,
        httpStatus: response.status,
        fieldErrors: extractFieldErrors(json.data),
      });

    if (isSessionExpiredResponse(path, response.status, json.code)) {
      return handleAuthExpired(buildError);
    }
    throw buildError();
  }
  return json;
}

/**
 * Gọi REST API: tự gắn JWT, tự refresh token khi hết hạn, chuẩn hóa Base Response & 4 định dạng phân trang.
 */
export const api = {
  get: async <T>(path: string, options?: Omit<RequestOptions, 'body' | 'formData'>) =>
    (await request<T>('GET', path, options)).data,

  getPage: async <T, TMeta extends object = object>(
    path: string,
    options?: Omit<RequestOptions, 'body' | 'formData'>,
  ): Promise<Page<T, TMeta>> => {
    const res = await request<RawPagePayload<T>>('GET', path, options);
    const { code: _code, message: _message, data, total, ...metadata } = res;

    let items: T[];
    let resolvedTotal: number;
    let payloadMeta: Record<string, unknown> = {};

    if (Array.isArray(data)) {
      items = data;
      resolvedTotal = total ?? data.length;
    } else if (data && typeof data === 'object') {
      const { items: rawItems, content, total: innerTotal, total_items, total_elements, totalElements, ...rest } = data;
      payloadMeta = rest;
      items = Array.isArray(rawItems) ? rawItems : Array.isArray(content) ? content : [];
      resolvedTotal =
        total_items ?? total_elements ?? totalElements ?? innerTotal ?? total ?? items.length;
    } else {
      items = [];
      resolvedTotal = total ?? 0;
    }

    return {
      ...payloadMeta,
      ...(metadata as TMeta),
      items,
      total: resolvedTotal,
    } as Page<T, TMeta>;
  },

  post: async <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
    (await request<T>('POST', path, { ...options, body })).data,

  put: async <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
    (await request<T>('PUT', path, { ...options, body })).data,

  patch: async <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'body'>) =>
    (await request<T>('PATCH', path, { ...options, body })).data,

  delete: async <T>(path: string, options?: Omit<RequestOptions, 'body' | 'formData'>) =>
    (await request<T>('DELETE', path, options)).data,

  /** Gửi multipart/form-data (POST). */
  upload: async <T>(path: string, formData: FormData, options?: Omit<RequestOptions, 'body' | 'formData'>) =>
    (await request<T>('POST', path, { ...options, formData })).data,

  /** Gửi multipart/form-data (PUT) — VD cập nhật avatar. */
  uploadPut: async <T>(path: string, formData: FormData, options?: Omit<RequestOptions, 'body' | 'formData'>) =>
    (await request<T>('PUT', path, { ...options, formData })).data,
};

/** Tệp cần gửi kèm (khớp `PickedImage` của shared/form). */
export type UploadFile = { uri: string; name: string; mimeType: string };

/**
 * Tạo FormData cho upload: `fields` là trường thường, `files` lặp lại cùng key cho nhiều tệp
 * (VD key `images` cho upload hàng loạt).
 */
export async function createFormData(
  fields: Record<string, QueryValue>,
  files: Record<string, UploadFile | readonly UploadFile[]>,
): Promise<FormData> {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && value !== undefined) form.append(key, String(value));
  }
  for (const [key, entry] of Object.entries(files)) {
    const list: readonly UploadFile[] = Array.isArray(entry) ? entry : [entry as UploadFile];
    for (const file of list) {
      if (Platform.OS === 'web') {
        const blob = await (await fetch(file.uri)).blob();
        form.append(key, blob, file.name);
      } else {
        // Expo SDK 58 dùng `expo/fetch` (`convertFormDataAsync`) yêu cầu đối tượng có `.bytes()`,
        // đồng thời vẫn giữ `uri`/`name`/`type` để tương thích ngược nếu bật `EXPO_PUBLIC_USE_RN_FETCH`.
        let rawBytes: Uint8Array;
        try {
          const { File: ExpoFile } = await import('expo-file-system');
          rawBytes = await new ExpoFile(file.uri).bytes();
        } catch {
          throw new ApiError('6007', {
            serverMessage: 'Không thể đọc tệp ảnh trên thiết bị. Vui lòng chọn lại ảnh.',
          });
        }
        const nativePart = {
          uri: file.uri,
          name: file.name,
          type: file.mimeType,
          bytes: async () => rawBytes,
        };
        form.append(key, nativePart as unknown as Blob);
      }
    }
  }
  return form;
}
