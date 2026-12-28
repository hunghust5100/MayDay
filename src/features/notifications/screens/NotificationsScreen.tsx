import { useRouter } from 'expo-router';
import { Bell, CheckCheck, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { getRoleGroup, isPatientUser, useSession } from '@/core/auth';
import { useOnline } from '@/core/providers';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import {
  BottomSheet,
  Button,
  ConfirmDialog,
  IconButton,
  PaginatedList,
  Screen,
  ScreenTitle,
  SegmentedControl,
  Text,
  toast,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { getNotificationRoute } from '../components/notification-navigation';
import { NotificationCard } from '../components/NotificationCard';
import { usePushNotifications } from '../components/PushNotifications';
import { PatientNotificationsWebView } from '../components/web/PatientNotificationsWebView';
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../hooks/useNotifications';
import type { Notification } from '../types';

export function NotificationsScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const lazyEnabled = useLazyTabEnabled();
  const router = useRouter();
  const auth = useSession();
  const query = useNotifications(isDesktopWeb || lazyEnabled);
  const online = useOnline();
  const push = usePushNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const remove = useDeleteNotification();
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [deleteTarget, setDeleteTarget] = useState<Notification | null>(null);
  const [opened, setOpened] = useState<Notification | null>(null);
  const busy = markRead.isPending || markAllRead.isPending || remove.isPending;

  const roleGroup =
    auth.status === 'signedIn' ? getRoleGroup(auth.user.role_id, auth.user.role_name) : 'patient';

  const relatedRoute =
    opened && auth.status === 'signedIn' ? getNotificationRoute(opened, roleGroup) : null;

  const visibleItems = useMemo(
    () => (filterMode === 'unread' ? query.items.filter((it) => it.is_read === 0) : query.items),
    [filterMode, query.items],
  );

  const openNotification = (notification: Notification) => {
    if (auth.status !== 'signedIn') return;
    setOpened(notification);
    if (online && !markAllRead.isPending && notification.is_read !== 1) markRead.mutate(notification.id);
  };

  if (isDesktopWeb && auth.status === 'signedIn' && (isPatientUser(auth.user) || roleGroup === 'staff')) {
    return (
      <PatientNotificationsWebView
        roleGroup={roleGroup === 'staff' ? 'staff' : 'patient'}
        items={query.items}
        total={query.total}
        unreadCount={query.unreadCount}
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isRefetching={query.isRefetching}
        hasNextPage={Boolean(query.listProps.hasNextPage)}
        isFetchingNextPage={Boolean(query.listProps.isFetchingNextPage)}
        online={online}
        busy={busy}
        markAllPending={markAllRead.isPending}
        deletePending={remove.isPending}
        onRetry={() => void query.refetch()}
        onLoadMore={() => void query.listProps.fetchNextPage()}
        onMarkAllRead={() =>
          markAllRead.mutate(undefined, {
            onSuccess: () => toast.success('Đã đánh dấu tất cả là đã đọc.', undefined, 'fade'),
          })
        }
        onOpenNotification={(notification) => {
          if (online && !markAllRead.isPending && notification.is_read !== 1) {
            markRead.mutate(notification.id);
          }
        }}
        onDeleteNotification={(id, onDone) => {
          remove.mutate(id, {
            onSuccess: () => {
              onDone?.();
              toast.success('Đã xóa thông báo.', undefined, 'fade');
            },
          });
        }}
        onNavigateHome={() => router.navigate(roleGroup === 'staff' ? '/doctor' : '/patient')}
        onNavigateTarget={(route) => router.push(route)}
      />
    );
  }

  return (
    <Screen
      scroll={false}
      header={
        <ScreenTitle
          title="Thông báo"
          right={
            <IconButton
              icon={CheckCheck}
              variant="soft"
              accessibilityLabel="Đánh dấu tất cả đã đọc"
              disabled={!online || !query.isSuccess || query.unreadCount === 0 || busy}
              onPress={() =>
                markAllRead.mutate(undefined, {
                  onSuccess: () => toast.success('Đã đánh dấu tất cả là đã đọc.', undefined, 'fade'),
                })
              }
            />
          }
        />
      }
    >
      <View className="gap-2.5 pb-3">
        <SegmentedControl
          value={filterMode}
          onChange={setFilterMode}
          options={[
            { value: 'all', label: query.data ? `Tất cả (${query.total})` : 'Tất cả' },
            {
              value: 'unread',
              label: query.data ? `Chưa đọc (${query.unreadCount})` : 'Chưa đọc',
            },
          ]}
        />
        {push.status === 'enabled' && (
          <Text variant="caption" tone="success">
            Thông báo thiết bị đang bật
          </Text>
        )}
        {online && (push.status === 'ready' || push.status === 'denied' || push.status === 'error') && (
          <Button
            title={
              push.status === 'denied'
                ? 'Mở cài đặt thông báo'
                : push.status === 'error'
                  ? 'Thử bật thông báo lại'
                  : 'Bật thông báo trên thiết bị'
            }
            className="self-start"
            size="sm"
            variant="soft"
            onPress={push.enable}
          />
        )}
      </View>

      <PaginatedList
        {...query.listProps}
        data={visibleItems}
        padded={false}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <NotificationCard notification={item} onPress={() => openNotification(item)} />
        )}
        emptyIcon={Bell}
        emptyTitle={filterMode === 'unread' ? 'Không có thông báo chưa đọc' : 'Chưa có thông báo'}
      />

      {query.error && query.items.length > 0 && !query.isFetchNextPageError && (
        <View className="gap-2 py-2">
          <Text tone="danger" variant="caption">
            Chưa làm mới được hộp thư. {getErrorMessage(query.error)}
          </Text>
          <Button
            title="Thử làm mới"
            size="sm"
            variant="soft"
            loading={query.isRefetching}
            onPress={() => query.refetch()}
          />
        </View>
      )}

      <BottomSheet
        visible={opened !== null}
        onClose={() => setOpened(null)}
        title="Chi tiết thông báo"
        footer={
          opened ? (
            <View className="flex-row items-stretch gap-2">
              {online ? (
                <Button
                  title="Xóa"
                  size="sm"
                  variant="danger-soft"
                  leftIcon={Trash2}
                  className={relatedRoute ? 'min-w-0 flex-1 self-stretch' : 'w-full'}
                  onPress={() => {
                    const target = opened;
                    setOpened(null);
                    setDeleteTarget(target);
                  }}
                />
              ) : null}
              {relatedRoute ? (
                <Button
                  title={
                    relatedRoute === '/patient/follow-up'
                      ? 'Xem tái khám'
                      : opened.type === 'prescription'
                        ? 'Xem đơn thuốc'
                        : 'Xem xét nghiệm'
                  }
                  size="sm"
                  className="min-w-0 flex-1 self-stretch"
                  onPress={() => {
                    setOpened(null);
                    router.push(relatedRoute);
                  }}
                />
              ) : null}
            </View>
          ) : undefined
        }
      >
        {opened ? (
          <ScrollView className="shrink" contentContainerClassName="gap-2.5 pb-2">
            <Text variant="caption" tone="muted">
              {formatDateTime(opened.created_at)}
            </Text>
            <Text variant="h3">{opened.title}</Text>
            <Text>{opened.body}</Text>
          </ScrollView>
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        visible={deleteTarget !== null}
        icon={Trash2}
        destructive
        title="Xóa thông báo?"
        description="Thông báo sẽ được xóa khỏi hộp thư."
        confirmLabel="Xóa"
        loading={remove.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          remove.mutate(deleteTarget.id, {
            onSuccess: () => {
              setDeleteTarget(null);
              toast.success('Đã xóa thông báo.', undefined, 'fade');
            },
          });
        }}
      />
    </Screen>
  );
}
