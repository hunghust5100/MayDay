import type { InfiniteData } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { usePaginatedQuery } from '@/core/api';

import { notificationsApi } from '../api/notifications-api';
import type { Notification, NotificationPage } from '../types';

export const NOTIFICATIONS_QUERY_KEY = ['notifications', 'list'] as const;

export function useNotifications(enabled = true) {
  const query = usePaginatedQuery<Notification, { unread_count: number }>({
    queryKey: NOTIFICATIONS_QUERY_KEY,
    pageErrorFeedback: true,
    queryFn: notificationsApi.list,
    enabled,
  });

  return {
    ...query,
    unreadCount: query.firstPage?.unread_count ?? 0,
  };
}

function useInvalidateNotifications() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
}

export function useMarkNotificationRead() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: (id: number) => notificationsApi.markRead(id), onSuccess: invalidate });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateNotifications();
  return useMutation({
    mutationFn: async () => {
      const data = queryClient.getQueryData<InfiniteData<NotificationPage>>(NOTIFICATIONS_QUERY_KEY);
      const unreadIds = (data?.pages ?? [])
        .flatMap((page) => page.items)
        .filter((item) => item.is_read === 0)
        .map((item) => item.id);
      if (unreadIds.length === 0) return { updated_count: 0 };
      await Promise.all(unreadIds.map((id) => notificationsApi.markRead(id)));
      return { updated_count: unreadIds.length };
    },
    onSuccess: invalidate,
  });
}

export function useDeleteNotification() {
  const invalidate = useInvalidateNotifications();
  return useMutation({ mutationFn: (id: number) => notificationsApi.remove(id), onSuccess: invalidate });
}
