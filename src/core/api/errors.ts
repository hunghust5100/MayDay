import { RESPONSE_MESSAGES } from './response-codes';

/** Mã lỗi phía client (không có trong bảng mã của server). */
export type ClientErrorCode = 'NETWORK' | 'TIMEOUT' | 'BAD_RESPONSE';

const CLIENT_MESSAGES: Record<ClientErrorCode, string> = {
  NETWORK: 'Không kết nối được máy chủ. Vui lòng kiểm tra mạng.',
  TIMEOUT: 'Máy chủ phản hồi quá lâu. Vui lòng thử lại.',
  BAD_RESPONSE: 'Phản hồi từ máy chủ không hợp lệ.',
};

const GENERIC_SERVER_MESSAGES = new Set([
  'OK',
  'An unexpected error occurred',
  'Request contains invalid fields',
  'Authentication is required',
  'Access is denied',
  'Resource was not found',
  'Request conflicts with the current resource state',
  'Too many requests',
  'Invalid username/phone number or password',
  'Verification failed or expired',
  'File exceeds the allowed size',
  'Media type is not supported',
  'Service is temporarily unavailable',
]);

function resolveErrorMessage(code: string, serverMessage?: string): string {
  const clientMsg = CLIENT_MESSAGES[code as ClientErrorCode];
  if (clientMsg) return clientMsg;

  const trimmed = serverMessage?.trim();
  if (code !== '1012' && trimmed && !GENERIC_SERVER_MESSAGES.has(trimmed)) {
    return trimmed;
  }

  return RESPONSE_MESSAGES[code] ?? 'Đã có lỗi xảy ra.';
}

/** Lỗi thống nhất của mọi lời gọi API. */
export class ApiError extends Error {
  /** Mã phản hồi của server (`1001`, `1005`...) hoặc mã lỗi client. */
  readonly code: string;
  /** Message gốc từ server (tiếng Việt nghiệp vụ hoặc tiếng Anh kỹ thuật để log). */
  readonly serverMessage?: string;
  readonly httpStatus?: number;
  /** Lỗi từng trường từ `data.errors[] = { field, reason }` (code `1001`). */
  readonly fieldErrors?: Record<string, string>;

  constructor(
    code: string,
    options: { serverMessage?: string; httpStatus?: number; fieldErrors?: Record<string, string> } = {},
  ) {
    super(resolveErrorMessage(code, options.serverMessage));
    this.name = 'ApiError';
    this.code = code;
    this.serverMessage = options.serverMessage;
    this.httpStatus = options.httpStatus;
    this.fieldErrors = options.fieldErrors;
  }

  /** Lỗi mạng/timeout — nên cho phép thử lại. */
  get isNetworkError() {
    return this.code === 'NETWORK' || this.code === 'TIMEOUT';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Thông báo tiếng Việt cho mọi loại lỗi — dùng cho toast/ErrorState. */
export function getErrorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  return 'Đã có lỗi xảy ra. Vui lòng thử lại.';
}
