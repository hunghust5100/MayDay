import { api } from '@/core/api';

import type { FcmToken, Notification, NotificationMetadata, RegisterTokenRequest } from '../types';

type RawNotification = Omit<Notification, 'is_read'> & { is_read: boolean | 0 | 1 };

function normalizeNotification(raw: RawNotification): Notification {
  const ref = raw.reference_id;
  const parsedRef =
    ref === undefined || ref === null || ref === ''
      ? null
      : Number.isFinite(Number(ref))
        ? Number(ref)
        : String(ref);
  return {
    ...raw,
    reference_id: parsedRef,
    is_read: raw.is_read === true || raw.is_read === 1 ? 1 : 0,
  };
}

export const notificationsApi = {
  list: async ({ signal, ...query }: { page: number; limit: number; signal?: AbortSignal }) => {
    const page = await api.getPage<RawNotification, Partial<NotificationMetadata>>(
      '/notifications',
      { query: { page: query.page, page_size: query.limit }, signal },
    );
    const items = page.items.map(normalizeNotification);
    const unread_count =
      Number.isInteger(page.unread_count) && (page.unread_count ?? 0) >= 0
        ? (page.unread_count as number)
        : items.filter((n) => n.is_read === 0).length;
    return { ...page, items, unread_count };
  },
  markRead: async (id: number) =>
    normalizeNotification(
      await api.put<RawNotification>(`/notifications/${id}/read`),
    ),
  remove: (id: number) => api.delete<Record<string, never>>(`/notifications/${id}`),
  /** Chỉ gọi khi hạ tầng native đã cung cấp FCM token thật; không dùng Expo push token thay thế. */
  registerToken: (body: RegisterTokenRequest) => api.post<FcmToken>('/notifications/token', body),
};
