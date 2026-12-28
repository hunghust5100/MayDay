import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  FlaskConical,
  Images,
  Pill,
  Stethoscope,
  UserPlus,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import {
  useDoctorRecordStats,
  useVisitQueuePage,
  type VisitQueueRow,
} from '@/features/patients/hooks/useVisitQueuePage';
import { shadowStyle } from '@/shared/theme';
import {
  Button,
  Icon,
  IconTile,
  StatCard,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebFilterPill,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
  type IconTileTone,
  type WebTableColumn,
} from '@/shared/ui';

type QuickActionItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  tone: IconTileTone;
  onPress: () => void;
};

type QueueKindFilter = 'all' | 'new' | 'follow_up';

export type DoctorHomeWebViewProps = {
  doctorName: string;
  canCreatePatient: boolean;
  onNavigatePatients: () => void;
  onNavigateNewPatient: () => void;
  onNavigateRecords: (status?: string) => void;
  onNavigateExams: (recordId?: number) => void;
  onOpenConsultation: (examId: number) => void;
  onOpenRecord: (recordId: number) => void;
  onOpenPatient: (patientId: number) => void;
  onNavigatePrescriptions: () => void;
  onNavigateLabs: () => void;
  onNavigateMedia: () => void;
};

/** Tổng quan Bác sĩ Desktop Web: 4 KPI thực từ /medical-records + Hàng chờ Khám mới / Tái khám + Lối tắt gọn. */
export function DoctorHomeWebView({
  doctorName,
  canCreatePatient,
  onNavigatePatients,
  onNavigateNewPatient,
  onNavigateRecords,
  onNavigateExams,
  onOpenConsultation,
  onOpenRecord,
  onOpenPatient,
  onNavigatePrescriptions,
  onNavigateLabs,
  onNavigateMedia,
}: DoctorHomeWebViewProps) {
  const [kindFilter, setKindFilter] = useState<QueueKindFilter>('all');
  const [page, setPage] = useState(1);

  const statsQuery = useDoctorRecordStats(true);
  const queueQuery = useVisitQueuePage({}, { page, limit: 10, enabled: true });

  const visibleRows = useMemo(() => {
    if (kindFilter === 'all') return queueQuery.rows;
    return queueQuery.rows.filter((r) => r.visitKind === kindFilter);
  }, [kindFilter, queueQuery.rows]);

  const quickActions = useMemo<readonly QuickActionItem[]>(
    () => [
      {
        key: 'patients',
        label: 'Danh sách bệnh nhân',
        icon: UsersRound,
        tone: 'teal',
        onPress: onNavigatePatients,
      },
      ...(canCreatePatient
        ? [
            {
              key: 'new-patient',
              label: 'Thêm bệnh nhân',
              icon: UserPlus,
              tone: 'indigo' as IconTileTone,
              onPress: onNavigateNewPatient,
            },
          ]
        : []),
      {
        key: 'records',
        label: 'Hồ sơ bệnh án',
        icon: ClipboardList,
        tone: 'amber',
        onPress: () => onNavigateRecords('all'),
      },
      {
        key: 'exams',
        label: 'Các lần khám',
        icon: Stethoscope,
        tone: 'teal',
        onPress: () => onNavigateExams(),
      },
      {
        key: 'rx',
        label: 'Kê đơn thuốc',
        icon: Pill,
        tone: 'rose',
        onPress: onNavigatePrescriptions,
      },
      {
        key: 'labs',
        label: 'Xét nghiệm',
        icon: FlaskConical,
        tone: 'indigo',
        onPress: onNavigateLabs,
      },
      {
        key: 'media',
        label: 'Kho ảnh',
        icon: Images,
        tone: 'amber',
        onPress: onNavigateMedia,
      },
    ],
    [
      canCreatePatient,
      onNavigateExams,
      onNavigateLabs,
      onNavigateMedia,
      onNavigateNewPatient,
      onNavigatePatients,
      onNavigatePrescriptions,
      onNavigateRecords,
    ],
  );

  const columns = useMemo<readonly WebTableColumn<VisitQueueRow>[]>(
    () => [
      {
        key: 'patient',
        header: 'Bệnh nhân',
        flex: 1.5,
        minWidth: 165,
        render: ({ record }) => (
          <View className="w-full min-w-0 flex-row items-center gap-2">
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft">
              <Icon as={UserRound} size={15} color="primary-strong" />
            </View>
            <View className="min-w-0 flex-1">
              <Text variant="caption" weight="semibold" numberOfLines={1}>
                {record.patient_name || `Bệnh nhân #${record.patient_id}`}
              </Text>
              <Text variant="tiny" tone="muted" numberOfLines={1}>
                Hồ sơ #{record.medical_record_id} ·{' '}
                {record.record_type === 'MAN'
                  ? 'Mạn tính'
                  : record.record_type === 'CAP'
                    ? 'Cấp tính'
                    : 'Chưa rõ'}
              </Text>
            </View>
          </View>
        ),
      },
      {
        key: 'kind',
        header: 'Loại khám',
        width: 112,
        render: ({ visitKind, latestVisitNumber }) =>
          visitKind === 'loading' ? (
            <WebStatusPill label="Đang tải…" tone="neutral" />
          ) : visitKind === 'unknown' ? (
            <WebStatusPill label="Chưa rõ" tone="neutral" />
          ) : visitKind === 'new' ? (
            <WebStatusPill label="Khám mới" tone="info" />
          ) : (
            <WebStatusPill
              label={latestVisitNumber ? `Tái khám · L${latestVisitNumber}` : 'Tái khám'}
              tone="primary"
            />
          ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 120,
        render: ({ record }) => <WebRecordStatusPill status={record.status} />,
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 170,
        align: 'right',
        render: ({ record, visitKind, latestExamId, onRetryExamCheck }) => {
          const closed = ['completed', 'cancelled'].includes(record.status);
          return (
            <View className="flex-row items-center justify-end gap-1.5">
              {visitKind === 'unknown' ? (
                <Button
                  title="Thử lại"
                  size="sm"
                  variant="outline"
                  onPress={(e) => {
                    e.stopPropagation();
                    onRetryExamCheck();
                  }}
                  className="min-h-[30px] px-2.5"
                />
              ) : latestExamId && !closed ? (
                <Button
                  title="Mở khám"
                  size="sm"
                  onPress={(e) => {
                    e.stopPropagation();
                    onOpenConsultation(latestExamId);
                  }}
                  className="min-h-[30px] px-2.5"
                />
              ) : (
                <Button
                  title={closed ? 'Lần khám' : visitKind === 'follow_up' ? 'Tái khám' : 'Khám mới'}
                  size="sm"
                  variant={closed ? 'soft' : 'primary'}
                  onPress={(e) => {
                    e.stopPropagation();
                    onNavigateExams(record.medical_record_id);
                  }}
                  className="min-h-[30px] px-2.5"
                />
              )}
              <Button
                title="Hồ sơ"
                size="sm"
                variant="soft"
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenRecord(record.medical_record_id);
                }}
                className="min-h-[30px] px-2.5"
              />
            </View>
          );
        },
      },
    ],
    [onNavigateExams, onOpenConsultation, onOpenRecord],
  );

  const statValue = (n: number | undefined) => (n === undefined ? '–' : n);

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-6">
          <WebPageHeader
            title={doctorName ? `Xin chào, ${doctorName}` : 'Tổng quan'}
            actions={
              <>
                <Button
                  title="Danh sách bệnh nhân"
                  variant="outline"
                  size="sm"
                  leftIcon={UsersRound}
                  onPress={onNavigatePatients}
                />
                {canCreatePatient ? (
                  <Button
                    title="Thêm bệnh nhân"
                    size="sm"
                    leftIcon={UserPlus}
                    onPress={onNavigateNewPatient}
                  />
                ) : null}
              </>
            }
          />

          <View className="flex-row gap-4">
            {(
              [
                {
                  label: 'Chờ tiếp nhận',
                  value: statsQuery.data?.pending,
                  icon: Clock,
                  tone: 'amber',
                  onPress: () => onNavigateRecords('pending'),
                },
                {
                  label: 'Đang khám',
                  value: statsQuery.data?.in_progress,
                  icon: Stethoscope,
                  tone: 'teal',
                  onPress: () => onNavigateRecords('in_progress'),
                },
                {
                  label: 'Đã hoàn tất',
                  value: statsQuery.data?.completed,
                  icon: CheckCircle2,
                  tone: 'indigo',
                  onPress: () => onNavigateRecords('completed'),
                },
                {
                  label: 'Tổng bệnh án',
                  value: statsQuery.data?.total,
                  icon: ClipboardList,
                  tone: 'rose',
                  onPress: () => onNavigateRecords('all'),
                },
              ] as const
            ).map((stat) => (
              <View key={stat.label} className="min-w-0 flex-1">
                <StatCard
                  label={stat.label}
                  value={statValue(stat.value)}
                  icon={stat.icon}
                  tone={stat.tone}
                  onPress={stat.onPress}
                  className="h-full hover:border-primary/40"
                />
              </View>
            ))}
          </View>

          <WebDetailLayout
            asideWidth={310}
            stickyAside={false}
            main={
              <View className="gap-3">
                <View className="flex-row flex-wrap items-center justify-between gap-2">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text variant="h2">Hàng chờ khám</Text>
                    <WebFilterPill
                      label="Tất cả"
                      active={kindFilter === 'all'}
                      onPress={() => setKindFilter('all')}
                    />
                    <WebFilterPill
                      label="Khám mới"
                      active={kindFilter === 'new'}
                      onPress={() => setKindFilter('new')}
                    />
                    <WebFilterPill
                      label="Tái khám"
                      active={kindFilter === 'follow_up'}
                      onPress={() => setKindFilter('follow_up')}
                    />
                  </View>
                  <Button
                    title="Xem tất cả"
                    variant="ghost"
                    size="sm"
                    rightIcon={ArrowRight}
                    onPress={onNavigatePatients}
                  />
                </View>

                <WebDataTable
                  columns={columns}
                  data={visibleRows}
                  keyExtractor={(item) => String(item.record.medical_record_id)}
                  onRowPress={({ record }) => onOpenPatient(record.patient_id)}
                  loading={queueQuery.isInitialLoading}
                  skeletonRows={6}
                  error={queueQuery.isErrorOnly}
                  errorDescription={queueQuery.errorDescription}
                  onRetry={() => void queueQuery.refetch()}
                  emptyIcon={Stethoscope}
                  emptyTitle={
                    kindFilter === 'all'
                      ? 'Chưa có bệnh án nào'
                      : 'Không có hồ sơ thuộc loại khám này ở trang hiện tại'
                  }
                  pagination={{
                    page: queueQuery.page,
                    totalPages: queueQuery.totalPages,
                    pageSize: queueQuery.pageSize,
                    onPageChange: setPage,
                  }}
                  totalCount={queueQuery.total}
                  minTableWidth={600}
                />
              </View>
            }
            aside={
              <View className="gap-3">
                <Text variant="h2">Lối tắt</Text>
                <View className="gap-2.5">
                  {quickActions.map((action) => (
                    <Pressable
                      key={action.key}
                      accessibilityRole="button"
                      accessibilityLabel={action.label}
                      onPress={action.onPress}
                      className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-3.5 hover:border-primary/45 hover:bg-primary-soft/15 active:opacity-85"
                      style={shadowStyle.card}
                    >
                      <IconTile icon={action.icon} tone={action.tone} size="sm" />
                      <Text variant="caption" weight="semibold" className="min-w-0 flex-1">
                        {action.label}
                      </Text>
                      <Icon as={ChevronRight} size={17} color="subtle" />
                    </Pressable>
                  ))}
                </View>
              </View>
            }
          />
        </View>
      </ScrollView>
    </View>
  );
}
