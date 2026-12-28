import { useRouter } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { ImagePickerField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Icon, Screen, Text, toast } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { LesionTypeIllustration } from '../components/LesionTypeIllustration';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { ClassifyStepWebView } from '../components/web/ClassifyStepWebView';
import {
  getOptionText,
  getQuestionText,
  MAN_TEMPLATE_CODE,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { LesionKind, WhealDurationChoice } from '../types';
import { classificationSteps } from '../utils/intakeSteps';

const LESION_OPTION_MAP: { value: LesionKind; templateValue: string; fallbackTitle: string; description: string }[] = [
  {
    value: 'wheal',
    templateValue: 'san_phu',
    fallbackTitle: 'Mày đay',
    description: 'Sẩn đỏ, gồ lên bề mặt da, rất ngứa',
  },
  {
    value: 'angioedema',
    templateValue: 'phu_mach',
    fallbackTitle: 'Phù mạch',
    description: 'Sưng nề sâu ở môi, mắt, mặt, tay chân, ít ngứa hơn',
  },
  {
    value: 'both',
    templateValue: 'ca_hai',
    fallbackTitle: 'Cả hai',
    description: 'Vừa nổi sẩn ngứa, vừa có vùng sưng nề',
  },
];

const DURATION_OPTION_MAP: { value: WhealDurationChoice; templateValue: string; fallbackLabel: string }[] = [
  { value: 'lt_1h', templateValue: 'duoi_1h', fallbackLabel: 'Dưới 1 giờ' },
  { value: '1_24h', templateValue: '1_24h', fallbackLabel: '1 – 24 giờ' },
  { value: 'gt_24h', templateValue: 'tren_24h', fallbackLabel: 'Trên 24 giờ' },
];

/** Bước 2/4 (Slide 5): Phân biệt loại tổn thương, tải ảnh dùng chung và ngưỡng 6 tuần. */
export function ClassifyStepScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, patchRisk, patchClassify, patchChronic, setLastRoute } = usePatientIntake();
  const [subStep, setSubStep] = useState<1 | 2 | 3>(1);
  const templateQuery = useIntakeTemplate(MAN_TEMPLATE_CODE);
  const manTemplate = templateQuery.data;

  const lesionChoices = useMemo(
    () =>
      LESION_OPTION_MAP.map((item) => ({
        value: item.value,
        title: getOptionText(manTemplate, 'MAN_S2_LOAI_TON_THUONG', item.templateValue, item.fallbackTitle),
        description: item.description,
      })),
    [manTemplate],
  );

  const durationChoices = useMemo(
    () =>
      DURATION_OPTION_MAP.map((item) => ({
        value: item.value,
        label: getOptionText(manTemplate, 'MAN_S2_THOI_GIAN_TON_TAI', item.templateValue, item.fallbackLabel),
      })),
    [manTemplate],
  );

  const durationQuestionTitle = getQuestionText(
    manTemplate,
    'MAN_S2_THOI_GIAN_TON_TAI',
    'Mỗi nốt sẩn phù đơn lẻ thường biến mất trong bao lâu?',
  );

  const { lesionKind, photos, over6Weeks, whealDuration, branch } = draft.classify;

  const changePhotos = (nextPhotos: typeof photos) => {
    patchClassify({ photos: nextPhotos });
    patchRisk((prev) => ({ ...prev, photoTrend: null }));
  };

  const handleBack = () => {
    if (subStep > 1) {
      setSubStep((s) => (s - 1) as 1 | 2 | 3);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/patient');
  };

  const handleNext = () => {
    if (subStep === 1) {
      if (!lesionKind) {
        toast.info('Vui lòng chọn biểu hiện bạn đang gặp.');
        return;
      }
      setSubStep(2);
      return;
    }
    if (subStep === 2) {
      setSubStep(3);
      return;
    }
    if (over6Weeks === null) {
      toast.info('Vui lòng cho biết tình trạng đã kéo dài trên 6 tuần chưa.');
      return;
    }
    const resolvedBranch = over6Weeks ? 'MAN' : 'CAP';
    patchClassify({ branch: resolvedBranch });
    if (resolvedBranch === 'MAN' && lesionKind) {
      patchChronic((prev) => ({
        ...prev,
        b2Manifestation: prev.b2Manifestation ?? lesionKind,
      }));
    }
    setLastRoute('/patient/intake/risk-screen');
    router.push('/patient/intake/risk-screen');
  };

  const stepMeta = classificationSteps[subStep];

  if (isDesktopWeb) {
    return (
      <ClassifyStepWebView
        subStep={subStep}
        lesionChoices={lesionChoices}
        durationChoices={durationChoices}
        lesionKind={lesionKind}
        photos={photos}
        over6Weeks={over6Weeks}
        whealDuration={whealDuration}
        branch={branch}
        lastSavedAt={lastSavedAt}
        onSelectSubStep={setSubStep}
        onSelectLesionKind={(next) => patchClassify({ lesionKind: next })}
        onChangePhotos={changePhotos}
        onSelectOver6Weeks={(nextOver6) =>
          patchClassify({ over6Weeks: nextOver6, branch: nextOver6 ? 'MAN' : 'CAP' })
        }
        onSelectWhealDuration={(nextDuration) => patchClassify({ whealDuration: nextDuration })}
        onBack={handleBack}
        onNext={handleNext}
        onNavigateHome={() => router.replace('/patient')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel={stepMeta.label}
          progress={stepMeta.progress}
          onBack={handleBack}
        />
      }
      footer={
        <Button
          title={subStep === 3 ? 'Tiếp tục sang Bước 3' : 'Tiếp tục'}
          fullWidth
          onPress={handleNext}
        />
      }
    >
      {subStep === 1 && (
        <View className="gap-4 pb-6 pt-2">
          <View className="gap-1.5">
            <Text variant="h1" className="text-[23px] leading-[31px]">
              Bạn bị nổi sẩn đỏ ngứa, hay sưng nề da không ngứa, hay cả hai?
            </Text>
            <Text tone="muted" className="text-[15px] leading-[22px]">
              Chọn hình ảnh gần giống nhất với biểu hiện bạn gặp phải.
            </Text>
          </View>

          <View className="gap-3">
            {lesionChoices.map((item) => (
              <SelectableOptionCard
                key={item.value}
                mode="single"
                title={item.title}
                description={item.description}
                selected={lesionKind === item.value}
                leading={<LesionTypeIllustration kind={item.value} />}
                onPress={() => patchClassify({ lesionKind: item.value })}
              />
            ))}
          </View>
        </View>
      )}

      {subStep === 2 && (
        <View className="gap-4 pb-6 pt-2">
          <View className="gap-1.5">
            <Text variant="h1" className="text-[23px] leading-[31px]">
              Chụp hoặc tải ảnh tổn thương của bạn lên
            </Text>
            <Text tone="muted" className="text-[15px] leading-[22px]">
              Ảnh này sẽ được dùng lại để đối chiếu tiến triển ở Bước 3 và trong bệnh án chi tiết.
            </Text>
          </View>

          <Card padding="lg" className="gap-3 border-dashed border-primary/50 bg-primary-soft/25">
            <View className="flex-row items-start gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-input bg-primary">
                <Icon as={Camera} size={20} color="on-primary" />
              </View>
              <View className="flex-1 gap-0.5">
                <Text weight="semibold" tone="primary" className="text-[15px]">
                  Hướng dẫn chụp rõ nét
                </Text>
                <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                  Chụp vuông góc, đủ sáng, lấy cả vùng da lành xung quanh để bác sĩ dễ so sánh kích thước.
                </Text>
              </View>
            </View>
          </Card>

          <ImagePickerField
            label="Ảnh vùng da tổn thương (tối đa 5 ảnh)"
            hint="Nếu lúc này nốt đã lặn hết, bạn có thể nhấn Tiếp tục để bỏ qua."
            value={photos}
            max={5}
            onChange={changePhotos}
          />
        </View>
      )}

      {subStep === 3 && (
        <View className="gap-5 pb-6 pt-2">
          <View className="gap-3">
            <Text variant="h1" className="text-[23px] leading-[31px]">
              Tình trạng của bạn đã kéo dài trên 6 tuần chưa?
            </Text>
            <View className="flex-row gap-3">
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: over6Weeks === true }}
                onPress={() => patchClassify({ over6Weeks: true, branch: 'MAN' })}
                className={cn(
                  'min-h-[76px] flex-1 items-center justify-center gap-1 rounded-card border-[1.5px] p-3 active:opacity-80',
                  over6Weeks === true ? 'border-primary bg-primary-soft/65' : 'border-border bg-surface',
                )}
              >
                <Text variant="h3" tone={over6Weeks === true ? 'primary' : 'default'}>
                  Rồi
                </Text>
                <Text variant="caption" tone={over6Weeks === true ? 'primary' : 'muted'}>
                  ≥ 6 tuần
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: over6Weeks === false }}
                onPress={() => patchClassify({ over6Weeks: false, branch: 'CAP' })}
                className={cn(
                  'min-h-[76px] flex-1 items-center justify-center gap-1 rounded-card border-[1.5px] p-3 active:opacity-80',
                  over6Weeks === false ? 'border-primary bg-primary-soft/65' : 'border-border bg-surface',
                )}
              >
                <Text variant="h3" tone={over6Weeks === false ? 'primary' : 'default'}>
                  Chưa
                </Text>
                <Text variant="caption" tone={over6Weeks === false ? 'primary' : 'muted'}>
                  {'< 6 tuần'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View className="gap-2.5">
            <Text variant="h3" className="text-[18px] leading-[25px]">
              {durationQuestionTitle}
            </Text>
            {durationChoices.map((d) => (
              <SelectableOptionCard
                key={d.value}
                mode="single"
                title={d.label}
                selected={whealDuration === d.value}
                onPress={() => patchClassify({ whealDuration: d.value })}
              />
            ))}
          </View>

          {branch !== null && (
            <Card padding="md" className="border-primary/40 bg-primary-soft/55">
              <Text weight="semibold" tone="primary" className="text-[15px] leading-[22px]">
                {branch === 'CAP'
                  ? 'Hệ thống ghi nhận: Nhánh MÀY ĐAY CẤP (< 6 tuần) → tiếp tục sang Bước 3.'
                  : 'Hệ thống ghi nhận: Nhánh MÀY ĐAY MẠN TÍNH (≥ 6 tuần) → tiếp tục sang Bước 3.'}
              </Text>
            </Card>
          )}
        </View>
      )}
    </Screen>
  );
}
