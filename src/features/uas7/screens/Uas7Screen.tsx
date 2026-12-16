import { useRouter } from 'expo-router';
import { Activity, CheckCircle2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/core/auth';
import { getSeverityColor } from '@/shared/constants';
import { FormField, ScoreScale, TextField, useZodForm, type ScoreLevel } from '@/shared/form';
import { useUnsavedChangesGuard } from '@/shared/hooks';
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
  type ScoreBar,
} from '@/shared/ui';
import { addDays, formatDate, parseApiDate, toApiDate, weekdayShort } from '@/shared/utils';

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
  { value: 0, label: 'Không' },
  { value: 1, label: 'Nhẹ' },
  { value: 2, label: 'Trung bình' },
  { value: 3, label: 'Nặng' },
];

const HSS7_LEVELS: readonly ScoreLevel[] = [
  { value: 0, label: 'Không', description: '0 nốt' },
  { value: 1, label: 'Nhẹ', description: '< 20 nốt' },
  { value: 2, label: 'Trung bình', description: '20–50 nốt' },
  { value: 3, label: 'Nặng', description: '> 50 nốt' },
];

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

/** Bệnh nhân — chấm điểm UAS7 hằng ngày và theo dõi biểu đồ 7 ngày. */
export function Uas7Screen() {
  const router = useRouter();
  const auth = useSession();
  const patientId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : undefined;

  const eligibility = useUas7Eligibility(Boolean(patientId));
  const history = useUas7History(patientId);
  const cycles = useUas7Cycles(patientId);
  const submitMutation = useCreateUas7Score();
  const updateMutation = useUpdateUas7Score();
  const createCycleMutation = useCreateUas7Cycle(patientId);
  const [editingToday, setEditingToday] = useState(false);

  const todayKey = toApiDate(new Date());

  const form = useZodForm(uas7Schema, {
    defaultValues: { note: '' },
  });
  const [visibleCount, setVisibleCount] = useState(14);

  const sortedHistory = useMemo(
    () => [...(history.data ?? [])].sort((a, b) => b.score_date.localeCompare(a.score_date)),
    [history.data],
  );

  const todayScore = useMemo(
    () => sortedHistory.find((item) => item.score_date === todayKey),
    [sortedHistory, todayKey],
  );
  const { confirmDialog } = useUnsavedChangesGuard(!todayScore && form.formState.isDirty);

  const { chartBars, weeklyTotal, recordedDays } = useMemo(() => {
    const byDate = new Map(sortedHistory.map((item) => [item.score_date, item]));
    const today = parseApiDate(todayKey) ?? new Date();
    const bars: ScoreBar[] = [];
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
    }
    return { chartBars: bars, weeklyTotal: total, recordedDays: days };
  }, [sortedHistory, todayKey]);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (eligibility.isLoading) {
    return (
      <Screen header={<AppHeader title="Thang điểm UAS7" onBack={onBack} />} scroll={false}>
        <Spinner />
      </Screen>
    );
  }

  if (eligibility.isError) {
    return (
      <Screen header={<AppHeader title="Thang điểm UAS7" onBack={onBack} />} scroll={false}>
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

  const onSubmit = form.handleSubmit((values: Uas7FormValues) => {
    if (todayScore && editingToday) {
      updateMutation.mutate(
        {
          scoreId: todayScore.id,
          iss7: values.iss7,
          hss7: values.hss7,
          note: values.note?.trim() || undefined,
        },
        {
          onSuccess: () => {
            setEditingToday(false);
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
        score_date: todayKey,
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

  return (
    <Screen header={<AppHeader title="Thang điểm UAS7" onBack={onBack} />}>
      <View className="gap-3 roomy:gap-4">
        {history.isLoading ? (
          <Spinner />
        ) : history.isError ? (
          <ErrorState title="Chưa tải được điểm hôm nay" onRetry={() => void history.refetch()} />
        ) : todayScore && !editingToday ? (
          <Card padding="lg" className="gap-2 border-success/30 bg-success-soft">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={CheckCircle2} size={20} color="success" />
                <Text variant="h3" tone="success">
                  Đã chấm điểm hôm nay
                </Text>
              </View>
              <Badge size="md" label={`${todayScore.daily_score}/6 điểm`} tone={dailyTone(todayScore.daily_score)} />
            </View>
            <Text variant="caption" tone="success">
              Ngứa (ISS7): {todayScore.iss7} · Sẩn phù (HSS7): {todayScore.hss7}
              {eligibility.data?.current_day_in_cycle ? ` · Ngày ${eligibility.data.current_day_in_cycle}/7` : ''}
            </Text>
            {todayScore.note && (
              <Text variant="caption" tone="muted">
                Ghi chú: {todayScore.note}
              </Text>
            )}
            <Button
              title="Cập nhật điểm hôm nay"
              variant="soft"
              size="sm"
              className="mt-1 self-start"
              onPress={() => {
                form.reset({
                  iss7: todayScore.iss7,
                  hss7: todayScore.hss7,
                  note: todayScore.note ?? '',
                });
                setEditingToday(true);
              }}
            />
          </Card>
        ) : eligibility.data?.eligible ? (
          <Card padding="lg" className="gap-3 roomy:gap-4">
            <View className="gap-1">
              <Text variant="h2">{editingToday ? 'Cập nhật điểm hôm nay' : 'Chấm điểm hôm nay'}</Text>
              <Text variant="caption" tone="muted">
                Ngày {formatDate(todayKey)} · Bệnh án #{eligibility.data.medical_record_id}
                {eligibility.data.current_day_in_cycle ? ` · Ngày ${eligibility.data.current_day_in_cycle}/7 chu kỳ` : ''}
              </Text>
            </View>

            <FormField
              control={form.control}
              name="iss7"
              render={(field) => (
                <ScoreScale
                  label="Mức độ ngứa (ISS7)"
                  required
                  levels={ISS7_LEVELS}
                  value={field.value}
                  onChange={field.onChange}
                  error={field.error}
                />
              )}
            />

            <FormField
              control={form.control}
              name="hss7"
              render={(field) => (
                <ScoreScale
                  label="Số lượng nốt sẩn phù (HSS7)"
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
                    : editingToday
                      ? 'Lưu cập nhật'
                      : 'Gửi kết quả hôm nay'
                }
                fullWidth
                loading={submitMutation.isPending || updateMutation.isPending}
                onPress={() => void onSubmit()}
              />
              {editingToday && (
                <Button
                  title="Hủy chỉnh sửa"
                  variant="ghost"
                  size="sm"
                  onPress={() => setEditingToday(false)}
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
            {patientId && (cycles.data?.length ?? 0) === 0 && (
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
