import { Activity, Bell, CheckCircle2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { SevenDayDiaryStrip, type DiaryDayItem } from '@/features/patient-intake';
import { APP_NAME, getSeverityColor } from '@/shared/constants';
import {
  Button,
  Card,
  Divider,
  Icon,
  ProgressBar,
  ScoreBarChart,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
  type ScoreBar,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, formatDate, weekdayShort } from '@/shared/utils';

import type { Aas7DayEntry } from '../../screens/Aas7Screen';
import type { Aas7Score } from '../../types';

const TIME_SLOTS = ['0h – 8h', '8h – 16h', '16h – 0h'] as const;

const AAS7_SCORE_QUESTIONS = [
  {
    key: 'physicalDiscomfort' as const,
    title: '3. Khó chịu về thể chất (đau, bỏng rát, ngứa)',
    options: [
      { v: 0, l: 'Không (0đ)' },
      { v: 1, l: 'Nhẹ (1đ)' },
      { v: 2, l: 'Vừa (2đ)' },
      { v: 3, l: 'Nặng (3đ)' },
    ],
  },
  {
    key: 'dailyActivity' as const,
    title: '4. Ảnh hưởng đến hoạt động hằng ngày',
    options: [
      { v: 0, l: 'Không hạn chế (0đ)' },
      { v: 1, l: 'Nhẹ (1đ)' },
      { v: 2, l: 'Nặng (2đ)' },
      { v: 3, l: 'Không thể (3đ)' },
    ],
  },
  {
    key: 'appearanceImpact' as const,
    title: '5. Ảnh hưởng đến ngoại hình',
    options: [
      { v: 0, l: 'Không (0đ)' },
      { v: 1, l: 'Nhẹ (1đ)' },
      { v: 2, l: 'Trung bình (2đ)' },
      { v: 3, l: 'Nặng (3đ)' },
    ],
  },
  {
    key: 'overallSeverity' as const,
    title: '6. Mức độ nặng chung của đợt phù',
    options: [
      { v: 0, l: 'Không đáng kể (0đ)' },
      { v: 1, l: 'Nhẹ (1đ)' },
      { v: 2, l: 'Trung bình (2đ)' },
      { v: 3, l: 'Nặng (3đ)' },
    ],
  },
] as const;

export type Aas7WebViewProps = {
  diaryDays: readonly DiaryDayItem[];
  selectedDateKey: string;
  yesterdayKey: string;
  draft: Aas7DayEntry;
  entries: Record<string, Aas7DayEntry>;
  weeklyTotal: number;
  recordedDays: number;
  liveDailyScore: number;
  chartBars: readonly ScoreBar[];
  history: readonly Aas7Score[];
  historyError: boolean;
  onRetryHistory: () => void;
  isLoading?: boolean;
  saving?: boolean;
  onSelectDate: (dateKey: string) => void;
  onChangeDraft: (updater: (prev: Aas7DayEntry) => Aas7DayEntry) => void;
  onSave: () => void;
  onNavigateHome: () => void;
  onNavigateTracking: () => void;
  onNavigateUas7: () => void;
};

/**
 * Nhật ký AAS7 (Phù mạch) trên Desktop Web — đồng bộ Backend API (thang 0–12đ/ngày, 0–84đ/7 ngày).
 */
export function Aas7WebView({
  diaryDays,
  selectedDateKey,
  yesterdayKey,
  draft,
  entries,
  weeklyTotal,
  recordedDays,
  liveDailyScore,
  chartBars,
  history,
  historyError,
  onRetryHistory,
  isLoading,
  saving,
  onSelectDate,
  onChangeDraft,
  onSave,
  onNavigateHome,
  onNavigateTracking,
  onNavigateUas7,
}: Aas7WebViewProps) {
  const isBackfillYesterday = selectedDateKey === yesterdayKey;
  const [historyPage, setHistoryPage] = useState(1);
  const HISTORY_PAGE_SIZE = 10;
  const historyTotalPages = Math.max(1, Math.ceil(history.length / HISTORY_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, historyTotalPages);
  const pagedHistory = useMemo(
    () =>
      history.slice(
        (safeHistoryPage - 1) * HISTORY_PAGE_SIZE,
        safeHistoryPage * HISTORY_PAGE_SIZE,
      ),
    [history, safeHistoryPage],
  );

  const historyColumns = useMemo<readonly WebTableColumn<Aas7Score>[]>(
    () => [
      {
        key: 'date',
        header: 'Ngày ghi nhận',
        width: 145,
        render: (item) => (
          <Text weight="semibold" className="text-[15px]">
            {formatDate(item.tracking_date)}
          </Text>
        ),
      },
      {
        key: 'episode',
        header: 'Đợt sưng phù',
        width: 145,
        align: 'center',
        render: (item) => (
          <WebStatusPill
            label={item.has_swelling_episode ? 'Có sưng phù' : 'Không có'}
            tone={item.has_swelling_episode ? 'warning' : 'success'}
            size="md"
          />
        ),
      },
      {
        key: 'onset',
        header: 'Khung giờ',
        width: 150,
        render: (item) => (
          <Text className="text-[14.5px] text-muted" numberOfLines={1}>
            {item.onset_at?.trim() || '—'}
          </Text>
        ),
      },
      {
        key: 'breakdown',
        header: 'Điểm thành phần (0–3đ)',
        flex: 1.5,
        minWidth: 220,
        render: (item) => (
          <Text className="text-[14.5px] text-muted" numberOfLines={2}>
            {item.has_swelling_episode
              ? `Khó chịu: ${item.discomfort_level ?? 0} · Sinh hoạt: ${item.activity_limitation ?? 0} · Ngoại hình: ${item.appearance_impact ?? 0} · Nặng: ${item.overall_severity ?? 0}`
              : 'Không có triệu chứng phù mạch'}
          </Text>
        ),
      },
      {
        key: 'score',
        header: 'Tổng điểm',
        width: 135,
        align: 'center',
        render: (item) => (
          <WebStatusPill
            label={`${item.daily_aas_score} / 12đ`}
            tone={
              item.daily_aas_score === 0
                ? 'success'
                : item.daily_aas_score <= 4
                  ? 'warning'
                  : 'danger'
            }
            size="md"
          />
        ),
      },
    ],
    [],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1340px] gap-6">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Tổng quan theo dõi', onPress: onNavigateTracking },
              { label: 'Nhật ký AAS7' },
            ]}
            title="Nhật ký AAS7 (Phù mạch)"
            badge={
              isLoading
                ? <WebStatusPill label="Đang tải..." tone="neutral" size="md" />
                : <WebStatusPill label="Đã kết nối máy chủ" tone="success" size="md" />
            }
            actions={
              <Button
                title="Mở nhật ký UAS7"
                variant="outline"
                size="sm"
                onPress={onNavigateUas7}
              />
            }
          />

          <WebDetailLayout
            asideWidth={440}
            stickyAside={false}
            main={
              <>
                {/* Dải 7 ngày */}
                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text variant="h2">Dải 7 ngày AAS7</Text>
                    <WebStatusPill label={`Đã điền ${recordedDays}/7 ngày`} tone="primary" size="md" />
                  </View>
                  <SevenDayDiaryStrip
                    days={diaryDays}
                    selectedDateKey={selectedDateKey}
                    onSelectDate={onSelectDate}
                  />
                  <Text className="text-[14.5px] leading-[21px] text-muted">
                    Nhấn vào ô hôm nay hoặc ngày hôm qua ({weekdayShort(yesterdayKey)}) để ghi nhận hoặc điền bù.
                  </Text>
                </Card>

                {/* Form 6 câu hỏi AAS7 */}
                <Card padding="lg" className="gap-5">
                  <View className="flex-row flex-wrap items-start justify-between gap-2">
                    <View className="gap-1">
                      <Text variant="h2">
                        1. Trong 24 giờ qua ({formatDate(selectedDateKey)}), bạn có đợt sưng phù nào không?
                      </Text>
                      <Text className="text-[15px] text-muted">
                        Nếu không có đợt sưng phù nào, tổng điểm ngày tự động là 0/12 điểm.
                      </Text>
                    </View>
                    {isBackfillYesterday ? (
                      <WebStatusPill label="Điền bù" tone="warning" size="md" />
                    ) : null}
                  </View>

                  <View className="flex-row gap-3">
                    {(
                      [
                        { v: true, l: 'Có đợt sưng phù' },
                        { v: false, l: 'Không có' },
                      ] as const
                    ).map((item) => {
                      const active = draft.hasEpisode === item.v;
                      return (
                        <Pressable
                          key={String(item.v)}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          onPress={() => onChangeDraft((p) => ({ ...p, hasEpisode: item.v }))}
                          className={cn(
                            'min-h-[54px] flex-1 flex-row items-center justify-center gap-2 rounded-card border-[1.5px] px-4',
                            active
                              ? 'border-primary bg-primary-soft'
                              : 'border-border bg-surface hover:border-primary/45',
                          )}
                        >
                          {active ? <Icon as={CheckCircle2} size={18} color="primary" /> : null}
                          <Text
                            weight="semibold"
                            className="text-[16px]"
                            tone={active ? 'primary' : 'default'}
                          >
                            {item.l}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {draft.hasEpisode === true && (
                    <View className="gap-5 pt-1">
                      <Divider />

                      {/* Câu 2: Thời điểm trong ngày */}
                      <View className="gap-2.5">
                        <Text weight="semibold" className="text-[16px] leading-[22px]">
                          2. Thời điểm xuất hiện trong ngày (ghi nhận khung giờ bị sưng — không cộng điểm)
                        </Text>
                        <View className="flex-row gap-3">
                          {TIME_SLOTS.map((slot) => {
                            const active = draft.timeSlots.includes(slot);
                            return (
                              <Pressable
                                key={slot}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: active }}
                                onPress={() =>
                                  onChangeDraft((p) => ({
                                    ...p,
                                    timeSlots: active
                                      ? p.timeSlots.filter((x) => x !== slot)
                                      : [...p.timeSlots, slot],
                                  }))
                                }
                                className={cn(
                                  'min-h-[48px] flex-1 items-center justify-center rounded-input border-[1.5px] px-3',
                                  active
                                    ? 'border-primary bg-primary-soft'
                                    : 'border-border bg-surface hover:border-primary/45',
                                )}
                              >
                                <Text
                                  weight="semibold"
                                  className="text-[15px]"
                                  tone={active ? 'primary' : 'default'}
                                >
                                  {slot}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      {/* Câu 3–6 */}
                      {AAS7_SCORE_QUESTIONS.map((q) => (
                        <View
                          key={q.key}
                          className="gap-2.5 rounded-card border border-border bg-bg/60 p-4"
                        >
                          <Text weight="semibold" className="text-[16px] leading-[23px]">
                            {q.title}
                          </Text>
                          <View className="flex-row flex-wrap gap-2.5">
                            {q.options.map((opt) => {
                              const active = draft[q.key] === opt.v;
                              return (
                                <Pressable
                                  key={opt.v}
                                  accessibilityRole="radio"
                                  accessibilityState={{ checked: active }}
                                  onPress={() => onChangeDraft((p) => ({ ...p, [q.key]: opt.v }))}
                                  className={cn(
                                    'min-h-[46px] min-w-[110px] flex-1 items-center justify-center rounded-input border-[1.5px] px-3',
                                    active
                                      ? 'border-primary bg-primary-soft'
                                      : 'border-border bg-surface hover:border-primary/45',
                                  )}
                                >
                                  <Text
                                    weight="semibold"
                                    className="text-[14.5px]"
                                    tone={active ? 'primary' : 'default'}
                                  >
                                    {opt.l}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Thanh tổng điểm ngày */}
                  <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-card border border-primary/25 bg-primary-soft/55 px-4 py-3.5">
                    <View className="gap-0.5">
                      <Text weight="semibold" className="text-[15px] text-primary-strong">
                        Tổng điểm AAS ngày {formatDate(selectedDateKey)}
                      </Text>
                      <Text className="text-[14px] text-muted">
                        Cộng 4 thành phần mức độ nặng (tối đa 12 điểm/ngày)
                      </Text>
                    </View>
                    <Text className="font-sans-extrabold text-[24px] text-primary-strong">
                      {draft.hasEpisode === null ? '—' : liveDailyScore} / 12đ
                    </Text>
                  </View>

                  <Button
                    title={
                      isBackfillYesterday
                        ? `Lưu bù ngày ${weekdayShort(selectedDateKey)}`
                        : entries[selectedDateKey]?.scoreId
                          ? `Cập nhật ngày ${formatDate(selectedDateKey)}`
                          : `Lưu nhật ký ngày ${formatDate(selectedDateKey)}`
                    }
                    loading={saving}
                    onPress={onSave}
                  />
                </Card>

                {/* Ghi chú nhắc lịch mỗi tối trên app điện thoại */}
                <Card padding="md" className="flex-row items-start gap-3 border-border bg-surface-2/75">
                  <View className="mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-input bg-primary-soft">
                    <Icon as={Bell} size={18} color="primary" />
                  </View>
                  <View className="min-w-0 flex-1 gap-1">
                    <Text weight="semibold" className="text-[15px]">
                      Nhắc điền nhật ký mỗi tối
                    </Text>
                    <Text className="text-[14.5px] leading-[21px] text-muted">
                      Thông báo nhắc lịch tự động mỗi tối chỉ hỗ trợ trên ứng dụng điện thoại {APP_NAME} (iOS / Android). Trên trình duyệt Web, bạn vẫn có thể chấm điểm hôm nay và điền bù ngày hôm qua bình thường.
                    </Text>
                  </View>
                </Card>
              </>
            }
            aside={
              <>
                {/* Tổng điểm tuần (/ 84) */}
                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <Icon as={Activity} size={20} color="primary" />
                      <Text variant="h3">Tổng điểm AAS7 (7 ngày)</Text>
                    </View>
                    <WebStatusPill label={`Đã ghi ${recordedDays}/7 ngày`} tone="neutral" size="md" />
                  </View>

                  <View className="flex-row items-baseline gap-1.5">
                    <Text className="font-sans-extrabold text-[40px] leading-[46px] text-primary-strong">
                      {recordedDays ? weeklyTotal : '—'}
                    </Text>
                    <Text className="font-sans-semibold text-[18px] text-muted">/ 84 điểm</Text>
                  </View>

                  <ProgressBar value={recordedDays / 7} tone="warning" />

                  <Text className="text-[14px] leading-[20px] text-muted">
                    Điểm tuần AAS7 là tổng điểm của 7 ngày liên tiếp (từ 0 đến 84 điểm).
                  </Text>
                </Card>

                {/* Biểu đồ 7 ngày */}
                <Card padding="lg" className="gap-3.5">
                  <Text variant="h3">Biểu đồ 7 ngày gần nhất</Text>
                  <ScoreBarChart
                    data={chartBars}
                    max={12}
                    height={176}
                    colorFor={(value) => getSeverityColor(value, 12)}
                  />
                </Card>

                {/* Tóm tắt các ngày đã lưu trong 7 ngày */}
                <Card padding="lg" className="gap-3">
                  <Text variant="h3">Các ngày đã ghi gần đây</Text>
                  <Divider />
                  {diaryDays.every((d) => !entries[d.dateKey]) ? (
                    <Text className="text-[14.5px] text-muted">
                      Chưa có ngày nào được lưu trong 7 ngày gần nhất.
                    </Text>
                  ) : (
                    <View className="gap-2.5">
                      {[...diaryDays]
                        .reverse()
                        .filter((d) => Boolean(entries[d.dateKey]))
                        .map((d) => {
                          const entry = entries[d.dateKey]!;
                          return (
                            <Pressable
                              key={d.dateKey}
                              onPress={() => {
                                if (d.selectable) onSelectDate(d.dateKey);
                              }}
                              className="flex-row items-center justify-between gap-2 rounded-input border border-border bg-bg/60 p-3"
                            >
                              <View className="min-w-0 flex-1 gap-0.5">
                                <Text weight="semibold" className="text-[15px]">
                                  {d.weekday} · {formatDate(d.dateKey)}
                                </Text>
                                <Text className="text-[13.5px] text-muted" numberOfLines={1}>
                                  {entry.hasEpisode
                                    ? entry.timeSlots.length > 0
                                      ? `Có phù (${entry.timeSlots.join(', ')})`
                                      : 'Có đợt sưng phù'
                                    : 'Không có đợt phù'}
                                </Text>
                              </View>
                              <WebStatusPill
                                label={`${entry.dailyScore}/12đ`}
                                tone={entry.dailyScore === 0 ? 'success' : entry.dailyScore <= 4 ? 'warning' : 'danger'}
                              />
                            </Pressable>
                          );
                        })}
                    </View>
                  )}
                </Card>
              </>
            }
          />

          {/* Bảng lịch sử chấm điểm AAS7 đầy đủ */}
          <View className="gap-3">
            <Text variant="h2">Lịch sử chấm điểm AAS7</Text>
            <WebDataTable
              columns={historyColumns}
              data={pagedHistory}
              keyExtractor={(item) => String(item.id)}
              loading={Boolean(isLoading)}
              skeletonRows={5}
              error={historyError}
              errorDescription="Chưa tải được lịch sử điểm AAS7."
              onRetry={onRetryHistory}
              emptyIcon={Activity}
              emptyTitle="Chưa có dữ liệu AAS7"
              emptyDescription="Các lần chấm điểm phù mạch hằng ngày sẽ được lưu và hiển thị tại đây."
              pagination={{
                page: safeHistoryPage,
                totalPages: historyTotalPages,
                pageSize: HISTORY_PAGE_SIZE,
                onPageChange: setHistoryPage,
              }}
              totalCount={history.length}
              minTableWidth={760}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
