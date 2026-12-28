import { useRouter, type Href } from 'expo-router';
import { AlertCircle } from 'lucide-react-native';
import { View } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Icon, Screen, Text } from '@/shared/ui';

import { AlertBannerCard } from '../components/AlertBannerCard';
import { RiskSummary } from '../components/RiskSummary';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { AcuteAdviceWebView } from '../components/web/AcuteAdviceWebView';
import {
  CAP_TEMPLATE_CODE,
  getQuestionText,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { evaluateRiskScreen } from '../rules/riskRules';
import { usePatientIntake } from '../store/PatientIntakeContext';

const RETURN_TO_HOSPITAL_SIGNS = [
  'Triệu chứng nặng lên hoặc lan rộng nhanh',
  'Xuất hiện khó thở, sưng môi – lưỡi, chóng mặt',
  'Kéo dài quá 6 tuần',
];

/** Màn A.0 (Slide 7 trái): Tư vấn mức độ mày đay cấp trước khi khai báo 9 phần. */
export function AcuteAdviceScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, setLastRoute } = usePatientIntake();
  const evaluation = evaluateRiskScreen(draft);
  const templateQuery = useIntakeTemplate(CAP_TEMPLATE_CODE);
  const adviceDescription = getQuestionText(
    templateQuery.data,
    'CAP_A0_TU_VAN',
    'Bạn có thể theo dõi tại nhà và dùng thuốc theo hướng dẫn nếu đã có đơn trước đó.',
  );

  const handleStartDetails = () => {
    const target = '/patient/intake/acute/map';
    setLastRoute(target);
    router.push(target as Href);
  };

  // Slide 7 chỉ cho phép hiện tư vấn theo dõi tại nhà khi bước 3 không cảnh báo.
  if (evaluation.isHighRisk) {
    return (
      <Screen
        header={<StepProgressHeader stepLabel="BƯỚC 4/4 · MÀY ĐAY CẤP" progress={1}
          onBack={() => router.canGoBack() ? router.back() : router.replace('/patient')} />}
      >
        <View className="mx-auto w-full max-w-[840px] gap-4 pt-4">
          <RiskSummary evaluation={evaluation} />
          <Button title="Để sau" onPress={() => router.replace('/patient')} />
          <Button title="Khai báo chi tiết bệnh án" variant="outline" onPress={handleStartDetails} />
        </View>
      </Screen>
    );
  }

  if (isDesktopWeb) {
    return (
      <AcuteAdviceWebView
        adviceDescription={adviceDescription}
        signs={RETURN_TO_HOSPITAL_SIGNS}
        lastSavedAt={lastSavedAt}
        onStartDetails={handleStartDetails}
        onDefer={() => router.replace('/patient')}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        onNavigateHome={() => router.replace('/patient')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel="BƯỚC 4/4 · MÀY ĐAY CẤP"
          progress={1}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
      footer={
        <View className="gap-2">
          <Button
            title="Khai báo chi tiết bệnh án"
            fullWidth
            onPress={() => {
              const target = '/patient/intake/acute/map';
              setLastRoute(target);
              router.push(target as Href);
            }}
          />
          <Button
            title="Để sau"
            variant="ghost"
            fullWidth
            onPress={() => router.replace('/patient')}
          />
        </View>
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <AlertBannerCard
          variant="primary"
          eyebrow="KẾT QUẢ SÀNG LỌC"
          title="Mày đay cấp thông thường"
          description={adviceDescription}
        />

        <View className="gap-2.5">
          <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.6px]">
            Hãy đến cơ sở y tế nếu
          </Text>
          {RETURN_TO_HOSPITAL_SIGNS.map((item) => (
            <Card key={item} padding="md" className="flex-row items-center gap-3">
              <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning-soft">
                <Icon as={AlertCircle} size={17} color="warning" />
              </View>
              <Text weight="medium" className="flex-1 text-[15px] leading-[22px]">
                {item}
              </Text>
            </Card>
          ))}
        </View>
      </View>
    </Screen>
  );
}
