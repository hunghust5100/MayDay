import { ArrowRight, CheckCircle2 } from 'lucide-react-native';
import { View } from 'react-native';

import { Badge, Card, Icon, Text, WebStatusPill } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { AlertBannerCard } from '../AlertBannerCard';
import type { ChronicSubgroup } from '../../types';
import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';

type SubgroupMeta = {
  title: string;
  description: string;
  scales: { name: string; detail: string; badge: string }[];
};

const SUBGROUP_CARDS: { key: ChronicSubgroup; shortTitle: string; hint: string }[] = [
  { key: 'csu', shortTitle: 'CSU — Mày đay mạn tự phát', hint: 'Quản lý & điều trị lâu dài' },
  { key: 'cindu', shortTitle: 'CIndU — Mày đay mạn cảm ứng', hint: 'Cần test kích thích chuyên sâu' },
  { key: 'csu_cindu', shortTitle: 'CSU đồng mắc CIndU', hint: 'Test chuyên sâu + điều trị lâu dài' },
  { key: 'angioedema_only', shortTitle: 'Phù mạch đơn thuần', hint: 'Đánh giá chuyên sâu nguyên nhân' },
];

function pairItems<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export type ChronicOverviewWebViewProps = {
  subgroup: ChronicSubgroup;
  info: SubgroupMeta;
  lastSavedAt: string | null;
  onStart: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn B.0 (Tổng quan Nhánh B — Mày đay mạn tính) trên Desktop Web:
 * - Giữ nguyên tông xanh ngọc #08665D (primary-strong), tuyệt đối KHÔNG dùng màu đen.
 * - Hiển thị phân nhóm dự kiến, thang điểm theo dõi 2 cột & tổng quan 4 phân nhóm.
 */
export function ChronicOverviewWebView({
  subgroup,
  info,
  lastSavedAt,
  onStart,
  onBack,
  onNavigateHome,
}: ChronicOverviewWebViewProps) {
  const scaleRows = pairItems(info.scales);
  const subgroupRows = pairItems(SUBGROUP_CARDS);

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Nhánh B · Phân nhóm mạn tính' },
      ]}
      title="Phân nhóm & Thang điểm theo dõi mày đay mạn"
      subtitle="Hệ thống gợi ý phân nhóm dựa trên biểu hiện tổn thương ở Bước 2–3 và đồng bộ sang bộ câu hỏi Nhánh B."
      stepLabel="NHÁNH B · MÀY ĐAY MẠN TÍNH"
      refTag="B.0"
      progress={0.1}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      primaryAction={{
        title: 'Bắt đầu bộ câu hỏi mạn tính',
        rightIcon: ArrowRight,
        onPress: onStart,
      }}
    >
      <AlertBannerCard
        variant="chronic"
        eyebrow="PHÂN NHÓM DỰ KIẾN"
        title={info.title}
        description={info.description}
      />

      <Card padding="lg" className="gap-4">
        <View className="gap-0.5">
          <Text variant="h3">Thang điểm theo dõi tương ứng</Text>
          <Text className="text-[14.5px] text-muted">
            Các thang điểm được bác sĩ sử dụng để đánh giá mức độ kiểm soát bệnh trong quá trình điều trị.
          </Text>
        </View>

        <View className="gap-3">
          {scaleRows.map((row, idx) => (
            <View key={`scale-row-${idx}`} className="flex-row gap-3.5">
              {row.map((scale) => (
                <Card
                  key={scale.name}
                  padding="md"
                  className="min-w-0 flex-1 flex-row items-center justify-between gap-3 border-primary/25 bg-primary-soft/25"
                >
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text weight="bold" tone="primary" className="text-[17px]">
                      {scale.name}
                    </Text>
                    <Text className="text-[14.5px] leading-[20px] text-muted">
                      {scale.detail}
                    </Text>
                  </View>
                  <Badge label={scale.badge} tone="primary" dot={false} />
                </Card>
              ))}
              {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
            </View>
          ))}
        </View>
      </Card>

      <Card padding="lg" className="gap-4">
        <Text variant="h3">4 phân nhóm mày đay mạn tính</Text>
        <View className="gap-3">
          {subgroupRows.map((row, idx) => (
            <View key={`sg-row-${idx}`} className="flex-row gap-3.5">
              {row.map((item) => {
                const isCurrent = item.key === subgroup;
                return (
                  <View
                    key={item.key}
                    className={cn(
                      'min-w-0 flex-1 gap-2 rounded-card border p-4',
                      isCurrent
                        ? 'border-primary bg-primary-soft/55'
                        : 'border-border bg-bg/50',
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        weight="bold"
                        tone={isCurrent ? 'primary' : 'default'}
                        className="min-w-0 flex-1 text-[15px]"
                      >
                        {item.shortTitle}
                      </Text>
                      {isCurrent ? (
                        <WebStatusPill label="Dự kiến" tone="primary" />
                      ) : null}
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      {isCurrent ? (
                        <Icon as={CheckCircle2} size={15} color="primary" />
                      ) : null}
                      <Text className="text-[14px] text-muted">{item.hint}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </Card>
    </IntakeWebWizardShell>
  );
}
