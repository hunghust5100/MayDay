import { useRouter, type Href } from 'expo-router';
import { Check, ChevronRight, Lock } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { Badge, Button, Icon, Screen, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { StepProgressHeader } from '../components/StepProgressHeader';
import { ChronicMapWebView } from '../components/web/ChronicMapWebView';
import {
  findTemplateSectionByOrder,
  MAN_TEMPLATE_CODE,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { usePatientIntake } from '../store/PatientIntakeContext';

export const CHRONIC_SECTIONS = [
  { id: 'B.1', order: 1, title: 'B.1 Chẩn đoán trước khi đến khám' },
  { id: 'B.2', order: 2, title: 'B.2 Thời gian & biểu hiện bệnh' },
  { id: 'B.3', order: 3, title: 'B.3 Đặc điểm sẩn phù' },
  { id: 'B.4', order: 4, title: 'B.4 Đặc điểm phù mạch' },
  { id: 'B.5', order: 5, title: 'B.5 Các đợt bệnh trước đây' },
  { id: 'B.6', order: 6, title: 'B.6 Thuốc đã dùng trước khám' },
  { id: 'B.7', order: 7, title: 'B.7 Tiền sử bản thân' },
  { id: 'B.8', order: 8, title: 'B.8 Tiền sử gia đình' },
  { id: 'B.9', order: 9, title: 'B.9 Tuân thủ & đáp ứng điều trị' },
  { id: 'B.10', order: 10, title: 'B.10 Ảnh theo dõi tái khám' },
] as const;

export function visibleChronicSectionIds(manifestation: 'wheal' | 'angioedema' | 'both' | null) {
  return CHRONIC_SECTIONS.filter((sec) => {
    if (sec.id === 'B.3') return manifestation === 'wheal' || manifestation === 'both';
    if (sec.id === 'B.4') return manifestation === 'angioedema' || manifestation === 'both';
    return true;
  }).map((s) => s.id);
}

/** Màn B.map (Slide 10 trái): Bản đồ 10 mục khai báo mạn tính; ẩn/hiện B.3 & B.4 theo B.2. */
export function ChronicMapScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, lastSavedAt, setLastRoute } = usePatientIntake();
  const templateQuery = useIntakeTemplate(MAN_TEMPLATE_CODE);
  const sections = useMemo(
    () =>
      CHRONIC_SECTIONS.map((sec) => ({
        id: sec.id,
        title: findTemplateSectionByOrder(templateQuery.data, sec.order)?.title ?? sec.title,
      })),
    [templateQuery.data],
  );
  const manifestation = draft.chronic.b2Manifestation ?? draft.classify.lesionKind;
  const doneSet = new Set(draft.chronic.completedSteps);

  const visibleIds = visibleChronicSectionIds(manifestation).filter(
    (id) => id !== 'B.9' && id !== 'B.10',
  );
  const nextId = visibleIds.find((id) => !doneSet.has(id)) ?? 'B.1';
  const progress = Math.max(doneSet.size / visibleIds.length, 0.08);

  const openStep = (id: string) => {
    if (id === 'B.9' || id === 'B.10') {
      router.push('/patient/intake/pre-visit' as Href);
      return;
    }
    const target = `/patient/intake/chronic/${id}`;
    setLastRoute(target);
    router.push(target as Href);
  };

  if (isDesktopWeb) {
    return (
      <ChronicMapWebView
        sections={sections}
        manifestation={manifestation}
        completedSteps={draft.chronic.completedSteps}
        visibleCount={visibleIds.length}
        nextId={nextId}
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
          stepLabel="BỆNH ÁN MẠN TÍNH"
          progress={progress}
          refTag={`${doneSet.size}/${visibleIds.length} mục`}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
        />
      }
      footer={
        <Button
          title={`Tiếp tục mục ${nextId}`}
          fullWidth
          onPress={() => openStep(nextId)}
        />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-1">
          <Text variant="h1" className="text-[23px] leading-[31px]">
            10 mục khai báo
          </Text>
          <Text tone="muted" className="text-[15px] leading-[22px]">
            B.3 (sẩn phù) và B.4 (phù mạch) chỉ hiện tương ứng với biểu hiện bạn chọn ở B.2.
          </Text>
        </View>

        <View className="gap-2">
          {sections.map((sec, idx) => {
            const isB3Disabled =
              sec.id === 'B.3' && manifestation !== 'wheal' && manifestation !== 'both';
            const isB4Disabled =
              sec.id === 'B.4' && manifestation !== 'angioedema' && manifestation !== 'both';
            const isFollowUpOnly = sec.id === 'B.9' || sec.id === 'B.10';
            const disabled = isB3Disabled || isB4Disabled;
            const done = doneSet.has(sec.id);
            const active = nextId === sec.id;

            return (
              <Pressable
                key={sec.id}
                disabled={disabled}
                accessibilityRole="button"
                onPress={() => openStep(sec.id)}
                className={cn(
                  'min-h-[52px] flex-row items-center gap-3 rounded-card border-[1.5px] px-4 py-2.5 active:opacity-80',
                  disabled
                    ? 'border-border bg-surface-2/60 opacity-55'
                    : active || done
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
                  ) : disabled ? (
                    <Icon as={Lock} size={13} color="muted" />
                  ) : (
                    <Text variant="caption" weight="bold" tone={active ? 'primary' : 'muted'}>
                      {idx + 1}
                    </Text>
                  )}
                </View>

                <Text
                  weight={active || done ? 'bold' : 'medium'}
                  tone={active ? 'primary' : disabled ? 'muted' : 'default'}
                  className="flex-1 text-[15px]"
                >
                  {sec.title}
                </Text>

                {isFollowUpOnly ? (
                  <Badge label="Trước tái khám" tone="info" dot={false} />
                ) : (
                  !disabled && (
                    <Icon as={ChevronRight} size={18} color={active ? 'primary' : 'subtle'} />
                  )
                )}
              </Pressable>
            );
          })}
        </View>
      </View>
    </Screen>
  );
}
