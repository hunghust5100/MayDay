import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import {
  AlertTriangle,
  BellRing,
  Building2,
  CalendarClock,
  ClipboardPlus,
  Pill,
  Stethoscope,
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useExamDetail, useExamsList } from '@/features/exams';
import { scheduleFollowUpReminder } from '@/core/notifications';
import { usePrescriptions, useStopInstructions } from '@/features/prescriptions';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Screen,
  Spinner,
  Text,
  Timeline,
  toast,
} from '@/shared/ui';
import { formatDate, parseApiDate, startOfDay, toApiDate } from '@/shared/utils';

import { RecordSelector } from '../components/RecordSelector';
import { DoctorAdviceWebView } from '../components/web/DoctorAdviceWebView';
import { useRecordDetail } from '../hooks/useRecords';

function parseRecordId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
}

function daysUntil(dateStr: string | null | undefined): number | null {
  const target = parseApiDate(dateStr);
  if (!target) return null;
  const diffMs = startOfDay(target).getTime() - startOfDay(new Date()).getTime();
  return Math.round(diffMs / 86400000);
}

/** Chức năng #16: Xem dặn dò bác sĩ (dan_do / instructions), hướng dẫn ngưng thuốc & lịch tái khám. */
export function DoctorAdviceScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { recordId: rawRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const [recordId, setRecordId] = useState<number | null>(() => parseRecordId(rawRecordId));
  const [reminderSaved, setReminderSaved] = useState(false);

  const recordQuery = useRecordDetail(recordId ?? 0);
  const examsQuery = useExamsList(recordId ?? 0);
  const rxQuery = usePrescriptions(recordId);

  const exams = [...(examsQuery.data ?? [])].sort((a, b) =>
    String(b.exam_date ?? '').localeCompare(String(a.exam_date ?? '')) || (b.visit_number ?? 0) - (a.visit_number ?? 0),
  );
  const latestDetail = useExamDetail(exams[0]?.exam_id ?? 0);
  const latestExam = latestDetail.data ?? exams[0] ?? null;
  const nextFollowUpExam =
    exams.find((e) => e.follow_up_date && (daysUntil(e.follow_up_date) ?? -1) >= 0) ??
    latestExam;

  const prescriptions = rxQuery.data ?? [];
  const latestRx = prescriptions[0] ?? null;
  const stopQuery = useStopInstructions(latestRx?.id ?? null);

  const followUpDate = nextFollowUpExam?.follow_up_date ?? null;
  const remainingDays = daysUntil(followUpDate);
  const doctorInstructions =
    latestExam?.instructions?.trim() || recordQuery.data?.instructions?.trim() || null;
  const visitSummary = latestExam?.visit_summary?.trim() || null;
  const nextVisitPlan = latestExam?.next_visit_plan?.trim() || null;

  const stopItems = stopQuery.data?.instructions ?? [];
  const stopTextFallback = latestRx?.medications_to_stop_before_follow_up?.trim() || null;
  const todayKey = toApiDate(new Date());

  const handleScheduleReminder = async () => {
    const ok = await scheduleFollowUpReminder(
      followUpDate,
      nextFollowUpExam?.clinic?.clinic_name,
    );
    setReminderSaved(true);
    toast.success(
      followUpDate
        ? ok
          ? `Đã đặt thông báo nhắc trước ngày tái khám ${formatDate(followUpDate)}.`
          : `Đã lưu ghi nhớ lịch tái khám ${formatDate(followUpDate)}.`
        : 'Đã bật nhắc kiểm tra lịch tái khám.',
    );
  };

  if (isDesktopWeb) {
    return (
      <DoctorAdviceWebView
        recordId={recordId}
        onChangeRecordId={setRecordId}
        isLoading={examsQuery.isLoading || recordQuery.isLoading}
        isError={examsQuery.isError || recordQuery.isError}
        onRetry={() => {
          void recordQuery.refetch();
          void examsQuery.refetch();
        }}
        exams={exams}
        nextFollowUpExam={nextFollowUpExam}
        followUpDate={followUpDate}
        remainingDays={remainingDays}
        doctorInstructions={doctorInstructions}
        visitSummary={visitSummary}
        nextVisitPlan={nextVisitPlan}
        stopItems={stopItems}
        stopTextFallback={stopTextFallback}
        todayKey={todayKey}
        reminderSaved={reminderSaved}
        onScheduleReminder={() => void handleScheduleReminder()}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateRecordDetail={(id) => router.push(`/patient/records/${id}`)}
        onNavigatePreVisit={(id) =>
          router.push({
            pathname: '/patient/intake/pre-visit' as '/patient/intake/pre-visit',
            params: { recordId: String(id) },
          } as Href)
        }
        onNavigatePrescriptions={(id) =>
          router.push({
            pathname: '/patient/prescriptions',
            params: { recordId: String(id) },
          })
        }
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Dặn dò & Tái khám"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
    >
      <View className="gap-4 pb-8">
        <RecordSelector value={recordId} onChange={setRecordId} preferActive />

        {recordId !== null && (examsQuery.isLoading || recordQuery.isLoading) ? (
          <Spinner className="my-8" />
        ) : recordId !== null && (examsQuery.isError || recordQuery.isError) ? (
          <ErrorState
            onRetry={() => {
              void recordQuery.refetch();
              void examsQuery.refetch();
            }}
          />
        ) : recordId === null ? (
          <EmptyState
            icon={CalendarClock}
            title="Chưa chọn bệnh án"
            description="Chọn một bệnh án ở trên để xem dặn dò của bác sĩ và lịch hẹn tái khám."
          />
        ) : (
          <>
            {/* Khối 1: Lịch hẹn tái khám */}
            <Card padding="lg" className="gap-3 border-primary/40 bg-primary-soft/45">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon as={CalendarClock} size={20} color="primary" />
                  <Text variant="h3" tone="primary">
                    Lịch hẹn tái khám
                  </Text>
                </View>
                {remainingDays !== null && (
                  <Badge
                    label={
                      remainingDays === 0
                        ? 'Hôm nay'
                        : remainingDays > 0
                          ? `Còn ${remainingDays} ngày`
                          : 'Đã qua ngày hẹn'
                    }
                    tone={
                      remainingDays === 0
                        ? 'warning'
                        : remainingDays > 0
                          ? 'primary'
                          : 'neutral'
                    }
                  />
                )}
              </View>

              {followUpDate ? (
                <View className="gap-1.5">
                  <Text variant="h2" tone="primary">
                    {formatDate(followUpDate)}
                  </Text>
                  {nextFollowUpExam?.doctor?.full_name ? (
                    <Text className="text-[15px]">
                      Bác sĩ phụ trách: <Text weight="semibold">{nextFollowUpExam.doctor.full_name}</Text>
                    </Text>
                  ) : null}
                  {nextFollowUpExam?.clinic?.clinic_name ? (
                    <View className="flex-row items-center gap-1.5">
                      <Icon as={Building2} size={15} color="muted" />
                      <Text variant="caption" tone="muted" className="text-[14px]">
                        {nextFollowUpExam.clinic.clinic_name}
                      </Text>
                    </View>
                  ) : null}
                  {nextVisitPlan ? (
                    <View className="mt-1 rounded-input bg-surface px-3 py-2">
                      <Text variant="caption" tone="muted">
                        Kế hoạch buổi khám tới: {nextVisitPlan}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <Text tone="muted" className="text-[15px]">
                  Bác sĩ chưa đặt lịch tái khám cụ thể cho bệnh án này.
                </Text>
              )}

              <View className="flex-row gap-2 pt-1">
                <Button
                  title={reminderSaved ? 'Đã bật nhắc hẹn' : 'Nhắc trước ngày hẹn'}
                  size="sm"
                  variant={reminderSaved ? 'soft' : 'outline'}
                  leftIcon={BellRing}
                  className="flex-1"
                  onPress={async () => {
                    const ok = await scheduleFollowUpReminder(
                      followUpDate,
                      nextFollowUpExam?.clinic?.clinic_name,
                    );
                    setReminderSaved(true);
                    toast.success(
                      followUpDate
                        ? ok
                          ? `Đã đặt thông báo nhắc trước ngày tái khám ${formatDate(followUpDate)}.`
                          : `Đã lưu ghi nhớ lịch tái khám ${formatDate(followUpDate)}.`
                        : 'Đã bật nhắc kiểm tra lịch tái khám.',
                    );
                  }}
                />
                <Button
                  title="Khai báo B.9–B.10"
                  size="sm"
                  leftIcon={ClipboardPlus}
                  className="flex-1"
                  onPress={() =>
                    router.push({
                      pathname: '/patient/intake/pre-visit' as '/patient/intake/pre-visit',
                      params: { recordId: String(recordId) },
                    } as Href)
                  }
                />
              </View>
            </Card>

            {/* Khối 2: Dặn dò của bác sĩ (dan_do / instructions) */}
            <Card padding="lg" className="gap-2.5">
              <View className="flex-row items-center gap-2">
                <Icon as={Stethoscope} size={20} color="primary" />
                <Text variant="h3">Dặn dò của bác sĩ</Text>
              </View>
              {doctorInstructions ? (
                <View className="rounded-input bg-surface-2 p-3.5">
                  <Text className="text-[15px] leading-[23px]">{doctorInstructions}</Text>
                </View>
              ) : (
                <Text tone="muted" className="text-[15px]">
                  Chưa có lời dặn dò từ bác sĩ cho bệnh án này.
                </Text>
              )}
              {visitSummary ? (
                <View className="gap-1 pt-1">
                  <Text variant="label" tone="muted">
                    Tóm tắt lần khám gần nhất
                  </Text>
                  <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                    {visitSummary}
                  </Text>
                </View>
              ) : null}
            </Card>

            {/* Khối 3: Cảnh báo ngưng thuốc trước tái khám */}
            {(stopItems.length > 0 || stopTextFallback) && (
              <Card padding="lg" className="gap-2.5 border-warning bg-warning-soft">
                <View className="flex-row items-center gap-2">
                  <Icon as={AlertTriangle} size={20} color="warning" />
                  <Text variant="h3" tone="warning">
                    Thuốc cần ngưng trước tái khám
                  </Text>
                </View>
                {stopItems.map((ins, idx) => {
                  const shouldStopNow = Boolean(ins.stop_from_date && todayKey >= ins.stop_from_date);
                  return (
                    <View
                      key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                      className="gap-1 rounded-input bg-surface p-3"
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-1.5">
                          <Icon as={Pill} size={15} color="warning" />
                          <Text weight="bold" className="text-[15px]">
                            {ins.medication_to_stop}
                          </Text>
                        </View>
                        {shouldStopNow && <Badge label="Cần ngưng ngay" tone="warning" />}
                      </View>
                      <Text variant="caption" tone="muted" className="text-[14px]">
                        {[
                          ins.duration_off_days != null ? `Ngưng ${ins.duration_off_days} ngày` : null,
                          ins.stop_from_date ? `Từ ${formatDate(ins.stop_from_date)}` : null,
                          ins.purpose,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                  );
                })}
                {stopItems.length === 0 && stopTextFallback ? (
                  <Text className="text-[15px] leading-[22px]">{stopTextFallback}</Text>
                ) : null}
              </Card>
            )}

            {/* Khối 4: Timeline lịch sử khám & dặn dò */}
            {exams.length > 0 && (
              <Card padding="lg" className="gap-3">
                <Text variant="h3">Lịch sử các lần khám</Text>
                <Timeline
                  items={exams.map((ex, i) => ({
                    key: String(ex.exam_id),
                    title: `Lần khám ${ex.visit_number ?? exams.length - i}`,
                    time: formatDate(ex.exam_date),
                    description: [
                      ex.doctor?.full_name ? `BS. ${ex.doctor.full_name}` : null,
                      ex.clinic?.clinic_name,
                      ex.instructions ? `Dặn dò: ${ex.instructions}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · '),
                    tone: i === 0 ? 'primary' : 'neutral',
                  }))}
                />
              </Card>
            )}
          </>
        )}
      </View>
    </Screen>
  );
}
