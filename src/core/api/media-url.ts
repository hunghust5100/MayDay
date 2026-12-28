import { Platform } from 'react-native';

import { env } from '@/core/config';

const DEFAULT_UPSTREAM_ORIGIN = 'http://160.191.46.107:8090';

function getUpstreamOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL || DEFAULT_UPSTREAM_ORIGIN;
  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_UPSTREAM_ORIGIN;
  }
}

function shouldProxyHttpMediaOnWeb(): boolean {
  if (Platform.OS !== 'web') return false;
  if (env.apiUrl.startsWith('/')) return true;
  if (typeof window !== 'undefined' && window.location?.protocol === 'https:') return true;
  return false;
}

function isPresignedUrl(url: string): boolean {
  return /[?&](X-Amz-Signature|Signature|GoogleAccessId|AWSAccessKeyId)=/i.test(url);
}

/**
 * Chuẩn hóa URL ảnh từ Backend / MinIO:
 * - Native (Android/iOS): giữ nguyên URL tuyệt đối (hoặc ghép origin nếu là đường dẫn tương đối).
 * - Web HTTPS / Vercel proxy: tự định tuyến URL `http://` (MinIO `:9000` hoặc API `:8090`)
 *   qua `/api/media?url=...` để tránh trình duyệt chặn Mixed Content / lỗi SSL.
 */
export function resolveMediaUrl(
  uri: string | null | undefined,
  options?: { cacheBust?: string | number },
): string | null {
  const trimmed = uri?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return trimmed;

  if (trimmed.startsWith('/api/media')) {
    if (!options?.cacheBust) return trimmed;
    const sep = trimmed.includes('?') ? '&' : '?';
    return `${trimmed}${sep}_v=${encodeURIComponent(String(options.cacheBust))}`;
  }

  let absolute = trimmed;
  if (trimmed.startsWith('/')) {
    absolute = `${getUpstreamOrigin()}${trimmed}`;
  }

  if (Platform.OS === 'web' && shouldProxyHttpMediaOnWeb() && absolute.startsWith('http://')) {
    const base = `/api/media?url=${encodeURIComponent(absolute)}`;
    return options?.cacheBust
      ? `${base}&_v=${encodeURIComponent(String(options.cacheBust))}`
      : base;
  }

  if (options?.cacheBust && !isPresignedUrl(absolute)) {
    const sep = absolute.includes('?') ? '&' : '?';
    return `${absolute}${sep}_v=${encodeURIComponent(String(options.cacheBust))}`;
  }

  return absolute;
}
