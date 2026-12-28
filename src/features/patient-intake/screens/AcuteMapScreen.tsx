import { useRouter, type Href } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { Button, Icon, Screen, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { StepProgressHeader } from '../components/StepProgressHeader';
import { AcuteMapWebView } from '../components/web/AcuteMapWebView';
import {
  CAP_TEMPLATE_CODE,
  findTemplateSectionByOrder,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { usePatientIntake } from '../store/PatientIntakeContext';

export const ACUTE_SECTIONS = [
  { id: 'A.1', order: 1, title: 'A.1 Thời gian diễn biến' },
  { id: 'A.2', order: 2, title: 'A.2 Biểu hiện tại Da' },
  { id: 'A.3', order: 3, title: 'A.3 Biểu hiện Hô hấp' },
  { id: 'A.4', order: 4, title: 'A.4 Biểu hiện Tuần hoàn' },
  { id: 'A.5', order: 5, title: 'A.5 Biểu hiện Tiêu hóa' },
  { id: 'A.6', order: 6, title: 'A.6 Nhiễm trùng gần đây' },
  { id: 'A.7', order: 7, title: 'A.7 Điều trị đã dùng' },
  { id: 'A.8', order: 8, title: 'A.8 Tiền sử bản thân' },
  { id: 'A.9', order: 9, title: 'A.9 Tiền sử gia đình' },
] as const;

/** Màn A.map (Slide 7 giữa): Bản đồ 9 phần khai báo mày đay cấp đồng bộ tiêu đề từ `CAP_TU_KHAI`. */
export function AcuteMapScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, setLastRoute } = usePatientIntake();
  const templateQuery = useIntakeTemplate(CAP_TEMPLATE_CODE);
  const sections = useMemo(
    () =>
      ACUTE_SECTIONS.map((sec) => ({
        id: sec.id,
        title: findTemplateSectionByOrder(templateQuery.data, sec.order)?.title ?? sec.title,
      })),
    [templateQuery.data],
  );
  const doneSet = new Set(draft.acute.completedSteps);
  const nextItem = sections.find((s) => !doneSet.has(s.id)) ?? sections[0];
  const progress = Math.max(doneSet.size / sections.length, 0.08);

  const openStep = (stepId: string) => {
    const target = `/patient/intake/acute/${stepId}`;
    setLastRoute(target);
    router.push(target as Href);
  };

  if (isDesktopWeb) {
    return (
      <AcuteMapWebView
        sections={sections}
        completedSteps={draft.acute.completedSteps}
        nextStep={nextItem}
        progress={progress}
        lastSavedAt={lastSavedAt}
        onOpenStep={openStep}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        onNavigateHome={() => router.replace('/patient')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel="BỆNH ÁN MÀY ĐAY CẤP"
          progress={progress}
          refTag={`${doneSet.size}/9 phần`}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
      footer={
        <Button
          title={`Tiếp tục phần ${nextItem.id}`}
          fullWidth
          onPress={() => openStep(nextItem.id)}
        />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-1">
          <Text variant="h1" className="text-[23px] leading-[31px]">
            9 phần khai báo
          </Text>
          <Text tone="muted" className="text-[15px] leading-[22px]">
            Bạn có thể dừng giữa chừng, ứng dụng tự động lưu lại tiến độ để tiếp tục bất cứ lúc nào.
          </Text>
        </View>

        <View className="gap-2.5">
          {sections.map((sec, idx) => {
            const done = doneSet.has(sec.id);
            const active = nextItem.id === sec.id;
            return (
              <Pressable
                key={sec.id}
                accessibilityRole="button"
                onPress={() => openStep(sec.id)}
                className={cn(
                  'min-h-[54px] flex-row items-center gap-3 rounded-card border-[1.5px] px-4 py-3 active:opacity-80',
                  active || done
                    ? 'border-primary bg-primary-soft/55'
                    : 'border-border bg-surface',
                )}
              >
                <View
                  className={cn(
                    'h-7 w-7 shrink-0 items-center justify-center rounded-full',
                    done
                      ? 'bg-primary'
                      : active
                        ? 'border-[1.5px] border-primary bg-surface'
                        : 'bg-surface-2',
                  )}
                >
                  {done ? (
                    <Icon as={Check} size={15} color="on-primary" />
                  ) : (
                    <Text variant="caption" weight="bold" tone={active ? 'primary' : 'muted'}>
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text
                  weight={active || done ? 'bold' : 'medium'}
                  tone={active ? 'primary' : 'default'}
                  className="flex-1 text-[16px]"
                >
                  {sec.title}
                </Text>
                <Icon as={ChevronRight} size={18} color={active ? 'primary' : 'subtle'} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
