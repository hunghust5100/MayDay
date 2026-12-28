import { CancelledError, onlineManager } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { session } from '@/core/auth';
import { env } from '@/core/config';
import { canAttemptNetworkRequest, markOnline } from '@/core/providers/connectivity';
import { toast } from '@/shared/ui';

import { ApiError } from './errors';
import { SESSION_EXPIRED_CODES, SUCCESS_CODES } from './response-codes';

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
let refreshingPromise: Promise<string | null> | null = null;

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

async function tryRefreshAccessToken(failedToken: string): Promise<string | null> {
  const rt = session.getRefreshToken?.();
  if (!rt || typeof session.updateTokens !== 'function') return null;
  if (refreshingPromise) return refreshingPromise;

  refreshingPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.apiTimeout);
    try {
      const response = await fetch(buildUrl('/auth/refresh-token'), {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: rt }),
        signal: controller.signal,
      });
      const json = (await response.json()) as BaseResponse<{
        access_token?: string;
        refresh_token?: string;
        token?: string;
      }>;
      const nextAccess = json?.data?.access_token ?? json?.data?.token;
      if (!response.ok || !json || !SUCCESS_CODES.has(json.code) || !nextAccess) return null;
      if (session.getToken() !== failedToken) return null;
      await session.updateTokens(nextAccess, json.data?.refresh_token ?? rt);
      return nextAccess;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      refreshingPromise = null;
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

function extractFieldErrors(data: unknown): Record<string, string> | undefined {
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
      const cleanReason = reason.trim();
      out[field.trim()] = FIELD_REASON_MESSAGES[cleanReason] ?? cleanReason;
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
    throw new ApiError(timedOut ? 'TIMEOUT' : 'NETWORK');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  let json: BaseResponse<T>;
  try {
    json = (await response.json()) as BaseResponse<T>;
  } catch {
    throw new ApiError(response.ok ? 'BAD_RESPONSE' : '9901', { httpStatus: response.status });
  }
  if (!logoutToken && token && token !== session.getToken()) throw new CancelledError({ silent: true });
  if (!json || typeof json.code !== 'string') throw new ApiError('BAD_RESPONSE', { httpStatus: response.status });

  if (!response.ok || !SUCCESS_CODES.has(json.code)) {
    const isAuthExpired =
      !logoutToken &&
      auth &&
      token &&
      path !== '/auth/refresh-token' &&
      (SESSION_EXPIRED_CODES.has(json.code) || response.status === 401);

    if (canRetryRefresh && isAuthExpired && token) {
      const refreshed = await tryRefreshAccessToken(token);
      if (refreshed) return request<T>(method, path, options, false);
    }

    const error = new ApiError(json.code, {
      serverMessage: json.message,
      httpStatus: response.status,
      fieldErrors: extractFieldErrors(json.data),
    });
    if (
      !logoutToken &&
      token &&
      token === session.getToken() &&
      (SESSION_EXPIRED_CODES.has(json.code) || response.status === 401)
    ) {
      await handleSessionExpired(error);
    }
    throw error;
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
        // React Native nhận object { uri, name, type } thay cho Blob.
        form.append(key, { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
      }
    }
  }
  return form;
}
