import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, Stethoscope } from 'lucide-react-native';
import { useContext, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { colors } from '@/shared/theme';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Spinner,
  StatusBadge,
  Text,
} from '@/shared/ui';
import { ScreenAboveTabBarContext } from '@/shared/ui/screen/Screen';
import { TabBarVisibilityContext } from '@/shared/ui/tab-bar/tab-bar-context';

import { useVisitQueuePage, type VisitQueueRow } from '../hooks/useVisitQueuePage';

type QueueKindFilter = 'all' | 'new' | 'follow_up';

export function VisitQueue({ enabled = true }: { enabled?: boolean }) {
  const router = useRouter();
  const aboveTabBar = useContext(ScreenAboveTabBarContext);
  const tabBarVisibility = useContext(TabBarVisibilityContext);
  const [page, setPage] = useState(1);
  const [kindFilter, setKindFilter] = useState<QueueKindFilter>('all');

  const query = useVisitQueuePage({}, { page, limit: 10, enabled });

  const filteredRows = useMemo(() => {
    if (kindFilter === 'all') return query.rows;
    return query.rows.filter((row) => row.visitKind === kindFilter);
  }, [kindFilter, query.rows]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (aboveTabBar && tabBarVisibility) {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      tabBarVisibility.reportScroll(contentOffset.y, contentSize.height, layoutMeasurement.height);
    }
  };

  if (query.isErrorOnly) {
    return (
      <ErrorState
        description={query.errorDescription}
        onRetry={() => void query.refetch()}
      />
    );
  }

  if (query.isInitialLoading) {
    return <Spinner fill className="py-12" />;
  }

  const renderItem = ({ item }: { item: VisitQueueRow }) => {
    const { record, visitKind, latestExamId, latestVisitNumber, onRetryExamCheck } = item;
    const id = String(record.medical_record_id);
    const closed = ['completed', 'cancelled'].includes(record.status);
    const patientName = record.patient_name || `Bệnh nhân #${record.patient_id}`;
    const typeLabel =
      record.record_type === 'MAN'
        ? 'Mạn tính'
        : record.record_type === 'CAP'
          ? 'Cấp tính'
          : 'Chưa phân loại';

    return (
      <Card
        padding="md"
        className="gap-3"
        onPress={() => router.push(`/doctor/patients/${record.patient_id}`)}
      >
        <View className="flex-row items-center gap-3">
          <Avatar name={patientName} size="sm" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text weight="semibold" numberOfLines={1}>
              {patientName}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              Hồ sơ #{id} · {typeLabel}
            </Text>
          </View>
          <StatusBadge status={record.status} />
        </View>

        <View className="flex-row flex-wrap items-center justify-between gap-2">
          {visitKind === 'loading' ? (
            <Badge label="Đang kiểm tra…" tone="neutral" dot={false} />
          ) : visitKind === 'unknown' ? (
            <Badge label="Chưa rõ lịch sử" tone="warning" dot={false} />
          ) : visitKind === 'new' ? (
            <Badge label="Khám mới" tone="info" dot={false} />
          ) : (
            <Badge
              label={latestVisitNumber ? `Tái khám · Lần ${latestVisitNumber}` : 'Tái khám'}
              tone="primary"
              dot={false}
            />
          )}

          <View className="flex-row items-center gap-2">
            <Button
              variant="soft"
              size="sm"
              title="Hồ sơ"
              onPress={() => router.push({ pathname: '/doctor/records/[id]', params: { id } })}
            />
            {visitKind === 'unknown' ? (
              <Button title="Thử lại" size="sm" variant="outline" onPress={onRetryExamCheck} />
            ) : latestExamId && !closed ? (
              <Button
                size="sm"
                title="Mở khám"
                onPress={() =>
                  router.push({
                    pathname: '/doctor/exams/consultation',
                    params: { examId: String(latestExamId) },
                  })
                }
              />
            ) : (
              <Button
                size="sm"
                variant={closed ? 'outline' : 'primary'}
                title={closed ? 'Lần khám' : visitKind === 'follow_up' ? 'Tái khám' : 'Khám mới'}
                onPress={() => router.push({ pathname: '/doctor/exams', params: { recordId: id } })}
              />
            )}
          </View>
        </View>
      </Card>
    );
  };

  return (
    <FlatList
      data={filteredRows}
      keyExtractor={(item) => String(item.record.medical_record_id)}
      renderItem={renderItem}
      ItemSeparatorComponent={() => <View className="h-2.5" />}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      onScroll={handleScroll}
      contentContainerClassName="grow pb-6"
      contentContainerStyle={
        aboveTabBar && tabBarVisibility
          ? { paddingBottom: tabBarVisibility.tabBarHeight + 16 }
          : undefined
      }
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          tintColor={colors.primary.DEFAULT}
          colors={[colors.primary.DEFAULT]}
        />
      }
      ListHeaderComponent={
        <View className="gap-2.5 pb-3">
          <SegmentedControl
            value={kindFilter}
            onChange={setKindFilter}
            options={[
              { value: 'all', label: 'Tất cả' },
              { value: 'new', label: 'Khám mới' },
              { value: 'follow_up', label: 'Tái khám' },
            ]}
          />
          {query.totalPages > 1 ? (
            <View className="flex-row items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={ChevronLeft}
                title="Trước"
                disabled={page <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              />
              <Text variant="caption" tone="muted">
                Trang {query.page} / {query.totalPages}
              </Text>
              <Button
                variant="outline"
                size="sm"
                rightIcon={ChevronRight}
                title="Sau"
                disabled={page >= query.totalPages}
                onPress={() => setPage((p) => Math.min(query.totalPages, p + 1))}
              />
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon={Stethoscope}
          title={
            kindFilter === 'all'
              ? 'Chưa có bệnh án nào'
              : 'Không có hồ sơ thuộc loại khám này ở trang hiện tại'
          }
        />
      }
    />
  );
}
