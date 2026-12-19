import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { Badge, Button, Card, Screen, Text } from '@/shared/ui';

import { AlertBannerCard } from '../components/AlertBannerCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { ChronicOverviewWebView } from '../components/web/ChronicOverviewWebView';
import { inferChronicSubgroup } from '../rules/riskRules';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { ChronicSubgroup } from '../types';

const SUBGROUP_INFO: Record<
  ChronicSubgroup,
  {
    title: string;
    description: string;
    scales: { name: string; detail: string; badge: string }[];
  }
> = {
  csu: {
    title: 'Mày đay mạn tính tự phát (CSU)',
    description: 'Đến cơ sở y tế để quản lý và điều trị lâu dài.',
    scales: [
      { name: 'UAS7', detail: 'Hoạt động bệnh 7 ngày liên tiếp', badge: '7 ngày' },
      { name: 'UCT', detail: 'Mức kiểm soát mày đay', badge: '4 câu' },
      { name: 'AAS7', detail: 'Nếu có phù mạch kèm theo', badge: '7 ngày' },
      { name: 'AECT', detail: 'Kiểm soát phù mạch', badge: '5 câu' },
    ],
  },
  cindu: {
    title: 'Mày đay mạn tính cảm ứng (CIndU)',
    description: 'Cần test kích thích chuyên sâu (test lạnh, test áp lực) tại cơ sở chuyên khoa.',
    scales: [
      { name: 'UCT', detail: 'Mức kiểm soát mày đay', badge: '4 câu' },
    ],
  },
  csu_cindu: {
    title: 'CSU đồng mắc CIndU',
    description: 'Cần kết hợp test kích thích chuyên sâu và quản lý điều trị lâu dài.',
    scales: [
      { name: 'UAS7', detail: 'Hoạt động bệnh 7 ngày liên tiếp', badge: '7 ngày' },
      { name: 'UCT', detail: 'Mức kiểm soát mày đay', badge: '4 câu' },
      { name: 'AAS7', detail: 'Theo dõi phù mạch 7 ngày', badge: '7 ngày' },
      { name: 'AECT', detail: 'Kiểm soát phù mạch', badge: '5 câu' },
    ],
  },
  angioedema_only: {
    title: 'Phù mạch đơn thuần',
    description: 'Đến cơ sở y tế để đánh giá chuyên sâu và tìm nguyên nhân phù mạch.',
    scales: [
      { name: 'AAS7', detail: 'Theo dõi phù mạch 7 ngày', badge: '7 ngày' },
      { name: 'AECT', detail: 'Kiểm soát phù mạch', badge: '5 câu' },
    ],
  },
};

/** Màn B.0 (Slide 9 trái): Cảnh báo theo 4 phân nhóm mạn tính + thang điểm tương ứng. */
export function ChronicOverviewScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, patchChronic, setLastRoute } = usePatientIntake();
  const subgroup = draft.chronic.subgroup ?? inferChronicSubgroup(draft);
  const info = SUBGROUP_INFO[subgroup];

  const handleStart = () => {
    patchChronic((p) => ({ ...p, subgroup }));
    const target = '/patient/intake/chronic/map';
    setLastRoute(target);
    router.push(target as Href);
  };

  if (isDesktopWeb) {
    return (
      <ChronicOverviewWebView
        subgroup={subgroup}
        info={info}
        lastSavedAt={lastSavedAt}
        onStart={handleStart}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        onNavigateHome={() => router.replace('/patient')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel="NHÁNH B · MÀY ĐAY MẠN TÍNH"
          progress={0.1}
          refTag="B.0"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
      footer={
        <Button
          title="Bắt đầu bộ câu hỏi mạn tính"
          fullWidth
          onPress={() => {
            patchChronic((p) => ({ ...p, subgroup }));
            const target = '/patient/intake/chronic/map';
            setLastRoute(target);
            router.push(target as Href);
          }}
        />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <AlertBannerCard
          variant="chronic"
          eyebrow="PHÂN NHÓM DỰ KIẾN"
          title={info.title}
          description={info.description}
        />

        <View className="gap-2.5">
          <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.6px]">
            Thang điểm theo dõi tương ứng
          </Text>
          {info.scales.map((scale) => (
            <Card key={scale.name} padding="md" className="flex-row items-center justify-between gap-3">
              <View className="min-w-0 flex-1 gap-0.5">
                <Text weight="bold" className="text-[16px]">
                  {scale.name}
                </Text>
                <Text variant="caption" tone="muted" className="text-[14px]">
                  {scale.detail}
                </Text>
              </View>
              <Badge label={scale.badge} tone="primary" dot={false} />
            </Card>
          ))}
        </View>
      </View>
    </Screen>
  );
}
