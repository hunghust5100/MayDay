import {
  Activity,
  ArrowRight,
  CalendarClock,
  Camera,
  ClipboardCheck,
  ScanFace,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { useSession } from '@/core/auth';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';
import { useEpisodes } from '@/features/lesions';
import { useMedia } from '@/features/media';
import { useRecords } from '@/features/medical-records';
import { useTriageHistory } from '@/features/triage';
import { useUas7Eligibility, useUas7History } from '@/features/uas7';
import { shadowStyle } from '@/shared/theme';
import type { Tone } from '@/shared/types';
import {
  Button,
  Card,
  Icon,
  IconTile,
  ProgressBar,
  StatCard,
  Text,
  WebPageHeader,
  WebStatusPill,
  type IconTileTone,
} from '@/shared/ui';
import { addDays, cn, formatDateTime, parseApiDate, toApiDate } from '@/shared/utils';

type Aas7LocalMap = Record<string, { dailyScore?: number }>;

type TrackingToolCard = {
  key: string;
  title: string;
  description: string;
  summary: string;
  icon: LucideIcon;
  tone: IconTileTone;
  statusLabel: string;
  statusTone: Tone;
  progress?: number;
  dangerAccent?: boolean;
  ctaLabel: string;
  onPress: () => void;
};

export type PatientTrackingWebViewProps = {
  onNavigateHome: () => void;
  onNavigateUas7: () => void;
  onNavigateAas7: () => void;
  onNavigateLesions: () => void;
  onNavigatePreVisit: (recordId?: number) => void;
  onNavigateTriage: () => void;
  onNavigateFollowUp: (recordId?: number) => void;
};

/**
 * Tổng quan theo dõi triệu chứng trên Desktop Web (Bệnh nhân):
 * - Dải 4 KPI tóm tắt trạng thái gần nhất
 * - Lưới 2–3 cột các công cụ theo dõi (UAS7, AAS7, Tổn thương da, Kho ảnh, Báo động đỏ, Tái khám).
 */
export function PatientTrackingWebView({
  onNavigateHome,
  onNavigateUas7,
  onNavigateAas7,
  onNavigateLesions,
  onNavigatePreVisit,
  onNavigateTriage,
  onNavigateFollowUp,
}: PatientTrackingWebViewProps) {
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const patientId = user ? (user.person_id ?? user.user_id) : undefined;
  const userId = user?.user_id ?? 0;

  const uas7Eligibility = useUas7Eligibility(Boolean(patientId));
  const uas7History = useUas7History(patientId);
  const records = useRecords({}, patientId, Boolean(patientId));
  const latestRecord = records.items[0];
  const episodes = useEpisodes(latestRecord?.medical_record_id);
  const mediaQuery = useMedia(patientId, latestRecord?.medical_record_id);
  const triageHistory = useTriageHistory(patientId);

  const [aas7Entries, setAas7Entries] = useState<Aas7LocalMap>({});

  useEffect(() => {
    let active = true;
    void secureStorage
      .getJSON<Aas7LocalMap>(`${STORAGE_KEYS.aas7LocalDiary}.${userId}`)
      .then((saved) => {
        if (active && saved) setAas7Entries(saved);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  const todayKey = toApiDate(new Date());

  const { uas7RecordedDays, uas7WeeklyTotal, scoredToday } = useMemo(() => {
    const todayDate = parseApiDate(todayKey) ?? new Date();
    const byDate = new Map(
      (uas7History.data ?? []).map((item) => [item.score_date.slice(0, 10), item]),
    );
    let days = 0;
    let total = 0;
    for (let offset = -6; offset <= 0; offset++) {
      const key = toApiDate(addDays(todayDate, offset));
      const found = byDate.get(key);
      if (found) {
        days += 1;
        total += found.daily_score;
      }
    }
    const todayFilled =
      Boolean(uas7Eligibility.data?.scored_today) || byDate.has(todayKey);
    return { uas7RecordedDays: days, uas7WeeklyTotal: total, scoredToday: todayFilled };
  }, [todayKey, uas7Eligibility.data?.scored_today, uas7History.data]);

  const { aas7RecordedDays, aas7WeeklyTotal } = useMemo(() => {
    const todayDate = parseApiDate(todayKey) ?? new Date();
    let days = 0;
    let total = 0;
    for (let offset = -6; offset <= 0; offset++) {
      const key = toApiDate(addDays(todayDate, offset));
      const found = aas7Entries[key];
      if (found && typeof found.dailyScore === 'number') {
        days += 1;
        total += found.dailyScore;
      }
    }
    return { aas7RecordedDays: days, aas7WeeklyTotal: total };
  }, [aas7Entries, todayKey]);

  const episodeList = episodes.data ?? [];
  const latestEpisode = episodeList[0];
  const photoCount = (mediaQuery.data ?? []).length;
  const latestTriage = triageHistory.data?.[0];

  const tools = useMemo<readonly TrackingToolCard[]>(
    () => [
      {
        key: 'uas7',
        title: 'Nhật ký UAS7 (7 ngày)',
        description: 'Ghi nhận điểm sẩn phù (HSS) và ngứa (ISS) mỗi ngày, hỗ trợ điền bù ngày hôm qua.',
        summary: `Đã điền ${uas7RecordedDays}/7 ngày · Tổng ${uas7WeeklyTotal}/42 điểm`,
        icon: Activity,
        tone: 'teal',
        statusLabel: scoredToday ? 'Đã chấm hôm nay' : 'Chưa chấm hôm nay',
        statusTone: scoredToday ? 'success' : 'warning',
        progress: uas7RecordedDays / 7,
        ctaLabel: scoredToday ? 'Xem hoặc cập nhật' : 'Mở nhật ký',
        onPress: onNavigateUas7,
      },
      {
        key: 'aas7',
        title: 'Nhật ký AAS7 (Phù mạch)',
        description: 'Theo dõi các đợt sưng phù 7 ngày liên tiếp theo 6 câu hỏi đánh giá.',
        summary: `Đã điền ${aas7RecordedDays}/7 ngày · Tổng ${aas7WeeklyTotal}/105 điểm (Lưu cục bộ)`,
        icon: ClipboardCheck,
        tone: 'amber',
        statusLabel: 'Bản xem trước',
        statusTone: 'warning',
        progress: aas7RecordedDays / 7,
        ctaLabel: 'Mở nhật ký AAS7',
        onPress: onNavigateAas7,
      },
      {
        key: 'lesions',
        title: 'Theo dõi tổn thương da',
        description: 'Ghi nhận từng đợt bùng phát, vị trí cơ thể và so sánh ảnh 3 mốc thời gian.',
        summary: latestEpisode
          ? `Đợt gần nhất: ${latestEpisode.name}${
              latestEpisode.occurred_at ? ` · ${formatDateTime(latestEpisode.occurred_at)}` : ''
            }`
          : 'Chưa ghi nhận đợt tổn thương nào cho bệnh án hiện tại.',
        icon: ScanFace,
        tone: 'teal',
        statusLabel: episodeList.length > 0 ? `${episodeList.length} đợt đã ghi` : 'Chưa có đợt',
        statusTone: episodeList.length > 0 ? 'primary' : 'neutral',
        ctaLabel: 'Quản lý tổn thương da',
        onPress: onNavigateLesions,
      },
      {
        key: 'photos',
        title: 'Kho ảnh tiến triển (B.9–B.10)',
        description: 'Lưu ảnh theo từng lần khám và chuẩn bị thông tin tuân thủ trước tái khám.',
        summary:
          photoCount > 0
            ? `Đã lưu ${photoCount} ảnh tiến triển trong hồ sơ gần nhất.`
            : 'Chưa có ảnh tiến triển nào được tải lên.',
        icon: Camera,
        tone: 'indigo',
        statusLabel: photoCount > 0 ? `${photoCount} ảnh` : 'Chưa có ảnh',
        statusTone: photoCount > 0 ? 'info' : 'neutral',
        ctaLabel: 'Mở kho ảnh & B.9–B.10',
        onPress: () => onNavigatePreVisit(latestRecord?.medical_record_id),
      },
      {
        key: 'triage',
        title: 'Sàng lọc khẩn cấp (Báo động đỏ)',
        description: 'Kiểm tra nhanh 4 dấu hiệu nguy cơ phản vệ và nhận hướng dẫn sơ cứu gọi 115.',
        summary: latestTriage?.completed_at
          ? `Lần gần nhất: ${formatDateTime(latestTriage.completed_at)}`
          : 'Thực hiện bất cứ lúc nào khi thấy khó thở, sưng môi lưỡi, chóng mặt.',
        icon: ShieldAlert,
        tone: 'rose',
        statusLabel: latestTriage
          ? latestTriage.has_anaphylaxis_risk
            ? 'Cảnh báo phản vệ'
            : 'An toàn'
          : 'Kiểm tra < 30s',
        statusTone: latestTriage
          ? latestTriage.has_anaphylaxis_risk
            ? 'danger'
            : 'success'
          : 'danger',
        dangerAccent: true,
        ctaLabel: 'Kiểm tra dấu hiệu ngay',
        onPress: onNavigateTriage,
      },
      {
        key: 'follow-up',
        title: 'Dặn dò bác sĩ & Tái khám',
        description: 'Xem lời dặn chăm sóc, thuốc cần ngưng trước hẹn và lịch tái khám sắp tới.',
        summary: latestRecord
          ? `Bệnh án gần nhất #${latestRecord.medical_record_id}`
          : 'Chưa có hồ sơ bệnh án để hiển thị lịch hẹn.',
        icon: CalendarClock,
        tone: 'indigo',
        statusLabel: latestRecord ? `BA #${latestRecord.medical_record_id}` : 'Chưa có BA',
        statusTone: latestRecord ? 'primary' : 'neutral',
        ctaLabel: 'Xem dặn dò & lịch hẹn',
        onPress: () => onNavigateFollowUp(latestRecord?.medical_record_id),
      },
    ],
    [
      aas7RecordedDays,
      aas7WeeklyTotal,
      episodeList.length,
      latestEpisode,
      latestRecord,
      latestTriage,
      onNavigateAas7,
      onNavigateFollowUp,
      onNavigateLesions,
      onNavigatePreVisit,
      onNavigateTriage,
      onNavigateUas7,
      photoCount,
      scoredToday,
      uas7RecordedDays,
      uas7WeeklyTotal,
    ],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-6">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Tổng quan theo dõi' },
            ]}
            title="Theo dõi triệu chứng hằng ngày"
            subtitle="Tổng hợp nhật ký UAS7, AAS7, theo dõi tổn thương da, kho ảnh tiến triển và sàng lọc dấu hiệu báo động đỏ."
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
                  title={uas7Eligibility.data?.eligible ? 'Chấm UAS7 hôm nay' : 'Mở nhật ký UAS7'}
                  size="sm"
                  leftIcon={Activity}
                  onPress={onNavigateUas7}
                />
              </>
            }
          />

          {/* Dải 4 KPI tóm tắt trạng thái gần nhất */}
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">
              <StatCard
                label="UAS7 (7 ngày gần nhất)"
                value={`${uas7WeeklyTotal}`}
                unit="/ 42đ"
                icon={Activity}
                tone="teal"
                footer={
                  <WebStatusPill
                    label={scoredToday ? `${uas7RecordedDays}/7 ngày · Đã chấm` : `${uas7RecordedDays}/7 ngày · Chưa chấm`}
                    tone={scoredToday ? 'success' : 'warning'}
                  />
                }
              />
            </View>
            <View className="min-w-[220px] flex-1">
              <StatCard
                label="AAS7 (Xem trước)"
                value={`${aas7WeeklyTotal}`}
                unit="/ 105đ"
                icon={ClipboardCheck}
                tone="amber"
                footer={
                  <WebStatusPill
                    label={`${aas7RecordedDays}/7 ngày · Lưu cục bộ`}
                    tone="warning"
                  />
                }
              />
            </View>
            <View className="min-w-[220px] flex-1">
              <StatCard
                label="Tổn thương da & Ảnh"
                value={`${episodeList.length}`}
                unit="đợt"
                icon={ScanFace}
                tone="indigo"
                footer={
                  <WebStatusPill
                    label={`${photoCount} ảnh tiến triển`}
                    tone={photoCount > 0 ? 'info' : 'neutral'}
                  />
                }
              />
            </View>
            <View className="min-w-[220px] flex-1">
              <StatCard
                label="Sàng lọc gần nhất"
                value={
                  latestTriage
                    ? latestTriage.has_anaphylaxis_risk
                      ? 'Nguy cơ'
                      : 'An toàn'
                    : 'Chưa có'
                }
                icon={ShieldAlert}
                tone="rose"
                footer={
                  <WebStatusPill
                    label={
                      latestTriage?.completed_at
                        ? formatDateTime(latestTriage.completed_at)
                        : 'Kiểm tra khi cần'
                    }
                    tone={
                      latestTriage?.has_anaphylaxis_risk
                        ? 'danger'
                        : latestTriage
                          ? 'success'
                          : 'neutral'
                    }
                  />
                }
              />
            </View>
          </View>

          {/* Lưới 2–3 cột các công cụ theo dõi */}
          <View className="-mx-2.5 flex-row flex-wrap">
            {tools.map((tool) => (
              <View key={tool.key} className="mb-5 w-1/2 px-2.5 xl:w-1/3">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tool.title}
                  onPress={tool.onPress}
                  className={cn(
                    'flex-1 justify-between gap-4 rounded-card border bg-surface p-6 active:opacity-90',
                    tool.dangerAccent
                      ? 'border-danger/35 hover:border-danger hover:bg-danger-soft/20'
                      : 'border-border hover:border-primary/50 hover:bg-primary-soft/15',
                  )}
                  style={shadowStyle.card}
                >
                  <View className="gap-3.5">
                    <View className="flex-row items-start justify-between gap-3">
                      <IconTile icon={tool.icon} tone={tool.tone} size="md" />
                      <WebStatusPill label={tool.statusLabel} tone={tool.statusTone} size="md" />
                    </View>

                    <View className="gap-1.5">
                      <Text variant="h2" className="text-[19px] leading-[26px]">
                        {tool.title}
                      </Text>
                      <Text className="text-[15px] leading-[22px] text-muted">
                        {tool.description}
                      </Text>
                    </View>
                  </View>

                  <View className="gap-3 pt-1">
                    {tool.progress !== undefined && (
                      <ProgressBar
                        value={tool.progress}
                        tone={tool.key === 'aas7' ? 'warning' : 'primary'}
                      />
                    )}
                    <Card padding="sm" className="bg-bg/80">
                      <Text className="text-[14px] leading-[20px] text-text" numberOfLines={2}>
                        {tool.summary}
                      </Text>
                    </Card>
                    <View className="flex-row items-center justify-between pt-0.5">
                      <Text
                        weight="semibold"
                        className={cn(
                          'text-[15px]',
                          tool.dangerAccent ? 'text-danger' : 'text-primary',
                        )}
                      >
                        {tool.ctaLabel}
                      </Text>
                      <Icon
                        as={ArrowRight}
                        size={18}
                        color={tool.dangerAccent ? 'danger' : 'primary'}
                      />
                    </View>
                  </View>
                </Pressable>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
