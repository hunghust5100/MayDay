import { Activity, Bell, CalendarDays, CheckCircle2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Pressable, ScrollView, View } from 'react-native';

import { SevenDayDiaryStrip, type DiaryDayItem } from '@/features/patient-intake';
import { getSeverityColor } from '@/shared/constants';
import { FormField, TextField, type ScoreLevel } from '@/shared/form';
import type { Tone } from '@/shared/types';
import {
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  ProgressBar,
  ScoreBarChart,
  Spinner,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
  type ScoreBar,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, formatDate, weekdayShort } from '@/shared/utils';

import type { Uas7FormValues } from '../../schemas';
import type { Uas7Cycle, Uas7Score } from '../../types';

export type Uas7WebViewProps = {
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  eligible: boolean;
  medicalRecordId: number | null;
  canStartCycle: boolean;
  creatingCycle: boolean;
  onStartCycle: () => void;
  diaryDays: readonly DiaryDayItem[];
  selectedDateKey: string;
  yesterdayKey: string;
  onSelectDate: (dateKey: string) => void;
  selectedScore?: Uas7Score;
  editingSelected: boolean;
  onStartEditSelected: () => void;
  onCancelEditSelected: () => void;
  form: UseFormReturn<Uas7FormValues>;
  hssLevels: readonly ScoreLevel[];
  issLevels: readonly ScoreLevel[];
  submitting: boolean;
  onSubmit: () => void;
  weeklyTotal: number;
  recordedDays: number;
  weekBadge: { label: string; tone: Tone };
  chartBars: readonly ScoreBar[];
  cycles: readonly Uas7Cycle[];
  cyclesLoading: boolean;
  history: readonly Uas7Score[];
  historyLoading: boolean;
  historyError: boolean;
  onRetryHistory: () => void;
  visibleCount: number;
  onLoadMoreHistory: () => void;
  onNavigateHome: () => void;
  onNavigateTracking: () => void;
  onNavigateAas7: () => void;
};

function dailyTone(score: number): Tone {
  if (score <= 1) return 'success';
  if (score <= 3) return 'info';
  if (score <= 4) return 'warning';
  return 'danger';
}

function cycleStatusMeta(status: string): { label: string; tone: Tone } {
  const normalized = status.toLowerCase();
  if (normalized === 'active' || normalized === 'in_progress') {
    return { label: 'Đang theo dõi', tone: 'primary' };
  }
  if (normalized === 'completed' || normalized === 'done') {
    return { label: 'Hoàn thành', tone: 'success' };
  }
  return { label: status || 'Chu kỳ', tone: 'neutral' };
}

function HorizontalScoreSelector({
  label,
  required,
  levels,
  value,
  onChange,
  error,
}: {
  label: string;
  required?: boolean;
  levels: readonly ScoreLevel[];
  value: number | null | undefined;
  onChange: (value: number) => void;
  error?: string;
}) {
  return (
    <View className="gap-2.5">
      <Text weight="semibold" className="text-[16px] leading-[22px]">
        {label}
        {required ? <Text className="text-danger"> *</Text> : null}
      </Text>
      <View accessibilityRole="radiogroup" className="flex-row gap-3">
        {levels.map((item) => {
          const selected = item.value === value;
          const color = item.color ?? getSeverityColor(item.value, 3);
          return (
            <Pressable
              key={item.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${item.value} điểm${item.label ? `, ${item.label}` : ''}`}
              onPress={() => onChange(item.value)}
              className={cn(
                'min-h-[108px] flex-1 items-center justify-center gap-2 rounded-card border-[1.5px] px-3 py-3.5 hover:border-primary/50 active:opacity-85',
                selected ? 'bg-surface' : 'border-border bg-bg/50',
              )}
              style={
                selected
                  ? {
                      borderColor: color,
                      borderWidth: 2,
                      backgroundColor: `${color}14`,
                    }
                  : undefined
              }
            >
              <View
                className="h-9 w-9 items-center justify-center rounded-full"
                style={{ backgroundColor: color }}
              >
                <Text weight="extrabold" tone="inverse" className="text-[16px]">
                  {item.value}
                </Text>
              </View>
              {item.label ? (
                <Text
                  weight="semibold"
                  align="center"
                  className="text-[14.5px] leading-[20px]"
                  numberOfLines={2}
                >
                  {item.label}
                </Text>
              ) : null}
              {item.description ? (
                <Text align="center" tone="muted" className="text-[13px] leading-[18px]" numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const UAS7_GUIDE_BANDS = [
  { range: '0đ', label: 'Không có triệu chứng', tone: 'success' as const },
  { range: '1 – 6đ', label: 'Kiểm soát tốt', tone: 'success' as const },
  { range: '7 – 15đ', label: 'Nhẹ', tone: 'info' as const },
  { range: '16 – 27đ', label: 'Trung bình', tone: 'warning' as const },
  { range: '28 – 42đ', label: 'Nặng', tone: 'danger' as const },
];

/**
 * Nhật ký UAS7 trên Desktop Web:
 * - Bố cục 2 cột: Trái (Dải 7 ngày + Form chấm HSS/ISS ngang + ghi chú thông báo Web), Phải (Tổng điểm /42 + Biểu đồ + Chu kỳ)
 * - Bảng lịch sử chấm điểm đầy đủ bên dưới.
 */
export function Uas7WebView({
  loading,
  error,
  onRetry,
  eligible,
  medicalRecordId,
  canStartCycle,
  creatingCycle,
  onStartCycle,
  diaryDays,
  selectedDateKey,
  yesterdayKey,
  onSelectDate,
  selectedScore,
  editingSelected,
  onStartEditSelected,
  onCancelEditSelected,
  form,
  hssLevels,
  issLevels,
  submitting,
  onSubmit,
  weeklyTotal,
  recordedDays,
  weekBadge,
  chartBars,
  cycles,
  cyclesLoading,
  history,
  historyLoading,
  historyError,
  onRetryHistory,
  onNavigateHome,
  onNavigateTracking,
  onNavigateAas7,
}: Uas7WebViewProps) {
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
  const [watchedHss, watchedIss] = useWatch({
    control: form.control,
    name: ['hss7', 'iss7'],
  });
  const liveDailyScore =
    typeof watchedHss === 'number' && typeof watchedIss === 'number'
      ? watchedHss + watchedIss
      : typeof watchedHss === 'number'
        ? watchedHss
        : typeof watchedIss === 'number'
          ? watchedIss
          : null;

  const isBackfillYesterday = selectedDateKey === yesterdayKey;

  const historyColumns = useMemo<readonly WebTableColumn<Uas7Score>[]>(
    () => [
      {
        key: 'date',
        header: 'Ngày ghi nhận',
        width: 150,
        render: (item) => (
          <Text weight="semibold" className="text-[15px]">
            {formatDate(item.score_date)}
          </Text>
        ),
      },
      {
        key: 'hss',
        header: 'Sẩn phù (HSS)',
        width: 140,
        align: 'center',
        render: (item) => (
          <Text className="text-[15px] text-text">
            <Text weight="bold">{item.hss7}</Text> / 3đ
          </Text>
        ),
      },
      {
        key: 'iss',
        header: 'Ngứa (ISS)',
        width: 130,
        align: 'center',
        render: (item) => (
          <Text className="text-[15px] text-text">
            <Text weight="bold">{item.iss7}</Text> / 3đ
          </Text>
        ),
      },
      {
        key: 'daily',
        header: 'Tổng điểm ngày',
        width: 150,
        align: 'center',
        render: (item) => (
          <WebStatusPill
            label={`${item.daily_score} / 6 điểm`}
            tone={dailyTone(item.daily_score)}
            size="md"
          />
        ),
      },
      {
        key: 'note',
        header: 'Ghi chú',
        flex: 1.5,
        minWidth: 200,
        render: (item) => (
          <Text className="text-[15px] text-muted" numberOfLines={2}>
            {item.note || '—'}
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
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1340px] gap-6">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Tổng quan theo dõi', onPress: onNavigateTracking },
              { label: 'Nhật ký UAS7' },
            ]}
            title="Nhật ký UAS7 (7 ngày)"
            actions={
              <Button
                title="Mở nhật ký AAS7"
                variant="outline"
                size="sm"
                onPress={onNavigateAas7}
              />
            }
          />

          {loading ? (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          ) : error ? (
            <Card padding="lg">
              <ErrorState onRetry={onRetry} />
            </Card>
          ) : (
            <>
              <WebDetailLayout
                asideWidth={440}
                stickyAside={false}
                main={
                  <>
                    {/* Dải 7 ngày gần nhất */}
                    <Card padding="lg" className="gap-3.5">
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <Text variant="h2">Dải 7 ngày gần nhất</Text>
                        <WebStatusPill
                          label={`Đã điền ${recordedDays}/7 ngày`}
                          tone="primary"
                          size="md"
                        />
                      </View>
                      <SevenDayDiaryStrip
                        days={diaryDays}
                        selectedDateKey={selectedDateKey}
                        onSelectDate={onSelectDate}
                      />
                      <Text className="text-[14.5px] leading-[21px] text-muted">
                        Nhấn vào ô hôm nay hoặc ngày hôm qua ({weekdayShort(yesterdayKey)}) để chấm điểm mới hoặc điền bù.
                      </Text>
                    </Card>

                    {/* Form chấm điểm / Kết quả ngày đã chọn */}
                    {historyLoading ? (
                      <Card padding="lg" className="items-center py-10">
                        <Spinner />
                      </Card>
                    ) : historyError ? (
                      <Card padding="lg">
                        <ErrorState title="Chưa tải được điểm" onRetry={onRetryHistory} />
                      </Card>
                    ) : selectedScore && !editingSelected ? (
                      <Card padding="lg" className="gap-3.5 border-success/35 bg-success-soft/80">
                        <View className="flex-row flex-wrap items-center justify-between gap-3">
                          <View className="flex-row items-center gap-2.5">
                            <Icon as={CheckCircle2} size={22} color="success" />
                            <Text variant="h2" tone="success">
                              {isBackfillYesterday
                                ? `Đã ghi điểm hôm qua (${formatDate(selectedDateKey)})`
                                : `Đã chấm điểm hôm nay (${formatDate(selectedDateKey)})`}
                            </Text>
                          </View>
                          <WebStatusPill
                            label={`${selectedScore.daily_score} / 6 điểm`}
                            tone={dailyTone(selectedScore.daily_score)}
                            size="md"
                          />
                        </View>

                        <View className="flex-row flex-wrap gap-3">
                          <View className="min-w-[180px] flex-1 rounded-input bg-surface p-3.5">
                            <Text className="text-[14px] text-muted">Sẩn phù (HSS)</Text>
                            <Text className="mt-0.5 font-sans-extrabold text-[22px] text-text">
                              {selectedScore.hss7} / 3đ
                            </Text>
                          </View>
                          <View className="min-w-[180px] flex-1 rounded-input bg-surface p-3.5">
                            <Text className="text-[14px] text-muted">Ngứa (ISS)</Text>
                            <Text className="mt-0.5 font-sans-extrabold text-[22px] text-text">
                              {selectedScore.iss7} / 3đ
                            </Text>
                          </View>
                        </View>

                        {selectedScore.note ? (
                          <View className="rounded-input bg-surface p-3.5">
                            <Text className="text-[15px] leading-[22px] text-text">
                              <Text weight="semibold">Ghi chú: </Text>
                              {selectedScore.note}
                            </Text>
                          </View>
                        ) : null}

                        <View className="pt-1">
                          <Button
                            title="Cập nhật điểm ngày này"
                            variant="soft"
                            className="self-start"
                            onPress={onStartEditSelected}
                          />
                        </View>
                      </Card>
                    ) : eligible ? (
                      <Card padding="lg" className="gap-5">
                        <View className="flex-row flex-wrap items-start justify-between gap-2">
                          <View className="gap-1">
                            <Text variant="h2">
                              {editingSelected
                                ? `Cập nhật điểm (${weekdayShort(selectedDateKey)})`
                                : isBackfillYesterday
                                  ? `Điền bù ngày hôm qua (${weekdayShort(selectedDateKey)})`
                                  : `Chấm điểm hôm nay (${weekdayShort(selectedDateKey)})`}
                            </Text>
                            <Text className="text-[15px] text-muted">
                              Ngày {formatDate(selectedDateKey)} · Bệnh án #{medicalRecordId}
                            </Text>
                          </View>
                          {isBackfillYesterday ? (
                            <WebStatusPill label="Điền bù" tone="warning" size="md" />
                          ) : null}
                        </View>

                        <FormField
                          control={form.control}
                          name="hss7"
                          render={(field) => (
                            <HorizontalScoreSelector
                              label="Hôm nay bạn có bao nhiêu nốt sẩn phù? (HSS)"
                              required
                              levels={hssLevels}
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
                            <HorizontalScoreSelector
                              label="Mức độ ngứa hôm nay (ISS)"
                              required
                              levels={issLevels}
                              value={field.value}
                              onChange={field.onChange}
                              error={field.error}
                            />
                          )}
                        />

                        {/* Thanh tổng điểm ngày tự tính */}
                        <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-card border border-primary/25 bg-primary-soft/55 px-4 py-3.5">
                          <View className="gap-0.5">
                            <Text weight="semibold" className="text-[15px] text-primary-strong">
                              Tổng điểm UAS ngày {formatDate(selectedDateKey)}
                            </Text>
                            <Text className="text-[14px] text-muted">
                              Công thức: Sẩn phù (HSS: {typeof watchedHss === 'number' ? watchedHss : '—'}) + Ngứa (ISS:{' '}
                              {typeof watchedIss === 'number' ? watchedIss : '—'})
                            </Text>
                          </View>
                          <View className="flex-row items-center gap-2.5">
                            <Text className="font-sans-extrabold text-[24px] text-primary-strong">
                              {liveDailyScore !== null ? `${liveDailyScore} / 6đ` : '— / 6đ'}
                            </Text>
                            {liveDailyScore !== null && (
                              <WebStatusPill
                                label={
                                  liveDailyScore === 0
                                    ? 'Không triệu chứng'
                                    : liveDailyScore <= 2
                                      ? 'Nhẹ'
                                      : liveDailyScore <= 4
                                        ? 'Trung bình'
                                        : 'Nặng'
                                }
                                tone={dailyTone(liveDailyScore)}
                              />
                            )}
                          </View>
                        </View>

                        <FormField
                          control={form.control}
                          name="note"
                          render={(field) => (
                            <TextField
                              label="Ghi chú thêm (không bắt buộc)"
                              placeholder="Triệu chứng nổi bật, yếu tố kích phát hoặc thuốc đã dùng..."
                              multiline
                              value={field.value}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              error={field.error}
                            />
                          )}
                        />

                        <View className="flex-row flex-wrap items-center gap-3">
                          <Button
                            title={
                              submitting
                                ? 'Đang gửi...'
                                : editingSelected
                                  ? 'Lưu cập nhật'
                                  : `Lưu điểm ngày ${weekdayShort(selectedDateKey)}`
                            }
                            loading={submitting}
                            onPress={onSubmit}
                          />
                          {editingSelected ? (
                            <Button
                              title="Hủy chỉnh sửa"
                              variant="ghost"
                              onPress={onCancelEditSelected}
                            />
                          ) : null}
                        </View>
                      </Card>
                    ) : (
                      <Card padding="lg" className="gap-3 border-warning/40 bg-warning-soft">
                        <Text variant="h3" tone="warning">
                          Chưa đủ điều kiện chấm điểm UAS7
                        </Text>
                        <Text className="text-[15px] leading-[22px] text-text">
                          Bạn cần có bệnh án mề đay mạn tính đang hoạt động và chu kỳ 7 ngày để ghi nhận điểm hằng ngày.
                        </Text>
                        {canStartCycle ? (
                          <Button
                            title="Bắt đầu chu kỳ 7 ngày"
                            variant="soft"
                            className="self-start"
                            loading={creatingCycle}
                            onPress={onStartCycle}
                          />
                        ) : null}
                      </Card>
                    )}

                    {/* Ghi chú nhẹ cho phần thông báo cục bộ trên trình duyệt Web */}
                    <Card padding="md" className="flex-row items-start gap-3 border-border bg-surface-2/75">
                      <View className="mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-input bg-primary-soft">
                        <Icon as={Bell} size={18} color="primary" />
                      </View>
                      <View className="min-w-0 flex-1 gap-1">
                        <Text weight="semibold" className="text-[15px]">
                          Nhắc điền nhật ký mỗi tối
                        </Text>
                        <Text className="text-[14.5px] leading-[21px] text-muted">
                          Thông báo nhắc lịch tự động mỗi tối chỉ hỗ trợ trên ứng dụng điện thoại DrMayDay (iOS / Android). Trên trình duyệt Web, bạn vẫn có thể chấm điểm hôm nay và điền bù ngày hôm qua bình thường.
                        </Text>
                      </View>
                    </Card>
                  </>
                }
                aside={
                  <>
                    {/* Tổng điểm tuần (/ 42) */}
                    <Card padding="lg" className="gap-3.5">
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-2">
                          <Icon as={Activity} size={20} color="primary" />
                          <Text variant="h3">Tổng điểm tuần UAS7</Text>
                        </View>
                        <WebStatusPill
                          label={recordedDays === 7 ? weekBadge.label : `Đã ghi ${recordedDays}/7 ngày`}
                          tone={recordedDays === 7 ? weekBadge.tone : 'neutral'}
                          size="md"
                        />
                      </View>

                      <View className="flex-row items-baseline gap-1.5">
                        <Text className="font-sans-extrabold text-[40px] leading-[46px] text-primary-strong">
                          {recordedDays ? weeklyTotal : '—'}
                        </Text>
                        <Text className="font-sans-semibold text-[18px] text-muted">/ 42 điểm</Text>
                      </View>

                      <ProgressBar value={recordedDays / 7} tone="primary" />

                      <Divider />

                      <View className="gap-1.5">
                        <Text variant="caption" weight="semibold" tone="muted">
                          Thang phân loại mức độ UAS7 (7 ngày)
                        </Text>
                        <View className="gap-1.5 pt-1">
                          {UAS7_GUIDE_BANDS.map((band) => (
                            <View key={band.range} className="flex-row items-center justify-between">
                              <Text className="text-[14px] text-muted">{band.label}</Text>
                              <WebStatusPill label={band.range} tone={band.tone} />
                            </View>
                          ))}
                        </View>
                      </View>
                    </Card>

                    {/* Biểu đồ 7 ngày gần nhất */}
                    <Card padding="lg" className="gap-3.5">
                      <Text variant="h3">Biểu đồ 7 ngày gần nhất</Text>
                      <ScoreBarChart
                        data={chartBars}
                        max={6}
                        height={176}
                        colorFor={(value) => getSeverityColor(value, 6)}
                      />
                    </Card>

                    {/* Lịch sử chu kỳ UAS7 */}
                    <Card padding="lg" className="gap-3">
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-row items-center gap-2">
                          <Icon as={CalendarDays} size={18} color="primary" />
                          <Text variant="h3">Chu kỳ theo dõi</Text>
                        </View>
                        <WebStatusPill label={`${cycles.length} chu kỳ`} tone="neutral" />
                      </View>

                      {cyclesLoading ? (
                        <View className="items-center py-4">
                          <Spinner />
                        </View>
                      ) : cycles.length === 0 ? (
                        <View className="gap-2.5 rounded-input bg-bg p-3.5">
                          <Text className="text-[14.5px] leading-[21px] text-muted">
                            Chưa có chu kỳ 7 ngày nào được khởi tạo.
                          </Text>
                          {canStartCycle ? (
                            <Button
                              title="Bắt đầu chu kỳ 7 ngày"
                              size="sm"
                              variant="soft"
                              loading={creatingCycle}
                              onPress={onStartCycle}
                            />
                          ) : null}
                        </View>
                      ) : (
                        <View className="gap-2.5">
                          {cycles.slice(0, 5).map((cycle, index) => {
                            const meta = cycleStatusMeta(cycle.cycle_status);
                            return (
                              <View
                                key={cycle.cycle_id}
                                className="gap-1.5 rounded-input border border-border bg-bg/60 p-3"
                              >
                                <View className="flex-row items-center justify-between gap-2">
                                  <Text weight="semibold" className="text-[15px]">
                                    Chu kỳ #{cycles.length - index}
                                  </Text>
                                  <WebStatusPill label={meta.label} tone={meta.tone} />
                                </View>
                                <Text className="text-[14px] text-muted">
                                  Từ {formatDate(cycle.start_date)}
                                  {cycle.end_date ? ` → ${formatDate(cycle.end_date)}` : ' (Đang mở)'}
                                </Text>
                                {cycle.eligible_day_count != null ? (
                                  <Text className="text-[13.5px] text-subtle">
                                    Số ngày hợp lệ: {cycle.eligible_day_count}/7 ngày
                                  </Text>
                                ) : null}
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </Card>
                  </>
                }
              />

              {/* Bảng lịch sử chấm điểm đầy đủ */}
              <View className="gap-3">
                <Text variant="h2">Lịch sử chấm điểm UAS7</Text>
                <WebDataTable
                  columns={historyColumns}
                  data={pagedHistory}
                  keyExtractor={(item) => String(item.id)}
                  loading={historyLoading}
                  skeletonRows={5}
                  error={historyError}
                  errorDescription="Chưa tải được lịch sử điểm UAS7."
                  onRetry={onRetryHistory}
                  emptyIcon={Activity}
                  emptyTitle="Chưa có dữ liệu UAS7"
                  emptyDescription="Các lần chấm điểm hằng ngày sẽ được lưu và hiển thị tại đây."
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
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
