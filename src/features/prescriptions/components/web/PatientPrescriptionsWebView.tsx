import { AlertTriangle, CalendarClock, Pill, Stethoscope } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { RecordSelector } from '@/features/medical-records';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
  WEB_PAGE_PADDING,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, formatDate, formatDateTime, toApiDate } from '@/shared/utils';

import { useStopInstructions } from '../../hooks/usePrescriptions';
import type { Prescription, PrescriptionItem } from '../../types';

export type PatientPrescriptionsWebViewProps = {
  recordId: number | null;
  initialRecordId?: number | null;
  onSelectRecord: (id: number) => void;
  prescriptions: readonly Prescription[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onNavigateHome: () => void;
  onNavigateFollowUp: (recordId?: number | null) => void;
};

/**
 * Đơn thuốc Desktop Web cho Bệnh nhân:
 * - Bố cục Master-Detail 2 cột: trái danh sách đơn, phải chi tiết bảng liều dùng & thuốc cần ngưng.
 * - Cỡ chữ thân bài >= 15px dễ đọc cho bệnh nhân lớn tuổi.
 */
export function PatientPrescriptionsWebView({
  recordId,
  initialRecordId,
  onSelectRecord,
  prescriptions,
  isLoading,
  isError,
  onRetry,
  onNavigateHome,
  onNavigateFollowUp,
}: PatientPrescriptionsWebViewProps) {
  const [selectedRxId, setSelectedRxId] = useState<number | null>(null);

  const activeRx = useMemo(
    () => prescriptions.find((rx) => rx.id === selectedRxId) ?? prescriptions[0] ?? null,
    [prescriptions, selectedRxId],
  );
  const activeRxNumber = activeRx
    ? prescriptions.findIndex((rx) => rx.id === activeRx.id) + 1
    : 0;

  const stopQuery = useStopInstructions(activeRx?.id ?? null);
  const stopItems = stopQuery.data?.instructions ?? [];
  const stopTextFallback = activeRx?.medications_to_stop_before_follow_up?.trim() || null;
  const todayKey = toApiDate(new Date());

  const medicineColumns = useMemo<readonly WebTableColumn<PrescriptionItem>[]>(
    () => [
      {
        key: 'name',
        header: 'Tên thuốc',
        flex: 1.5,
        minWidth: 200,
        render: (item) => (
          <Text weight="bold" className="text-[15.5px] leading-[22px] text-text">
            {item.medicine_name}
          </Text>
        ),
      },
      {
        key: 'dosage',
        header: 'Liều dùng',
        width: 140,
        render: (item) => (
          <Text className="text-[15px] leading-[22px] text-text">
            {item.dosage || '—'}
          </Text>
        ),
      },
      {
        key: 'frequency',
        header: 'Tần suất',
        width: 145,
        render: (item) => (
          <Text className="text-[15px] leading-[22px] text-text">
            {item.frequency || '—'}
          </Text>
        ),
      },
      {
        key: 'duration',
        header: 'Thời gian',
        width: 120,
        render: (item) => (
          <Text className="text-[15px] leading-[22px] text-muted">
            {item.duration || '—'}
          </Text>
        ),
      },
      {
        key: 'instruction',
        header: 'Hướng dẫn sử dụng',
        flex: 1.4,
        minWidth: 200,
        render: (item) => (
          <Text className="text-[15px] leading-[22px] text-text">
            {item.instruction || 'Theo chỉ dẫn trên toa'}
          </Text>
        ),
      },
    ],
    [],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName={WEB_PAGE_PADDING}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full gap-3.5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Đơn thuốc' },
            ]}
            title="Đơn thuốc của tôi"
            actions={
              <Button
                title="Xem dặn dò & tái khám"
                variant="outline"
                size="sm"
                leftIcon={CalendarClock}
                onPress={() => onNavigateFollowUp(recordId)}
              />
            }
          />

          <Card padding="md">
            <RecordSelector
              value={recordId}
              onChange={onSelectRecord}
              initialRecordId={initialRecordId}
              presentation="dialog"
            />
          </Card>

          {recordId !== null && isLoading ? (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          ) : recordId !== null && isError ? (
            <Card padding="lg">
              <ErrorState onRetry={onRetry} />
            </Card>
          ) : recordId !== null && prescriptions.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={Pill}
                title="Chưa có đơn thuốc"
                description="Bác sĩ chưa kê đơn thuốc nào cho hồ sơ bệnh án này."
              />
            </Card>
          ) : recordId !== null && activeRx ? (
            <WebDetailLayout
              asidePosition="left"
              asideWidth={330}
              aside={
                <Card padding="md" className="gap-3">
                  <Text variant="h3">Danh sách đơn thuốc ({prescriptions.length})</Text>
                  <Divider />
                  <View className="gap-2">
                    {prescriptions.map((rx, idx) => {
                      const selected = rx.id === activeRx.id;
                      const hasStop =
                        Boolean(rx.stop_medication_next_time) ||
                        Boolean(rx.medications_to_stop_before_follow_up);
                      return (
                        <Pressable
                          key={rx.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => setSelectedRxId(rx.id)}
                          className={cn(
                            'gap-1.5 rounded-card border p-3.5',
                            selected
                              ? 'border-primary bg-primary-soft/55'
                              : 'border-border bg-surface hover:border-primary/40 hover:bg-bg',
                          )}
                        >
                          <View className="flex-row items-center justify-between gap-2">
                            <Text
                              weight="bold"
                              className={cn(
                                'text-[15.5px]',
                                selected ? 'text-primary-strong' : 'text-text',
                              )}
                            >
                              Đơn thuốc {idx + 1}
                            </Text>
                            <WebStatusPill
                              label={`${rx.items.length} thuốc`}
                              tone={selected ? 'primary' : 'neutral'}
                            />
                          </View>
                          <Text className="text-[14px] text-muted">
                            {formatDateTime(rx.created_at)}
                          </Text>
                          {rx.doctor_name ? (
                            <Text className="text-[14.5px] text-text" numberOfLines={1}>
                              BS. {rx.doctor_name}
                            </Text>
                          ) : null}
                          {hasStop ? (
                            <View className="mt-0.5 self-start">
                              <WebStatusPill label="Có thuốc cần ngưng" tone="warning" />
                            </View>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </Card>
              }
              main={
                <>
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row flex-wrap items-center justify-between gap-3">
                      <View className="gap-1">
                        <Text variant="h2">
                          {activeRxNumber > 0 ? `Chi tiết Đơn thuốc ${activeRxNumber}` : 'Chi tiết đơn thuốc'}
                        </Text>
                        <Text className="text-[15px] text-muted">
                          Ngày kê: {formatDateTime(activeRx.created_at)}
                          {activeRx.doctor_name ? ` · BS. ${activeRx.doctor_name}` : ''}
                        </Text>
                      </View>
                      <WebStatusPill
                        label={`${activeRx.items.length} loại thuốc`}
                        tone="primary"
                        size="md"
                      />
                    </View>

                    {activeRx.note ? (
                      <View className="gap-1 rounded-input bg-surface-2 p-4">
                        <View className="flex-row items-center gap-2">
                          <Icon as={Stethoscope} size={17} color="primary" />
                          <Text weight="semibold" className="text-[15px] text-primary-strong">
                            Lời dặn thêm của bác sĩ
                          </Text>
                        </View>
                        <Text className="text-[15.5px] leading-[24px] text-text">
                          {activeRx.note}
                        </Text>
                      </View>
                    ) : null}
                  </Card>

                  <WebDataTable
                    columns={medicineColumns}
                    data={activeRx.items}
                    keyExtractor={(item, idx) =>
                      String(item.id ?? `${activeRx.id}-${item.medicine_name}-${idx}`)
                    }
                    emptyIcon={Pill}
                    emptyTitle="Đơn thuốc chưa có dòng thuốc nào"
                    minTableWidth={760}
                  />

                  {stopItems.length > 0 || stopTextFallback ? (
                    <Card padding="lg" className="gap-3 border-warning bg-warning-soft">
                      <View className="flex-row items-center gap-2">
                        <Icon as={AlertTriangle} size={22} color="warning" />
                        <Text variant="h3" tone="warning">
                          Thuốc cần ngưng trước khi tái khám
                        </Text>
                      </View>
                      {stopItems.map((ins, idx) => {
                        const shouldStopNow = Boolean(
                          ins.stop_from_date && todayKey >= ins.stop_from_date,
                        );
                        return (
                          <View
                            key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                            className="gap-1 rounded-input bg-surface p-3.5"
                          >
                            <View className="flex-row items-center justify-between gap-2">
                              <Text weight="bold" className="text-[15.5px]">
                                {ins.medication_to_stop}
                              </Text>
                              {shouldStopNow ? (
                                <WebStatusPill label="Cần ngưng ngay" tone="warning" size="md" />
                              ) : null}
                            </View>
                            <Text className="text-[15px] leading-[22px] text-muted">
                              {[
                                ins.duration_off_days != null
                                  ? `Ngưng ${ins.duration_off_days} ngày`
                                  : null,
                                ins.stop_from_date
                                  ? `Từ ${formatDate(ins.stop_from_date)}`
                                  : null,
                                ins.purpose,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                          </View>
                        );
                      })}
                      {stopItems.length === 0 && stopTextFallback ? (
                        <Text className="text-[15.5px] leading-[23px] text-text">
                          {stopTextFallback}
                        </Text>
                      ) : null}
                    </Card>
                  ) : null}
                </>
              }
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
