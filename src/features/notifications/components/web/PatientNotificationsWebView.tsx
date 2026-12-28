import {
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCheck,
  FlaskConical,
  Pill,
  Trash2,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useClientPagination } from '@/shared/hooks';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebDetailLayout,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { cn, formatDateTime, formatRelative, removeDiacritics } from '@/shared/utils';

import { getNotificationRoute } from '../notification-navigation';
import type { Notification, NotificationType } from '../../types';

const TYPE_META: Record<NotificationType, { label: string; icon: typeof Bell }> = {
  appointment: { label: 'Lịch khám', icon: CalendarClock },
  lab_result: { label: 'Xét nghiệm', icon: FlaskConical },
  prescription: { label: 'Đơn thuốc', icon: Pill },
  general: { label: 'Thông báo chung', icon: Bell },
};

export type PatientNotificationsWebViewProps = {
  roleGroup?: 'patient' | 'staff';
  items: readonly Notification[];
  total: number;
  unreadCount: number;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isRefetching: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  online: boolean;
  busy: boolean;
  markAllPending: boolean;
  deletePending: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
  onMarkAllRead: () => void;
  onOpenNotification: (notification: Notification) => void;
  onDeleteNotification: (id: number, onSuccess?: () => void) => void;
  onNavigateHome: () => void;
  onNavigateTarget: (route: NonNullable<ReturnType<typeof getNotificationRoute>>) => void;
};

/**
 * Hộp thư Thông báo Desktop Web cho Bệnh nhân:
 * - Lọc Tất cả / Chưa đọc + tìm kiếm, nút Đánh dấu tất cả đã đọc.
 * - Bố cục hộp thư 2 cột (danh sách rộng rãi + khung đọc chi tiết & điều hướng thẳng màn đích).
 */
export function PatientNotificationsWebView({
  roleGroup = 'patient',
  items,
  total,
  unreadCount,
  isLoading,
  isError,
  error,
  isRefetching,
  hasNextPage,
  isFetchingNextPage,
  online,
  busy,
  markAllPending,
  deletePending,
  onRetry,
  onLoadMore,
  onMarkAllRead,
  onOpenNotification,
  onDeleteNotification,
  onNavigateHome,
  onNavigateTarget,
}: PatientNotificationsWebViewProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Notification | null>(null);

  const filteredItems = useMemo(() => {
    const key = removeDiacritics(search.trim());
    return items.filter((item) => {
      if (filterMode === 'unread' && item.is_read !== 0) return false;
      if (!key) return true;
      return removeDiacritics(`${item.title} ${item.body}`).includes(key);
    });
  }, [filterMode, items, search]);

  const { pageItems, page, totalPages, setPage } = useClientPagination(filteredItems, 10);

  const selected = useMemo(
    () => pageItems.find((it) => it.id === selectedId) ?? pageItems[0] ?? null,
    [pageItems, selectedId],
  );

  const relatedRoute = selected ? getNotificationRoute(selected, roleGroup) : null;
  const hasFilters = filterMode !== 'all' || Boolean(search.trim());
  const homeBreadcrumb = roleGroup === 'staff' ? 'Tổng quan' : 'Trang chủ';

  const handleSelect = (item: Notification) => {
    setSelectedId(item.id);
    onOpenNotification(item);
  };

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1280px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: homeBreadcrumb, onPress: onNavigateHome },
              { label: 'Thông báo' },
            ]}
            title="Hộp thư thông báo"
            subtitle={
              roleGroup === 'patient'
                ? 'Theo dõi thông báo lịch tái khám, kết quả xét nghiệm và đơn thuốc mới nhất.'
                : undefined
            }
            badge={
              unreadCount > 0 ? (
                <Badge label={`${unreadCount} chưa đọc`} tone="primary" />
              ) : roleGroup === 'patient' && total > 0 ? (
                <Badge label={`${total} thông báo`} tone="neutral" />
              ) : undefined
            }
            actions={
              <Button
                title="Đánh dấu tất cả đã đọc"
                size="sm"
                variant="soft"
                leftIcon={CheckCheck}
                loading={markAllPending}
                disabled={!online || unreadCount === 0 || busy}
                onPress={onMarkAllRead}
              />
            }
          />

          <WebFilterBar
            searchValue={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            searchPlaceholder="Tìm theo tiêu đề hoặc nội dung thông báo…"
            showReset={hasFilters}
            onReset={() => {
              setFilterMode('all');
              setSearch('');
              setPage(1);
            }}
          >
            <WebFilterPill
              label="Tất cả"
              count={total || items.length}
              active={filterMode === 'all'}
              onPress={() => {
                setFilterMode('all');
                setPage(1);
              }}
            />
            <WebFilterPill
              label="Chưa đọc"
              count={unreadCount}
              active={filterMode === 'unread'}
              onPress={() => {
                setFilterMode('unread');
                setPage(1);
              }}
            />
          </WebFilterBar>

          {error && items.length > 0 ? (
            <Card padding="md" className="flex-row flex-wrap items-center justify-between gap-3 border-danger/35 bg-danger-soft/45">
              <Text className="text-[15px] text-danger">
                Chưa làm mới được hộp thư. {getErrorMessage(error)}
              </Text>
              <Button
                title="Thử làm mới"
                size="sm"
                variant="soft"
                loading={isRefetching}
                onPress={onRetry}
              />
            </Card>
          ) : null}

          {isLoading ? (
            <Card padding="lg" className="items-center py-14">
              <Spinner />
            </Card>
          ) : isError && items.length === 0 ? (
            <Card padding="lg">
              <ErrorState onRetry={onRetry} />
            </Card>
          ) : filteredItems.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={Bell}
                title={
                  hasFilters
                    ? 'Không có thông báo phù hợp'
                    : 'Chưa có thông báo'
                }
                description={
                  hasFilters
                    ? 'Thử chuyển về Tất cả hoặc xóa từ khóa tìm kiếm.'
                    : 'Thông báo về lịch khám, xét nghiệm và đơn thuốc sẽ xuất hiện tại đây.'
                }
                actionLabel={hasFilters ? 'Xem tất cả thông báo' : undefined}
                onAction={
                  hasFilters
                    ? () => {
                        setFilterMode('all');
                        setSearch('');
                      }
                    : undefined
                }
              />
            </Card>
          ) : (
            <WebDetailLayout
              asideWidth={420}
              asidePosition="right"
              main={
                <View className="gap-3">
                  {pageItems.map((item) => {
                    const meta = TYPE_META[item.type] ?? TYPE_META.general;
                    const unread = item.is_read === 0;
                    const isSelected = selected?.id === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => handleSelect(item)}
                        className={cn(
                          'min-h-[82px] flex-row items-start gap-3.5 rounded-card border p-4',
                          isSelected
                            ? 'border-primary bg-primary-soft/45'
                            : unread
                              ? 'border-primary/35 bg-primary-soft/20 hover:border-primary/50'
                              : 'border-border bg-surface hover:border-primary/35',
                        )}
                      >
                        {item.avatar ? (
                          <Avatar name={item.title} uri={item.avatar} size="md" className="shrink-0" />
                        ) : (
                          <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft">
                            <Icon as={meta.icon} size={20} color="primary-strong" />
                          </View>
                        )}

                        <View className="min-w-0 flex-1 gap-1">
                          <View className="flex-row items-start justify-between gap-2">
                            <View className="min-w-0 flex-1 flex-row items-center gap-2">
                              {unread ? (
                                <View className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                              ) : null}
                              <Text
                                weight={unread ? 'bold' : 'semibold'}
                                className="min-w-0 flex-1 text-[15.5px] leading-[22px] text-text"
                                numberOfLines={2}
                              >
                                {item.title}
                              </Text>
                            </View>
                            <Text className="shrink-0 text-[13.5px] text-muted">
                              {formatRelative(item.created_at)}
                            </Text>
                          </View>

                          <Text className="text-[15px] leading-[22px] text-muted" numberOfLines={2}>
                            {item.body}
                          </Text>

                          <View className="mt-1 flex-row items-center justify-between">
                            <WebStatusPill
                              label={meta.label}
                              tone={unread ? 'primary' : 'neutral'}
                            />
                            {online ? (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`Xóa thông báo ${item.title}`}
                                hitSlop={8}
                                onPress={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget(item);
                                }}
                                className="rounded-md p-1.5 hover:bg-danger-soft/70 active:opacity-75"
                              >
                                <Icon as={Trash2} size={15} color="muted" />
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}

                  {(totalPages > 1 || hasNextPage) ? (
                    <View className="flex-row flex-wrap items-center justify-between gap-3 pt-2">
                      {totalPages > 1 ? (
                        <View className="flex-row items-center gap-1.5">
                          <Button
                            title="Trước"
                            size="sm"
                            variant="outline"
                            disabled={page <= 1}
                            onPress={() => setPage(page - 1)}
                          />
                          <Text variant="caption" tone="muted" className="px-2">
                            Trang {page} / {totalPages}
                          </Text>
                          <Button
                            title="Sau"
                            size="sm"
                            variant="outline"
                            disabled={page >= totalPages}
                            onPress={() => setPage(page + 1)}
                          />
                        </View>
                      ) : <View />}
                      {hasNextPage ? (
                        <Button
                          title="Tải thêm dữ liệu"
                          size="sm"
                          variant="soft"
                          loading={isFetchingNextPage}
                          onPress={onLoadMore}
                        />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              }
              aside={
                selected ? (
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center justify-between gap-2">
                      <WebStatusPill
                        label={(TYPE_META[selected.type] ?? TYPE_META.general).label}
                        tone={selected.is_read === 0 ? 'primary' : 'neutral'}
                        size="md"
                      />
                      <Text className="text-[14px] text-muted">
                        {formatDateTime(selected.created_at)}
                      </Text>
                    </View>

                    <Text variant="h2">{selected.title}</Text>
                    <Divider />
                    <Text className="text-[15.5px] leading-[25px] text-text">
                      {selected.body}
                    </Text>

                    <View className="gap-2.5 pt-2">
                      {relatedRoute ? (
                        <Button
                          title={
                            relatedRoute === '/patient/follow-up'
                              ? 'Xem dặn dò & lịch tái khám'
                              : selected.type === 'prescription'
                                ? 'Xem đơn thuốc'
                                : 'Xem xét nghiệm'
                          }
                          rightIcon={ArrowRight}
                          fullWidth
                          onPress={() => onNavigateTarget(relatedRoute)}
                        />
                      ) : null}

                      {online ? (
                        <Button
                          title="Xóa thông báo"
                          variant="danger-soft"
                          leftIcon={Trash2}
                          fullWidth
                          disabled={deletePending}
                          onPress={() => setDeleteTarget(selected)}
                        />
                      ) : null}
                    </View>
                  </Card>
                ) : null
              }
            />
          )}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={deleteTarget !== null}
        icon={Trash2}
        destructive
        title="Xóa thông báo?"
        description="Thông báo này sẽ được xóa khỏi hộp thư của bạn."
        confirmLabel="Xóa thông báo"
        loading={deletePending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          onDeleteNotification(deleteTarget.id, () => setDeleteTarget(null));
        }}
      />
    </View>
  );
}
