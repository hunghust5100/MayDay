import { useRouter, type Href } from 'expo-router';
import { Activity, Bell, CheckCircle2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { Pressable, View } from 'react-native';

import { useSession } from '@/core/auth';
import {
  getDiaryReminderSettings,
  setDailyDiaryReminder,
} from '@/core/notifications';
import { SevenDayDiaryStrip, type DiaryDayItem } from '@/features/patient-intake';
import { getSeverityColor } from '@/shared/constants';
import { FormField, ScoreScale, SwitchField, TextField, useZodForm, type ScoreLevel } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import type { Tone } from '@/shared/types';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ScoreBarChart,
  Screen,
  SectionHeader,
  Spinner,
  StatCard,
  Text,
  toast,
  type ScoreBar,
} from '@/shared/ui';
import { addDays, cn, formatDate, parseApiDate, toApiDate, weekdayShort } from '@/shared/utils';

import { Uas7WebView } from '../components/web/Uas7WebView';
import {
  useCreateUas7Cycle,
  useCreateUas7Score,
  useUas7Cycles,
  useUas7Eligibility,
  useUas7History,
  useUpdateUas7Score,
} from '../hooks/useUas7';
import { uas7Schema, type Uas7FormValues } from '../schemas';

const ISS7_LEVELS: readonly ScoreLevel[] = [
  { value: 0, label: 'Không ngứa (0đ)' },
  { value: 1, label: 'Nhẹ (1đ)' },
  { value: 2, label: 'Ngứa vừa — ảnh hưởng sinh hoạt (2đ)' },
  { value: 3, label: 'Ngứa nặng — mất ngủ (3đ)' },
];

const HSS7_LEVELS: readonly ScoreLevel[] = [
  { value: 0, label: 'Không có (0đ)', description: '0 nốt' },
  { value: 1, label: 'Ít hơn 20 nốt (1đ)', description: 'Nhẹ' },
  { value: 2, label: '20–50 nốt (2đ)', description: 'Trung bình' },
  { value: 3, label: 'Hơn 50 nốt / mảng lớn (3đ)', description: 'Nặng' },
];

const REMINDER_TIMES = [
  { hour: 20, minute: 0, label: '20:00' },
  { hour: 20, minute: 30, label: '20:30' },
  { hour: 21, minute: 0, label: '21:00' },
  { hour: 21, minute: 30, label: '21:30' },
] as const;

function weeklySeverity(total: number): { label: string; tone: Tone } {
  if (total === 0) return { label: 'Không có triệu chứng', tone: 'success' };
  if (total <= 6) return { label: 'Kiểm soát tốt', tone: 'success' };
  if (total <= 15) return { label: 'Nhẹ', tone: 'info' };
  if (total <= 27) return { label: 'Trung bình', tone: 'warning' };
  return { label: 'Nặng', tone: 'danger' };
}

function dailyTone(score: number): Tone {
  if (score <= 1) return 'success';
  if (score <= 3) return 'info';
  if (score <= 4) return 'warning';
  return 'danger';
}

/** Bệnh nhân — chấm điểm UAS7 hằng ngày, dải 7 ngày, điền bù ngày hôm trước & nhắc mỗi tối. */
export function Uas7Screen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const auth = useSession();
  const patientId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : undefined;

  const eligibility = useUas7Eligibility(Boolean(patientId));
  const history = useUas7History(patientId);
  const cycles = useUas7Cycles(patientId);
  const canStartCycle = Boolean(
    patientId &&
      eligibility.data?.medical_record_id &&
      !eligibility.data.eligible &&
      cycles.isSuccess &&
      !cycles.data.some((cycle) => cycle.cycle_status === 'active'),
  );
  const submitMutation = useCreateUas7Score();
  const updateMutation = useUpdateUas7Score();
  const createCycleMutation = useCreateUas7Cycle(patientId);

  const todayKey = toApiDate(new Date());
  const yesterdayKey = toApiDate(addDays(parseApiDate(todayKey) ?? new Date(), -1));

  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [editingSelected, setEditingSelected] = useState(false);
  const [visibleCount, setVisibleCount] = useState(14);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState({ hour: 20, minute: 30 });

  useEffect(() => {
    let active = true;
    void getDiaryReminderSettings().then((s) => {
      if (!active) return;
      setReminderEnabled(s.enabled);
      setReminderTime({ hour: s.hour, minute: s.minute });
    });
    return () => {
      active = false;
    };
  }, []);

  const form = useZodForm(uas7Schema, {
    defaultValues: { note: '' },
  });

  const sortedHistory = useMemo(
    () => [...(history.data ?? [])].sort((a, b) => b.score_date.localeCompare(a.score_date)),
    [history.data],
  );

  const selectedScore = useMemo(
    () => sortedHistory.find((item) => item.score_date === selectedDateKey),
    [sortedHistory, selectedDateKey],
  );
  const { isDirty } = useFormState({ control: form.control });
  const { confirmDialog } = useUnsavedChangesGuard(!selectedScore && isDirty);

  const { chartBars, diaryDays, weeklyTotal, recordedDays } = useMemo(() => {
    const byDate = new Map(sortedHistory.map((item) => [item.score_date, item]));
    const today = parseApiDate(todayKey) ?? new Date();
    const bars: ScoreBar[] = [];
    const strip: DiaryDayItem[] = [];
    let total = 0;
    let days = 0;
    for (let offset = -6; offset <= 0; offset++) {
      const date = addDays(today, offset);
      const key = toApiDate(date);
      const found = byDate.get(key);
      if (found) {
        total += found.daily_score;
        days++;
      }
      bars.push({
        label: weekdayShort(date),
        value: found ? found.daily_score : null,
        highlight: offset === 0,
      });
      strip.push({
        dateKey: key,
        weekday: weekdayShort(date),
        score: found ? found.daily_score : null,
        isToday: key === todayKey,
        // Cho phép chọn hôm nay và điền bù ngày hôm trước.
        selectable: key === todayKey || key === yesterdayKey,
      });
    }
    return { chartBars: bars, diaryDays: strip, weeklyTotal: total, recordedDays: days };
  }, [sortedHistory, todayKey, yesterdayKey]);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const handleReminderChange = async (enabled: boolean, hour = reminderTime.hour, minute = reminderTime.minute) => {
    setReminderEnabled(enabled);
    setReminderTime({ hour, minute });
    const res = await setDailyDiaryReminder({ enabled, hour, minute });
    if (enabled) {
      toast.success(
        res.scheduled
          ? `Đã bật nhắc chấm điểm UAS7 lúc ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} mỗi tối.`
          : 'Đã lưu khung giờ nhắc mỗi tối (trên Web thông báo cục bộ sẽ chạy trên app điện thoại).',
      );
    } else {
      toast.info('Đã tắt nhắc hằng tối.');
    }
  };

  const onSubmit = form.handleSubmit((values: Uas7FormValues) => {
    if (selectedScore && editingSelected) {
      updateMutation.mutate(
        {
          scoreId: selectedScore.id,
          iss7: values.iss7,
          hss7: values.hss7,
          note: values.note?.trim() || undefined,
        },
        {
          onSuccess: () => {
            setEditingSelected(false);
            form.reset({ note: '' });
          },
        },
      );
      return;
    }
    const recordId = eligibility.data?.medical_record_id;
    if (!recordId) return;
    submitMutation.mutate(
      {
        medical_record_id: recordId,
        score_date: selectedDateKey,
        iss7: values.iss7,
        hss7: values.hss7,
        note: values.note?.trim() || undefined,
      },
      {
        onSuccess: () => {
          form.reset();
        },
      },
    );
  });

  const weekBadge = weeklySeverity(weeklyTotal);
  const isBackfillYesterday = selectedDateKey === yesterdayKey;

  if (isDesktopWeb) {
    return (
      <>
        <Uas7WebView
          loading={eligibility.isLoading}
          error={eligibility.isError}
          onRetry={() => {
            void eligibility.refetch();
            void history.refetch();
          }}
          eligible={Boolean(eligibility.data?.eligible)}
          medicalRecordId={eligibility.data?.medical_record_id ?? null}
          canStartCycle={canStartCycle}
          creatingCycle={createCycleMutation.isPending}
          onStartCycle={() => createCycleMutation.mutate(todayKey)}
          diaryDays={diaryDays}
          selectedDateKey={selectedDateKey}
          yesterdayKey={yesterdayKey}
          onSelectDate={(key) => {
            setSelectedDateKey(key);
            setEditingSelected(false);
            form.reset({ note: '' });
          }}
          selectedScore={selectedScore}
          editingSelected={editingSelected}
          onStartEditSelected={() => {
            if (!selectedScore) return;
            form.reset({
              iss7: selectedScore.iss7,
              hss7: selectedScore.hss7,
              note: selectedScore.note ?? '',
            });
            setEditingSelected(true);
          }}
          onCancelEditSelected={() => setEditingSelected(false)}
          form={form}
          hssLevels={HSS7_LEVELS}
          issLevels={ISS7_LEVELS}
          submitting={submitMutation.isPending || updateMutation.isPending}
          onSubmit={() => void onSubmit()}
          weeklyTotal={weeklyTotal}
          recordedDays={recordedDays}
          weekBadge={weekBadge}
          chartBars={chartBars}
          cycles={cycles.data ?? []}
          cyclesLoading={cycles.isLoading}
          history={sortedHistory}
          historyLoading={history.isLoading}
          historyError={history.isError}
          onRetryHistory={() => void history.refetch()}
          visibleCount={visibleCount}
          onLoadMoreHistory={() => setVisibleCount((c) => c + 14)}
          onNavigateHome={() => router.navigate('/patient')}
          onNavigateTracking={() => router.navigate('/patient/tracking')}
          onNavigateAas7={() => router.push('/patient/aas7' as Href)}
        />
        {confirmDialog}
      </>
    );
  }

  if (eligibility.isLoading) {
    return (
      <Screen header={<AppHeader title="Nhật ký UAS7" onBack={onBack} />} scroll={false}>
        <Spinner />
      </Screen>
    );
  }

  if (eligibility.isError) {
    return (
      <Screen header={<AppHeader title="Nhật ký UAS7" onBack={onBack} />} scroll={false}>
        <ErrorState
          fill
          onRetry={() => {
            void eligibility.refetch();
            void history.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen header={<AppHeader title="Nhật ký UAS7 (7 ngày)" onBack={onBack} />}>
      <View className="gap-3 roomy:gap-4 pb-8">
        {/* Dải 7 ngày cho thấy đã điền tới đâu & cho phép chạm vào hôm qua để điền bù */}
        <Card padding="lg" className="gap-3">
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="h3">Dải 7 ngày gần nhất</Text>
            <Badge label={`Đã điền ${recordedDays}/7 ngày`} tone="primary" dot={false} />
          </View>
          <SevenDayDiaryStrip
            days={diaryDays}
            selectedDateKey={selectedDateKey}
            onSelectDate={(key) => {
              setSelectedDateKey(key);
              setEditingSelected(false);
              form.reset({ note: '' });
            }}
          />
          <Text variant="caption" tone="muted">
            Chạm vào ô hôm nay hoặc ngày hôm qua ({weekdayShort(yesterdayKey)}) để ghi điểm / điền bù.
          </Text>
        </Card>

        {history.isLoading ? (
          <Spinner />
        ) : history.isError ? (
          <ErrorState title="Chưa tải được điểm" onRetry={() => void history.refetch()} />
        ) : selectedScore && !editingSelected ? (
          <Card padding="lg" className="gap-2 border-success/30 bg-success-soft">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={CheckCircle2} size={20} color="success" />
                <Text variant="h3" tone="success">
                  {isBackfillYesterday
                    ? `Đã ghi điểm hôm qua (${formatDate(selectedDateKey)})`
                    : 'Đã chấm điểm hôm nay'}
                </Text>
              </View>
              <Badge size="md" label={`${selectedScore.daily_score}/6 điểm`} tone={dailyTone(selectedScore.daily_score)} />
            </View>
            <Text variant="caption" tone="success">
              Ngứa (ISS): {selectedScore.iss7}đ · Sẩn phù (HSS): {selectedScore.hss7}đ
            </Text>
            {selectedScore.note && (
              <Text variant="caption" tone="muted">
                Ghi chú: {selectedScore.note}
              </Text>
            )}
            <Button
              title="Cập nhật điểm ngày này"
              variant="soft"
              size="sm"
              className="mt-1 self-start"
              onPress={() => {
                form.reset({
                  iss7: selectedScore.iss7,
                  hss7: selectedScore.hss7,
                  note: selectedScore.note ?? '',
                });
                setEditingSelected(true);
              }}
            />
          </Card>
        ) : eligibility.data?.eligible ? (
          <Card padding="lg" className="gap-3 roomy:gap-4">
            <View className="gap-1">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="h2">
                  {editingSelected
                    ? `Cập nhật điểm (${weekdayShort(selectedDateKey)})`
                    : isBackfillYesterday
                      ? `Điền bù ngày hôm qua (${weekdayShort(selectedDateKey)})`
                      : `Chấm điểm hôm nay (${weekdayShort(selectedDateKey)})`}
                </Text>
                {isBackfillYesterday && <Badge label="Điền bù" tone="warning" dot={false} />}
              </View>
              <Text variant="caption" tone="muted">
                Ngày {formatDate(selectedDateKey)} · Bệnh án #{eligibility.data.medical_record_id}
              </Text>
            </View>

            <FormField
              control={form.control}
              name="hss7"
              render={(field) => (
                <ScoreScale
                  label="Hôm nay bạn có bao nhiêu nốt sẩn phù? (HSS)"
                  required
                  levels={HSS7_LEVELS}
                  value={field.value}
                  onChange={field.onChange}
                  error={field.error}
                />
              )}
            />

            <FormField
              control={form.control}
              name="iss7"
              render={(field) => (
                <ScoreScale
                  label="Mức độ ngứa hôm nay (ISS)"
                  required
                  levels={ISS7_LEVELS}
                  value={field.value}
                  onChange={field.onChange}
                  error={field.error}
                />
              )}
            />

            <View className="rounded-input bg-surface-2 px-3 py-2">
              <Text variant="caption" tone="muted">
                Sẩn phù (HSS) + Ngứa (ISS) = điểm UAS ngày. Cộng 7 ngày ra tổng UAS7 (tối đa 42đ).
              </Text>
            </View>

            <FormField
              control={form.control}
              name="note"
              render={(field) => (
                <TextField
                  label="Ghi chú"
                  placeholder="Triệu chứng nổi bật, yếu tố kích phát (nếu có)..."
                  multiline
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  error={field.error}
                />
              )}
            />

            <View className="gap-2">
              <Button
                title={
                  submitMutation.isPending || updateMutation.isPending
                    ? 'Đang gửi...'
                    : editingSelected
                      ? 'Lưu cập nhật'
                      : `Lưu ngày ${weekdayShort(selectedDateKey)}`
                }
                fullWidth
                loading={submitMutation.isPending || updateMutation.isPending}
                onPress={() => void onSubmit()}
              />
              {editingSelected && (
                <Button
                  title="Hủy chỉnh sửa"
                  variant="ghost"
                  size="sm"
                  onPress={() => setEditingSelected(false)}
                />
              )}
            </View>
          </Card>
        ) : (
          <Card padding="lg" className="gap-2 border-warning/40 bg-warning-soft">
            <Text weight="semibold" tone="warning">
              Chưa đủ điều kiện chấm điểm UAS7
            </Text>
            <Text variant="caption" tone="muted">
              Bạn cần có bệnh án mề đay mạn tính đang hoạt động và chu kỳ 7 ngày để ghi nhận điểm hằng ngày.
            </Text>
            {canStartCycle && (
              <Button
                title="Bắt đầu chu kỳ 7 ngày"
                variant="soft"
                size="sm"
                className="self-start"
                loading={createCycleMutation.isPending}
                onPress={() => createCycleMutation.mutate(todayKey)}
              />
            )}
          </Card>
        )}

        {/* Nhắc điền mỗi tối */}
        <Card padding="lg" className="gap-2.5">
          <View className="flex-row items-center gap-2">
            <Icon as={Bell} size={18} color="primary" />
            <Text variant="h3">Nhắc điền nhật ký mỗi tối</Text>
          </View>
          <SwitchField
            label="Bật thông báo nhắc mỗi tối"
            description="Đủ 7 ngày liên tiếp hệ thống tự cộng ra điểm UAS7"
            value={reminderEnabled}
            onChange={(next) => void handleReminderChange(next)}
          />
          {reminderEnabled && (
            <View className="flex-row flex-wrap gap-2">
              {REMINDER_TIMES.map((t) => {
                const active = reminderTime.hour === t.hour && reminderTime.minute === t.minute;
                return (
                  <Pressable
                    key={t.label}
                    onPress={() => void handleReminderChange(true, t.hour, t.minute)}
                    className={cn(
                      'min-h-[38px] items-center justify-center rounded-full border-[1.5px] px-3.5',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                    )}
                  >
                    <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </Card>

        <StatCard
          label={
            recordedDays === 7 ? 'Tổng điểm UAS7 (7 ngày gần nhất)' : 'Điểm đã ghi trong 7 ngày gần nhất'
          }
          value={recordedDays ? weeklyTotal : '—'}
          unit={recordedDays === 7 ? '/ 42' : undefined}
          icon={Activity}
          tone="teal"
          footer={
            recordedDays === 7 ? (
              <Badge label={weekBadge.label} tone={weekBadge.tone} />
            ) : (
              <Badge label={`Đã ghi ${recordedDays}/7 ngày`} tone="neutral" />
            )
          }
        />

        <Card padding="lg" className="gap-3">
          <SectionHeader title="Biểu đồ 7 ngày gần nhất" />
          <ScoreBarChart data={chartBars} max={6} colorFor={(value) => getSeverityColor(value, 6)} />
        </Card>

        <Card padding="lg" className="gap-3">
          <SectionHeader title="Lịch sử chấm điểm" />
          {history.isLoading ? (
            <Spinner />
          ) : history.isError ? (
            <ErrorState onRetry={() => void history.refetch()} />
          ) : sortedHistory.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="Chưa có dữ liệu UAS7"
              description="Các lần chấm điểm hằng ngày sẽ được lưu và hiển thị tại đây."
            />
          ) : (
            <View className="gap-3">
              {sortedHistory.slice(0, visibleCount).map((item, idx) => (
                <View key={item.id}>
                  {idx > 0 && <Divider className="mb-3" />}
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-1 gap-0.5">
                      <Text weight="semibold">{formatDate(item.score_date)}</Text>
                      <Text variant="body" tone="muted" className="text-sm">
                        Ngứa (ISS7): <Text weight="bold">{item.iss7}</Text> · Sẩn phù (HSS7):{' '}
                        <Text weight="bold">{item.hss7}</Text>
                      </Text>
                      {item.note && (
                        <Text variant="caption" tone="muted">
                          {item.note}
                        </Text>
                      )}
                    </View>
                    <Badge size="md" label={`${item.daily_score}/6`} tone={dailyTone(item.daily_score)} />
                  </View>
                </View>
              ))}
              {sortedHistory.length > visibleCount && (
                <Button
                  title={`Xem thêm lịch sử (còn ${sortedHistory.length - visibleCount} ngày)`}
                  variant="soft"
                  fullWidth
                  onPress={() => setVisibleCount((c) => c + 14)}
                />
              )}
            </View>
          )}
        </Card>
      </View>
      {confirmDialog}
    </Screen>
  );
}
