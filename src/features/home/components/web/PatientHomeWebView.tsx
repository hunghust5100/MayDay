import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  CalendarClock,
  ChevronRight,
  ClipboardPlus,
  FlaskConical,
  NotebookPen,
  Pill,
  ScanFace,
  ShieldAlert,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import type { SessionUser } from '@/core/auth';
import type { ExamItem } from '@/features/exams';
import { getPatientRecordTitle, type MedicalRecord } from '@/features/medical-records';
import { useNotifications } from '@/features/notifications';
import { usePrescriptions, useStopInstructions } from '@/features/prescriptions';
import { useAas7History, useUas7Eligibility, useUas7History } from '@/features/uas7';
import { shadowStyle } from '@/shared/theme';
import {
  Button,
  Card,
  Divider,
  Icon,
  IconTile,
  ProgressBar,
  Spinner,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
  WEB_PAGE_PADDING,
  type IconTileTone,
  type WebTableColumn,
} from '@/shared/ui';
import {
  addDays,
  cn,
  formatDate,
  formatRelative,
  parseApiDate,
  toApiDate,
  weekdayShort,
} from '@/shared/utils';

type QuickActionItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  tone: IconTileTone;
  onPress: () => void;
};

export type PatientHomeWebViewProps = {
  user: SessionUser | null;
  records: readonly MedicalRecord[];
  recordsPending: boolean;
  recordsError: boolean;
  onRetryRecords: () => void;
  latest?: MedicalRecord;
  upcomingExam?: ExamItem;
  followUpDays: number | null;
  hasAdviceOrFollowUp: boolean;
  hasResumeDraft: boolean;
  draftLastRoute?: string | null;
  onResetDraft: () => void;
  onResumeDraft: (route: string) => void;
  onStartIntake: () => void;
  onNavigateTriage: () => void;
  onNavigateFollowUp: (recordId?: number) => void;
  onNavigatePreVisit: (recordId: number) => void;
  onNavigateRecords: () => void;
  onOpenRecord: (recordId: number) => void;
  onNavigateUas7: () => void;
  onNavigateAas7: () => void;
  onNavigateLesions: () => void;
  onNavigatePrescriptions: () => void;
  onNavigateLabs: () => void;
  onNavigateNotifications: () => void;
};

/**
 * Trang chủ Bệnh nhân trên Desktop Web:
 * - Bố cục 2 cột (8/12 + 4/12), cỡ chữ thân bài >= 15px dễ đọc cho bệnh nhân lớn tuổi.
 */
export function PatientHomeWebView({
  user,
  records,
  recordsPending,
  recordsError,
  onRetryRecords,
  latest,
  upcomingExam,
  followUpDays,
  hasAdviceOrFollowUp,
  hasResumeDraft,
  draftLastRoute,
  onResetDraft,
  onResumeDraft,
  onStartIntake,
  onNavigateTriage,
  onNavigateFollowUp,
  onNavigatePreVisit,
  onNavigateRecords,
  onOpenRecord,
  onNavigateUas7,
  onNavigateAas7,
  onNavigateLesions,
  onNavigatePrescriptions,
  onNavigateLabs,
  onNavigateNotifications,
}: PatientHomeWebViewProps) {
  const patientId = user ? (user.person_id ?? user.user_id) : undefined;
  const uas7Eligibility = useUas7Eligibility(Boolean(patientId));
  const uas7History = useUas7History(patientId);
  const aas7History = useAas7History(patientId);
  const rxQuery = usePrescriptions(latest?.medical_record_id ?? null);
  const latestRx = rxQuery.data?.[0] ?? null;
  const stopQuery = useStopInstructions(latestRx?.id ?? null);
  const notifications = useNotifications();

  const todayKey = toApiDate(new Date());

  const last7Days = useMemo(() => {
    const todayDate = parseApiDate(todayKey) ?? new Date();
    const scoreMap = new Map(
      (uas7History.data ?? []).map((item) => [item.score_date.slice(0, 10), item]),
    );
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(todayDate, i - 6);
      const key = toApiDate(d);
      const found = scoreMap.get(key);
      return {
        key,
        dayLabel: weekdayShort(d),
        score: found?.daily_score ?? null,
        isToday: key === todayKey,
      };
    });
  }, [todayKey, uas7History.data]);

  const completedDaysCount = last7Days.filter((d) => d.score !== null).length;
  const weeklyUas7Total = last7Days.reduce((sum, d) => sum + (d.score ?? 0), 0);
  const scoredToday =
    Boolean(uas7Eligibility.data?.scored_today) ||
    last7Days.some((d) => d.isToday && d.score !== null);

  const aas7Summary = useMemo(() => {
    const todayDate = parseApiDate(todayKey) ?? new Date();
    const scoreMap = new Map(
      (aas7History.data ?? []).map((item) => [item.tracking_date.slice(0, 10), item]),
    );
    let recorded = 0;
    let total = 0;
    for (let i = -6; i <= 0; i++) {
      const key = toApiDate(addDays(todayDate, i));
      const found = scoreMap.get(key);
      if (found) {
        recorded++;
        total += found.daily_aas_score;
      }
    }
    return {
      recorded,
      total,
      scoredToday: scoreMap.has(todayKey),
    };
  }, [aas7History.data, todayKey]);

  const stopItems = stopQuery.data?.instructions ?? [];
  const stopTextFallback = latestRx?.medications_to_stop_before_follow_up?.trim() || null;
  const hasStopWarning = stopItems.length > 0 || Boolean(stopTextFallback);

  const quickActions = useMemo<readonly QuickActionItem[]>(
    () => [
      {
        key: 'intake',
        label: 'Khai báo bệnh án',
        icon: ClipboardPlus,
        tone: 'teal',
        onPress: onStartIntake,
      },
      {
        key: 'uas7',
        label: 'Chấm UAS7 hằng ngày',
        icon: NotebookPen,
        tone: 'indigo',
        onPress: onNavigateUas7,
      },
      {
        key: 'lesions',
        label: 'Tổn thương da',
        icon: ScanFace,
        tone: 'teal',
        onPress: onNavigateLesions,
      },
      {
        key: 'prescriptions',
        label: 'Đơn thuốc',
        icon: Pill,
        tone: 'amber',
        onPress: onNavigatePrescriptions,
      },
      {
        key: 'labs',
        label: 'Kết quả xét nghiệm',
        icon: FlaskConical,
        tone: 'indigo',
        onPress: onNavigateLabs,
      },
      {
        key: 'triage',
        label: 'Sàng lọc khẩn cấp',
        icon: ShieldAlert,
        tone: 'rose',
        onPress: onNavigateTriage,
      },
    ],
    [
      onNavigateLabs,
      onNavigateLesions,
      onNavigatePrescriptions,
      onNavigateTriage,
      onNavigateUas7,
      onStartIntake,
    ],
  );

  const recordColumns = useMemo<readonly WebTableColumn<MedicalRecord>[]>(
    () => [
      {
        key: 'record',
        header: 'Bệnh án',
        width: 175,
        render: (item) => (
          <View className="gap-1">
            <Text className="font-sans-semibold text-[14.5px] text-text" numberOfLines={1}>
              {getPatientRecordTitle(item)}
            </Text>
            {item.record_type === 'CAP' ? (
              <WebStatusPill label="Cấp tính" tone="warning" size="sm" />
            ) : item.record_type === 'MAN' ? (
              <WebStatusPill label="Mạn tính" tone="info" size="sm" />
            ) : (
              <WebStatusPill label="Chưa phân loại" tone="neutral" size="sm" />
            )}
          </View>
        ),
      },
      {
        key: 'diagnosis',
        header: 'Chẩn đoán / Biểu mẫu',
        flex: 1.5,
        minWidth: 165,
        render: (item) => (
          <Text
            className="text-[14.5px] leading-[21px] text-text"
            numberOfLines={2}
          >
            {item.initial_clinic_diagnosis ||
              item.referral_diagnosis ||
              (item.template_id ? 'Theo biểu mẫu khai báo' : 'Hồ sơ khám bệnh')}
          </Text>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 138,
        render: (item) => <WebRecordStatusPill status={item.status} size="sm" />,
      },
      {
        key: 'created_at',
        header: 'Ngày tạo',
        width: 110,
        align: 'right',
        render: (item) => (
          <Text className="text-[14px] text-muted" numberOfLines={1}>
            {item.created_at ? formatDate(item.created_at) : '—'}
          </Text>
        ),
      },
    ],
    [],
  );

  const recentNotifications = notifications.items.slice(0, 3);

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName={WEB_PAGE_PADDING}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full gap-4">
          <WebPageHeader
            title={user?.display_name ? `Xin chào, ${user.display_name}` : 'Trang chủ bệnh nhân'}
            actions={
              <>
                <Button
                  title="Sàng lọc khẩn cấp"
                  variant="danger-soft"
                  size="sm"
                  leftIcon={ShieldAlert}
                  onPress={onNavigateTriage}
                />
                <Button
                  title={hasResumeDraft ? 'Tiếp tục khai báo' : 'Khai báo bệnh án'}
                  size="sm"
                  leftIcon={ClipboardPlus}
                  onPress={
                    hasResumeDraft && draftLastRoute
                      ? () => onResumeDraft(draftLastRoute)
                      : onStartIntake
                  }
                />
              </>
            }
          />

          <WebDetailLayout
            asideWidth={390}
            stickyAside={false}
            main={
              <>
                {/* Banner tiếp tục khai báo dở */}
                {hasResumeDraft && draftLastRoute ? (
                  <Card padding="lg" className="gap-3.5 border-primary bg-primary-soft/55">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View className="flex-row items-center gap-2.5">
                        <Icon as={ClipboardPlus} size={20} color="primary" />
                        <Text variant="h2" tone="primary">
                          Tiếp tục khai báo bệnh án dở
                        </Text>
                      </View>
                      <WebStatusPill label="Đã tự lưu" tone="primary" size="md" />
                    </View>
                    <Text className="text-[15.5px] leading-[24px] text-text">
                      Bạn đang có bản khai báo chưa hoàn tất. Bấm Tiếp tục để điền tiếp ngay từ bước đang dừng mà không cần nhập lại.
                    </Text>
                    <View className="flex-row flex-wrap items-center gap-3 pt-1">
                      <Button
                        title="Tiếp tục khai báo"
                        leftIcon={ArrowRight}
                        onPress={() => onResumeDraft(draftLastRoute)}
                      />
                      <Button
                        title="Bỏ bản nháp"
                        variant="ghost"
                        onPress={onResetDraft}
                      />
                    </View>
                  </Card>
                ) : null}

                {/* Thẻ Lịch tái khám & Dặn dò mới nhất */}
                <Card
                  padding="lg"
                  className={cn(
                    'gap-3.5',
                    hasAdviceOrFollowUp ? 'border-primary/40 bg-surface' : 'border-border bg-surface',
                  )}
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2.5">
                      <Icon as={CalendarClock} size={20} color="primary" />
                      <Text variant="h2">Lịch tái khám &amp; Dặn dò mới nhất</Text>
                    </View>
                    {followUpDays !== null && followUpDays >= 0 ? (
                      <WebStatusPill
                        label={followUpDays === 0 ? 'Hôm nay' : `Còn ${followUpDays} ngày`}
                        tone={followUpDays <= 3 ? 'warning' : 'primary'}
                        size="md"
                      />
                    ) : null}
                  </View>

                  {hasAdviceOrFollowUp && latest ? (
                    <View className="gap-3">
                      {upcomingExam?.follow_up_date ? (
                        <View className="gap-1.5 rounded-input bg-primary-soft/50 p-4">
                          <Text variant="h2" tone="primary">
                            Hẹn tái khám: {formatDate(upcomingExam.follow_up_date)}
                          </Text>
                          <View className="flex-row flex-wrap items-center gap-4">
                            {upcomingExam.doctor?.full_name ? (
                              <Text className="text-[15px] text-text">
                                Bác sĩ:{' '}
                                <Text weight="semibold" className="text-[15px]">
                                  {upcomingExam.doctor.full_name}
                                </Text>
                              </Text>
                            ) : null}
                            {upcomingExam.clinic?.clinic_name ? (
                              <View className="flex-row items-center gap-1.5">
                                <Icon as={Building2} size={15} color="muted" />
                                <Text className="text-[15px] text-muted">
                                  {upcomingExam.clinic.clinic_name}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      ) : null}

                      {upcomingExam?.instructions || latest.instructions ? (
                        <View className="gap-1 rounded-input border border-border bg-bg/70 p-4">
                          <View className="flex-row items-center gap-1.5">
                            <Icon as={Stethoscope} size={16} color="primary" />
                            <Text weight="semibold" className="text-[15px] text-primary-strong">
                              Dặn dò của bác sĩ
                            </Text>
                          </View>
                          <Text className="text-[15.5px] leading-[24px] text-text" numberOfLines={3}>
                            {upcomingExam?.instructions || latest.instructions}
                          </Text>
                        </View>
                      ) : null}

                      <View className="flex-row flex-wrap items-center gap-3 pt-1">
                        <Button
                          title="Xem dặn dò chi tiết"
                          variant="soft"
                          onPress={() => onNavigateFollowUp(latest.medical_record_id)}
                        />
                        {followUpDays !== null && followUpDays >= 0 && followUpDays <= 3 ? (
                          <Button
                            title="Khai báo trước tái khám (B.9–B.10)"
                            leftIcon={ClipboardPlus}
                            onPress={() => onNavigatePreVisit(latest.medical_record_id)}
                          />
                        ) : null}
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-input bg-bg p-4">
                      <Text className="min-w-0 flex-1 text-[15px] leading-[22px] text-muted">
                        Chưa có lịch hẹn tái khám hoặc lời dặn mới từ bác sĩ.
                      </Text>
                      <Button
                        title="Xem lịch sử dặn dò"
                        size="sm"
                        variant="outline"
                        onPress={() => onNavigateFollowUp(latest?.medical_record_id)}
                      />
                    </View>
                  )}
                </Card>

                {/* Lưới thao tác nhanh 3 cột */}
                <View className="gap-3">
                  <Text variant="h2">Thao tác nhanh</Text>

                  <View className="-mx-2 flex-row flex-wrap">
                    {quickActions.map((action) => (
                      <View key={action.key} className="mb-3.5 w-1/3 px-2">
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={action.label}
                          onPress={action.onPress}
                          className="min-h-[68px] flex-1 flex-row items-center gap-3 rounded-card border border-border bg-surface px-4 py-3.5 hover:border-primary/45 hover:bg-primary-soft/15 active:opacity-85"
                          style={shadowStyle.card}
                        >
                          <IconTile icon={action.icon} tone={action.tone} size="md" />
                          <Text
                            weight="semibold"
                            className="min-w-0 flex-1 text-[15px] leading-[21px]"
                            numberOfLines={2}
                          >
                            {action.label}
                          </Text>
                          <Icon as={ChevronRight} size={17} color="subtle" />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Bảng Bệnh án gần đây */}
                <View className="gap-3">
                  <View className="flex-row items-center justify-between">
                    <Text variant="h2">Bệnh án gần đây</Text>
                    <Button
                      title="Xem tất cả bệnh án"
                      variant="ghost"
                      size="sm"
                      rightIcon={ArrowRight}
                      onPress={onNavigateRecords}
                    />
                  </View>

                  <WebDataTable
                    columns={recordColumns}
                    data={records.slice(0, 5)}
                    keyExtractor={(item) => String(item.medical_record_id)}
                    onRowPress={(item) => onOpenRecord(item.medical_record_id)}
                    loading={recordsPending}
                    skeletonRows={4}
                    error={recordsError && records.length === 0}
                    errorDescription="Không tải được danh sách bệnh án."
                    onRetry={onRetryRecords}
                    emptyIcon={ClipboardPlus}
                    emptyTitle="Bạn chưa có hồ sơ bệnh án"
                    emptyDescription="Bấm Khai báo bệnh án để bắt đầu tạo hồ sơ mới."
                    emptyActionLabel="Khai báo bệnh án"
                    onEmptyAction={onStartIntake}
                    minTableWidth={580}
                  />
                </View>
              </>
            }
            aside={
              <>
                {/* Widget tiến độ UAS7 7 ngày */}
                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <Icon as={Activity} size={20} color="primary" />
                      <Text variant="h3">Nhật ký UAS7 (7 ngày)</Text>
                    </View>
                    <WebStatusPill
                      label={scoredToday ? 'Đã chấm hôm nay' : 'Chưa chấm hôm nay'}
                      tone={scoredToday ? 'success' : 'warning'}
                    />
                  </View>

                  {uas7History.isLoading ? (
                    <View className="items-center py-4">
                      <Spinner />
                    </View>
                  ) : (
                    <>
                      <View className="gap-2">
                        <View className="flex-row items-center justify-between">
                          <Text className="text-[15px] text-muted">
                            Đã ghi nhận{' '}
                            <Text weight="bold" className="text-[15px] text-text">
                              {completedDaysCount}/7 ngày
                            </Text>
                          </Text>
                          <Text weight="bold" tone="primary" className="text-[16px]">
                            {weeklyUas7Total} / 42 điểm
                          </Text>
                        </View>
                        <ProgressBar value={completedDaysCount / 7} tone="primary" />
                      </View>

                      <View className="flex-row justify-between gap-1.5 pt-1">
                        {last7Days.map((day) => {
                          const hasScore = day.score !== null;
                          return (
                            <View
                              key={day.key}
                              className={cn(
                                'flex-1 items-center rounded-input border py-2',
                                hasScore
                                  ? 'border-primary/40 bg-primary-soft/60'
                                  : day.isToday
                                    ? 'border-primary bg-surface'
                                    : 'border-border bg-bg',
                              )}
                            >
                              <Text
                                className={cn(
                                  'font-sans-semibold text-[12px]',
                                  day.isToday ? 'text-primary-strong' : 'text-muted',
                                )}
                              >
                                {day.dayLabel}
                              </Text>
                              <Text
                                weight="bold"
                                className={cn(
                                  'mt-0.5 text-[15px]',
                                  hasScore ? 'text-primary-strong' : 'text-subtle',
                                )}
                              >
                                {hasScore ? day.score : '—'}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    </>
                  )}

                  <View className="gap-2 pt-1">
                    <Button
                      title={scoredToday ? 'Xem / sửa điểm UAS7' : uas7Eligibility.data?.eligible ? 'Chấm điểm UAS7 hôm nay' : 'Mở nhật ký UAS7'}
                      leftIcon={NotebookPen}
                      fullWidth
                      onPress={onNavigateUas7}
                    />

                    <Divider className="my-1" />

                    <View className="gap-2 rounded-input border border-border bg-bg/60 p-3">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text weight="semibold" className="text-[14.5px]">
                          Nhật ký phù mạch AAS7
                        </Text>
                        <WebStatusPill
                          label={aas7Summary.scoredToday ? 'Đã chấm hôm nay' : `${aas7Summary.recorded}/7 ngày`}
                          tone={aas7Summary.scoredToday ? 'success' : 'neutral'}
                          size="sm"
                        />
                      </View>
                      <View className="flex-row items-center justify-between">
                        <Text className="text-[14px] text-muted">
                          {aas7History.isLoading ? 'Đang tải...' : `7 ngày gần nhất`}
                        </Text>
                        <Text weight="bold" tone="primary" className="text-[15px]">
                          {aas7Summary.recorded ? `${aas7Summary.total} / 84 điểm` : '— / 84 điểm'}
                        </Text>
                      </View>
                      <ProgressBar value={aas7Summary.recorded / 7} tone="warning" />
                    </View>

                    <Button
                      title="Mở nhật ký phù mạch AAS7"
                      variant="outline"
                      size="sm"
                      fullWidth
                      onPress={onNavigateAas7}
                    />
                  </View>
                </Card>

                {/* Cảnh báo ngưng thuốc trước tái khám */}
                <Card
                  padding="lg"
                  className={cn(
                    'gap-3',
                    hasStopWarning ? 'border-warning bg-warning-soft' : 'border-border bg-surface',
                  )}
                >
                  <View className="flex-row items-center gap-2">
                    <Icon
                      as={hasStopWarning ? AlertTriangle : Pill}
                      size={20}
                      color={hasStopWarning ? 'warning' : 'primary'}
                    />
                    <Text variant="h3" tone={hasStopWarning ? 'warning' : 'default'}>
                      Ngưng thuốc trước tái khám
                    </Text>
                  </View>

                  {stopItems.length > 0 ? (
                    <View className="gap-2">
                      {stopItems.slice(0, 3).map((ins, idx) => {
                        const shouldStopNow = Boolean(
                          ins.stop_from_date && todayKey >= ins.stop_from_date,
                        );
                        return (
                          <View
                            key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                            className="gap-1 rounded-input bg-surface p-3"
                          >
                            <View className="flex-row items-center justify-between gap-2">
                              <Text weight="bold" className="min-w-0 flex-1 text-[15px]">
                                {ins.medication_to_stop}
                              </Text>
                              {shouldStopNow ? (
                                <WebStatusPill label="Cần ngưng ngay" tone="warning" />
                              ) : null}
                            </View>
                            <Text className="text-[14.5px] leading-[21px] text-muted">
                              {[
                                ins.duration_off_days != null
                                  ? `Ngưng ${ins.duration_off_days} ngày`
                                  : null,
                                ins.stop_from_date ? `Từ ${formatDate(ins.stop_from_date)}` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Theo chỉ định bác sĩ'}
                            </Text>
                          </View>
                        );
                      })}
                      <Button
                        title="Xem chi tiết dặn dò"
                        size="sm"
                        variant="outline"
                        onPress={() => onNavigateFollowUp(latest?.medical_record_id)}
                      />
                    </View>
                  ) : stopTextFallback ? (
                    <View className="gap-2">
                      <Text className="text-[15px] leading-[23px] text-text">
                        {stopTextFallback}
                      </Text>
                      <Button
                        title="Xem chi tiết dặn dò"
                        size="sm"
                        variant="outline"
                        onPress={() => onNavigateFollowUp(latest?.medical_record_id)}
                      />
                    </View>
                  ) : (
                    <View className="gap-2">
                      <Text className="text-[15px] leading-[22px] text-muted">
                        Hiện chưa có thuốc nào được bác sĩ yêu cầu ngưng trước lần tái khám.
                      </Text>
                      <Button
                        title="Xem đơn thuốc"
                        size="sm"
                        variant="soft"
                        onPress={onNavigatePrescriptions}
                      />
                    </View>
                  )}
                </Card>

                {/* Lối vào Sàng lọc khẩn cấp */}
                <Card padding="lg" className="gap-3 border-danger/40 bg-danger-soft/55">
                  <View className="flex-row items-center gap-2">
                    <Icon as={ShieldAlert} size={20} color="danger" />
                    <Text variant="h3" tone="danger">
                      Sàng lọc khẩn cấp
                    </Text>
                  </View>
                  <Text className="text-[15px] leading-[23px] text-text">
                    Nếu có khó thở, sưng môi lưỡi, chóng mặt hoặc đau bụng dữ dội, hãy kiểm tra ngay để được hướng dẫn sơ cứu và gọi 115.
                  </Text>
                  <Button
                    title="Kiểm tra dấu hiệu nguy hiểm"
                    variant="danger"
                    leftIcon={ShieldAlert}
                    fullWidth
                    onPress={onNavigateTriage}
                  />
                </Card>

                {/* Thông báo mới nhất */}
                <Card padding="lg" className="gap-3">
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-2">
                      <Icon as={Bell} size={18} color="primary" />
                      <Text variant="h3">Thông báo mới nhất</Text>
                    </View>
                    <Button
                      title="Tất cả"
                      size="sm"
                      variant="ghost"
                      onPress={onNavigateNotifications}
                    />
                  </View>
                  <Divider />
                  {notifications.isLoading ? (
                    <View className="items-center py-4">
                      <Spinner />
                    </View>
                  ) : notifications.error && recentNotifications.length === 0 ? (
                    <Text className="text-[15px] text-muted">
                      {getErrorMessage(notifications.error)}
                    </Text>
                  ) : recentNotifications.length === 0 ? (
                    <Text className="text-[15px] text-muted">Chưa có thông báo mới.</Text>
                  ) : (
                    <View className="gap-2.5">
                      {recentNotifications.map((item) => (
                        <Pressable
                          key={item.id}
                          accessibilityRole="button"
                          onPress={onNavigateNotifications}
                          className={cn(
                            'rounded-input border p-3 hover:border-primary/40 active:opacity-80',
                            item.is_read === 0
                              ? 'border-primary/30 bg-primary-soft/35'
                              : 'border-border bg-bg/60',
                          )}
                        >
                          <View className="flex-row items-start justify-between gap-2">
                            <Text
                              weight={item.is_read === 0 ? 'bold' : 'semibold'}
                              className="min-w-0 flex-1 text-[15px] leading-[22px]"
                              numberOfLines={1}
                            >
                              {item.title}
                            </Text>
                            {item.is_read === 0 ? (
                              <View className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />
                            ) : null}
                          </View>
                          <Text className="mt-0.5 text-[14.5px] leading-[21px] text-muted" numberOfLines={2}>
                            {item.body}
                          </Text>
                          <Text className="mt-1 text-[13px] text-subtle">
                            {formatRelative(item.created_at)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </Card>
              </>
            }
          />
        </View>
      </ScrollView>
    </View>
  );
}
