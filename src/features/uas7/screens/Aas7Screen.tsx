import { useRouter } from 'expo-router';
import { Activity } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useSession } from '@/core/auth';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';
import { SevenDayDiaryStrip, type DiaryDayItem } from '@/features/patient-intake';
import { useLayoutMode } from '@/shared/hooks';
import { AppHeader, Badge, Button, Card, Screen, StatCard, Text, toast, type ScoreBar } from '@/shared/ui';
import { addDays, cn, formatDate, parseApiDate, toApiDate, weekdayShort } from '@/shared/utils';

import { Aas7WebView } from '../components/web/Aas7WebView';

export type Aas7DayEntry = {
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

/** Phụ lục B (Slide 16 phải): Nhật ký phù mạch 7 ngày AAS7 (chế độ Preview chờ BE & duyệt bản dịch). */
export function Aas7Screen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const auth = useSession();
  const userId = auth.status === 'signedIn' ? auth.user.user_id : 0;

  const todayKey = toApiDate(new Date());
  const yesterdayKey = toApiDate(addDays(parseApiDate(todayKey) ?? new Date(), -1));

  const [entries, setEntries] = useState<Record<string, Aas7DayEntry>>({});
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [draft, setDraft] = useState<Aas7DayEntry>(() => blankEntry(todayKey));

  useEffect(() => {
    let active = true;
    const key = `${STORAGE_KEYS.aas7LocalDiary}.${userId}`;
    void secureStorage.getJSON<Record<string, Aas7DayEntry>>(key).then((saved) => {
      if (!active || !saved) return;
      setEntries(saved);
      if (saved[todayKey]) setDraft(saved[todayKey]);
    });
    return () => {
      active = false;
    };
  }, [userId, todayKey]);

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
    setDraft(entries[dateKey] ?? blankEntry(dateKey));
  };

  const computeDailyScore = (e: Aas7DayEntry) => {
    if (e.hasEpisode === false) return 0;
    if (e.hasEpisode !== true) return 0;
    const slotPoints = Math.min(3, e.timeSlots.length);
    return (
      slotPoints +
      (e.physicalDiscomfort ?? 0) +
      (e.dailyActivity ?? 0) +
      (e.appearanceImpact ?? 0) +
      (e.overallSeverity ?? 0)
    );
  };

  const handleSave = async () => {
    if (draft.hasEpisode === null) {
      toast.info('Vui lòng chọn Có hoặc Không cho câu đầu tiên.');
      return;
    }
    const dailyScore = computeDailyScore(draft);
    const savedItem: Aas7DayEntry = { ...draft, date: selectedDateKey, dailyScore };
    const nextMap = { ...entries, [selectedDateKey]: savedItem };
    setEntries(nextMap);
    await secureStorage
      .setJSON(`${STORAGE_KEYS.aas7LocalDiary}.${userId}`, nextMap)
      .catch(() => {});
    toast.success(`Đã lưu nhật ký AAS7 ngày ${formatDate(selectedDateKey)} (${dailyScore}/15đ).`);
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
        onSelectDate={selectDate}
        onChangeDraft={(updater) => setDraft(updater)}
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
        <Card padding="md" className="gap-1.5 border-warning bg-warning-soft">
          <View className="flex-row items-center justify-between gap-2">
            <Text weight="bold" tone="warning">
              Bản xem trước (Chờ duyệt)
            </Text>
            <Badge label="Lưu cục bộ" tone="warning" dot={false} />
          </View>
          <Text variant="caption" tone="muted" className="text-[13px] leading-[19px]">
            Cấu trúc suy luận theo AAS7 chuẩn — đang chờ đội chuyên môn duyệt bản dịch chính thức và backend mở endpoint đồng bộ.
          </Text>
        </Card>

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
                  Thời điểm trong ngày (chọn tất cả khung giờ bị sưng)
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
                : 'Lưu hôm nay'
            }
            fullWidth
            onPress={() => void handleSave()}
          />
        </Card>

        <StatCard
          label="Tổng điểm AAS7 (7 ngày gần nhất)"
          value={recordedDays ? weeklyTotal : '—'}
          unit={recordedDays === 7 ? '/ 105' : undefined}
          icon={Activity}
          tone="teal"
          footer={<Badge label={`Đã ghi ${recordedDays}/7 ngày`} tone="neutral" />}
        />
      </View>
    </Screen>
  );
}
