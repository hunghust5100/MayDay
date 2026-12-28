import { useRouter } from 'expo-router';
import { Activity, Bell } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import {
  getDiaryReminderSettings,
  setDailyDiaryReminder,
} from '@/core/notifications';
import { SevenDayDiaryStrip, type DiaryDayItem } from '@/features/patient-intake';
import { SwitchField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ErrorState,
  Icon,
  Screen,
  Spinner,
  StatCard,
  Text,
  toast,
  type ScoreBar,
} from '@/shared/ui';
import { addDays, cn, formatDate, parseApiDate, toApiDate, weekdayShort } from '@/shared/utils';

import { Aas7WebView } from '../components/web/Aas7WebView';
import {
  useAas7History,
  useCreateAas7Score,
  useUas7Eligibility,
  useUpdateAas7Score,
} from '../hooks/useUas7';
import type { Aas7Score } from '../types';

export type Aas7DayEntry = {
  scoreId?: number;
  date: string;
  hasEpisode: boolean | null;
  timeSlots: string[];
  physicalDiscomfort: number | null;
  dailyActivity: number | null;
  appearanceImpact: number | null;
  overallSeverity: number | null;
  dailyScore: number;
};

const TIME_SLOTS = ['0h – 8h', '8h – 16h', '16h – 0h'] as const;

const REMINDER_TIMES = [
  { hour: 20, minute: 0, label: '20:00' },
  { hour: 20, minute: 30, label: '20:30' },
  { hour: 21, minute: 0, label: '21:00' },
  { hour: 21, minute: 30, label: '21:30' },
] as const;

const DISCOMFORT_OPTS = [
  { v: 0, l: 'Không' },
  { v: 1, l: 'Nhẹ' },
  { v: 2, l: 'Vừa' },
  { v: 3, l: 'Nặng' },
] as const;

const ACTIVITY_OPTS = [
  { v: 0, l: 'Không hạn chế' },
  { v: 1, l: 'Nhẹ' },
  { v: 2, l: 'Nặng' },
  { v: 3, l: 'Không thể' },
] as const;

const APPEARANCE_OPTS = [
  { v: 0, l: 'Không' },
  { v: 1, l: 'Nhẹ' },
  { v: 2, l: 'Trung bình' },
  { v: 3, l: 'Nặng' },
] as const;

const SEVERITY_OPTS = [
  { v: 0, l: 'Không đáng kể' },
  { v: 1, l: 'Nhẹ' },
  { v: 2, l: 'Trung bình' },
  { v: 3, l: 'Nặng' },
] as const;

function blankEntry(date: string): Aas7DayEntry {
  return {
    date,
    hasEpisode: null,
    timeSlots: [],
    physicalDiscomfort: null,
    dailyActivity: null,
    appearanceImpact: null,
    overallSeverity: null,
    dailyScore: 0,
  };
}

function parseTimeSlots(raw: string | null): string[] {
  if (!raw?.trim()) return [];
  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
  const matched = parts.filter((p) => (TIME_SLOTS as readonly string[]).includes(p));
  return matched;
}

function fromApiScore(row: Aas7Score): Aas7DayEntry {
  return {
    scoreId: row.id,
    date: row.tracking_date,
    hasEpisode: row.has_swelling_episode,
    timeSlots: parseTimeSlots(row.onset_at),
    physicalDiscomfort: row.discomfort_level,
    dailyActivity: row.activity_limitation,
    appearanceImpact: row.appearance_impact,
    overallSeverity: row.overall_severity,
    dailyScore: row.daily_aas_score,
  };
}

/** Phụ lục B: Nhật ký phù mạch 7 ngày AAS7 (đồng bộ trực tiếp Backend API, thang 0–12đ/ngày, 0–84đ/tuần). */
export function Aas7Screen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const auth = useSession();
  const patientId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : 0;

  const todayKey = toApiDate(new Date());
  const yesterdayKey = toApiDate(addDays(parseApiDate(todayKey) ?? new Date(), -1));

  const eligibilityQuery = useUas7Eligibility(patientId > 0);
  const historyQuery = useAas7History(patientId > 0 ? patientId : undefined);
  const createMutation = useCreateAas7Score();
  const updateMutation = useUpdateAas7Score();

  const sortedHistory = useMemo(
    () =>
      [...(historyQuery.data ?? [])].sort((a, b) =>
        b.tracking_date.localeCompare(a.tracking_date),
      ),
    [historyQuery.data],
  );

  const entries = useMemo<Record<string, Aas7DayEntry>>(() => {
    const map: Record<string, Aas7DayEntry> = {};
    for (const row of sortedHistory) {
      if (row.tracking_date) map[row.tracking_date] = fromApiScore(row);
    }
    return map;
  }, [sortedHistory]);

  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [draftOverrides, setDraftOverrides] = useState<Record<string, Aas7DayEntry>>({});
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

  const handleReminderChange = async (
    enabled: boolean,
    hour = reminderTime.hour,
    minute = reminderTime.minute,
  ) => {
    setReminderEnabled(enabled);
    setReminderTime({ hour, minute });
    const res = await setDailyDiaryReminder({ enabled, hour, minute });
    if (enabled) {
      toast.success(
        res.scheduled
          ? `Đã bật nhắc ghi nhật ký lúc ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} mỗi tối.`
          : 'Đã lưu khung giờ nhắc mỗi tối.',
      );
    } else {
      toast.info('Đã tắt nhắc hằng tối.');
    }
  };

  const draft = draftOverrides[selectedDateKey] ?? entries[selectedDateKey] ?? blankEntry(selectedDateKey);

  const setDraft = (updater: (prev: Aas7DayEntry) => Aas7DayEntry) => {
    setDraftOverrides((prev) => {
      const current = prev[selectedDateKey] ?? entries[selectedDateKey] ?? blankEntry(selectedDateKey);
      return { ...prev, [selectedDateKey]: updater(current) };
    });
  };

  const { diaryDays, chartBars, weeklyTotal, recordedDays } = useMemo(() => {
    const today = parseApiDate(todayKey) ?? new Date();
    const strip: DiaryDayItem[] = [];
    const bars: ScoreBar[] = [];
    let total = 0;
    let days = 0;
    for (let offset = -6; offset <= 0; offset++) {
      const date = addDays(today, offset);
      const key = toApiDate(date);
      const found = entries[key];
      if (found) {
        total += found.dailyScore;
        days++;
      }
      bars.push({
        label: weekdayShort(date),
        value: found ? found.dailyScore : null,
        highlight: offset === 0,
      });
      strip.push({
        dateKey: key,
        weekday: weekdayShort(date),
        score: found ? found.dailyScore : null,
        isToday: key === todayKey,
        selectable: key === todayKey || key === yesterdayKey,
      });
    }
    return { diaryDays: strip, chartBars: bars, weeklyTotal: total, recordedDays: days };
  }, [entries, todayKey, yesterdayKey]);

  const selectDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
  };

  const computeDailyScore = (e: Aas7DayEntry) => {
    if (e.hasEpisode !== true) return 0;
    return (
      (e.physicalDiscomfort ?? 0) +
      (e.dailyActivity ?? 0) +
      (e.appearanceImpact ?? 0) +
      (e.overallSeverity ?? 0)
    );
  };

  const saving = createMutation.isPending || updateMutation.isPending;

  const handleSave = async () => {
    if (saving) return;
    if (draft.hasEpisode === null) {
      toast.info('Vui lòng chọn Có hoặc Không cho câu đầu tiên.');
      return;
    }
    if (draft.hasEpisode === true) {
      if (
        draft.physicalDiscomfort === null ||
        draft.dailyActivity === null ||
        draft.appearanceImpact === null ||
        draft.overallSeverity === null
      ) {
        toast.info('Vui lòng chấm đủ cả 4 câu hỏi mức độ nặng khi có đợt sưng phù.');
        return;
      }
    }

    const existingId = draft.scoreId ?? entries[selectedDateKey]?.scoreId;
    const onsetAt =
      draft.hasEpisode && draft.timeSlots.length > 0
        ? draft.timeSlots.join(', ').slice(0, 50)
        : undefined;

    try {
      const saved = existingId
        ? await updateMutation.mutateAsync({
            scoreId: existingId,
            has_swelling_episode: draft.hasEpisode,
            onset_at: onsetAt,
            discomfort_level: draft.hasEpisode ? draft.physicalDiscomfort! : undefined,
            activity_limitation: draft.hasEpisode ? draft.dailyActivity! : undefined,
            appearance_impact: draft.hasEpisode ? draft.appearanceImpact! : undefined,
            overall_severity: draft.hasEpisode ? draft.overallSeverity! : undefined,
          })
        : await createMutation.mutateAsync({
            record_id: eligibilityQuery.data?.medical_record_id ?? undefined,
            date: selectedDateKey,
            has_swelling_episode: draft.hasEpisode,
            onset_at: onsetAt,
            discomfort_level: draft.hasEpisode ? draft.physicalDiscomfort! : undefined,
            activity_limitation: draft.hasEpisode ? draft.dailyActivity! : undefined,
            appearance_impact: draft.hasEpisode ? draft.appearanceImpact! : undefined,
            overall_severity: draft.hasEpisode ? draft.overallSeverity! : undefined,
          });

      setDraftOverrides((prev) => {
        const next = { ...prev };
        delete next[selectedDateKey];
        return next;
      });
      toast.success(
        `Đã lưu nhật ký AAS7 ngày ${formatDate(selectedDateKey)} (${saved.daily_aas_score}/12đ).`,
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  if (isDesktopWeb) {
    return (
      <Aas7WebView
        diaryDays={diaryDays}
        selectedDateKey={selectedDateKey}
        yesterdayKey={yesterdayKey}
        draft={draft}
        entries={entries}
        weeklyTotal={weeklyTotal}
        recordedDays={recordedDays}
        liveDailyScore={computeDailyScore(draft)}
        chartBars={chartBars}
        history={sortedHistory}
        historyError={historyQuery.isError}
        onRetryHistory={() => void historyQuery.refetch()}
        isLoading={historyQuery.isLoading}
        saving={saving}
        onSelectDate={selectDate}
        onChangeDraft={setDraft}
        onSave={() => void handleSave()}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateTracking={() => router.navigate('/patient/tracking')}
        onNavigateUas7={() => router.push('/patient/uas7')}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Nhật ký AAS7 (Phù mạch)"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
    >
      <View className="gap-4 pb-8">
        {historyQuery.isError ? (
          <ErrorState
            description={getErrorMessage(historyQuery.error)}
            onRetry={() => void historyQuery.refetch()}
          />
        ) : null}

        {historyQuery.isLoading ? <Spinner className="my-4" /> : null}

        <Card padding="lg" className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text variant="h3">Dải 7 ngày AAS7</Text>
            <Badge label={`Đã điền ${recordedDays}/7 ngày`} tone="primary" dot={false} />
          </View>
          <SevenDayDiaryStrip
            days={diaryDays}
            selectedDateKey={selectedDateKey}
            onSelectDate={selectDate}
          />
        </Card>

        <Card padding="lg" className="gap-4">
          <View className="gap-2">
            <Text variant="h2" className="text-[20px] leading-[28px]">
              Trong 24 giờ qua ({formatDate(selectedDateKey)}), bạn có đợt sưng phù nào không?
            </Text>
            <View className="flex-row gap-2">
              {(
                [
                  { v: true, l: 'Có' },
                  { v: false, l: 'Không' },
                ] as const
              ).map((item) => {
                const active = draft.hasEpisode === item.v;
                return (
                  <Pressable
                    key={String(item.v)}
                    onPress={() => setDraft((p) => ({ ...p, hasEpisode: item.v }))}
                    className={cn(
                      'min-h-[46px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                    )}
                  >
                    <Text weight="semibold" tone={active ? 'primary' : 'default'}>
                      {item.l}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {draft.hasEpisode === true && (
            <>
              <View className="gap-2">
                <Text variant="label" tone="muted">
                  Thời điểm trong ngày (ghi nhận khung giờ bị sưng — không cộng điểm)
                </Text>
                <View className="flex-row gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const active = draft.timeSlots.includes(slot);
                    return (
                      <Pressable
                        key={slot}
                        onPress={() =>
                          setDraft((p) => ({
                            ...p,
                            timeSlots: active
                              ? p.timeSlots.filter((x) => x !== slot)
                              : [...p.timeSlots, slot],
                          }))
                        }
                        className={cn(
                          'min-h-[42px] flex-1 items-center justify-center rounded-input border-[1.5px] px-2',
                          active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                        )}
                      >
                        <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                          {slot}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {(
                [
                  {
                    title: 'Khó chịu về thể chất (đau, bỏng rát, ngứa)',
                    key: 'physicalDiscomfort' as const,
                    options: DISCOMFORT_OPTS,
                  },
                  {
                    title: 'Hoạt động hằng ngày',
                    key: 'dailyActivity' as const,
                    options: ACTIVITY_OPTS,
                  },
                  {
                    title: 'Ảnh hưởng đến ngoại hình',
                    key: 'appearanceImpact' as const,
                    options: APPEARANCE_OPTS,
                  },
                  {
                    title: 'Mức độ nặng chung của đợt phù',
                    key: 'overallSeverity' as const,
                    options: SEVERITY_OPTS,
                  },
                ] as const
              ).map((q) => (
                <Card key={q.key} padding="md" className="gap-2 bg-bg/60">
                  <Text weight="semibold" className="text-[15px]">
                    {q.title}
                  </Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {q.options.map((opt) => {
                      const active = draft[q.key] === opt.v;
                      return (
                        <Pressable
                          key={opt.v}
                          onPress={() => setDraft((p) => ({ ...p, [q.key]: opt.v }))}
                          className={cn(
                            'min-h-[38px] min-w-[70px] flex-1 items-center justify-center rounded-input border-[1.5px] px-2',
                            active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                          )}
                        >
                          <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                            {opt.l}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Card>
              ))}
            </>
          )}

          <Button
            title={
              selectedDateKey === yesterdayKey
                ? `Lưu bù ngày ${weekdayShort(selectedDateKey)}`
                : entries[selectedDateKey]?.scoreId
                  ? 'Cập nhật hôm nay'
                  : 'Lưu hôm nay'
            }
            fullWidth
            loading={saving}
            onPress={() => void handleSave()}
          />
        </Card>

        <StatCard
          label="Tổng điểm AAS7 (7 ngày gần nhất)"
          value={recordedDays ? weeklyTotal : '—'}
          unit={recordedDays === 7 ? '/ 84' : undefined}
          icon={Activity}
          tone="teal"
          footer={<Badge label={`Đã ghi ${recordedDays}/7 ngày`} tone="neutral" />}
        />

        {/* Nhắc ghi nhật ký mỗi tối (Slide 16) */}
        <Card padding="lg" className="gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={Bell} size={18} color="primary" />
            <Text variant="h3">Nhắc chấm điểm mỗi tối</Text>
          </View>
          <SwitchField
            label="Bật thông báo nhắc mỗi tối"
            description="Nhắc ghi nhật ký UAS7 / AAS7 hằng ngày"
            value={reminderEnabled}
            onChange={(enabled) => void handleReminderChange(enabled)}
          />
          {reminderEnabled && (
            <View className="flex-row gap-2">
              {REMINDER_TIMES.map((t) => {
                const active = reminderTime.hour === t.hour && reminderTime.minute === t.minute;
                return (
                  <Pressable
                    key={t.label}
                    onPress={() => void handleReminderChange(true, t.hour, t.minute)}
                    className={cn(
                      'min-h-[38px] flex-1 items-center justify-center rounded-input border-[1.5px]',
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
      </View>
    </Screen>
  );
}
