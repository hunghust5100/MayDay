import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { AlertTriangle, PhoneCall } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { ImagePickerField, NumberField, Stepper, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  ErrorState,
  Icon,
  Screen,
  SegmentedControl,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { IntakeRecordConflictError, submitChronicIntake } from '../api/submitIntake';
import { DynamicCardList } from '../components/DynamicCardList';
import { HistoryDetails, TriggerRecap } from '../components/IntakeHistoryFields';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { ChronicStepWebView } from '../components/web/ChronicStepWebView';
import {
  findTemplateSectionByOrder,
  getQuestionOptions,
  getQuestionText,
  MAN_TEMPLATE_CODE,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { LesionKind, WhealMorphologyCard, YesNoUnknown } from '../types';
import { CHRONIC_SECTIONS, visibleChronicSectionIds } from './ChronicMapScreen';

const B4_MED_OPTION_VALUES = new Set(['nsaids', 'ace', 'opioids', 'thuoc_khac']);

function YesNoPills({
  value,
  onChange,
}: {
  value: YesNoUnknown | null;
  onChange: (next: YesNoUnknown) => void;
}) {
  return (
    <View className="flex-row gap-2">
      {(
        [
          { v: 'yes', l: 'Có' },
          { v: 'no', l: 'Không' },
          { v: 'unknown', l: 'Không rõ' },
        ] as const
      ).map((item) => {
        const active = value === item.v;
        return (
          <Pressable
            key={item.v}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onChange(item.v)}
            className={cn(
              'min-h-[42px] flex-1 items-center justify-center rounded-input border-[1.5px] px-2 py-2 active:opacity-80',
              active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
            )}
          >
            <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
              {item.l}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Màn khai báo từng mục B.1 – B.8 (Nhánh B: Mày đay mạn tính). */
export function ChronicStepScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDesktopWeb } = useLayoutMode();
  const { step } = useLocalSearchParams<{ step: string }>();
  const auth = useSession();
  const patientId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : 0;
  const { draft, lastSavedAt, patchChronic, setLastRoute, setCreatedRecordId, resetDraft } = usePatientIntake();
  const { chronic } = draft;

  const [b3Sub, setB3Sub] = useState<1 | 2 | 3 | 4>(1);
  const [b3MatrixTab, setB3MatrixTab] = useState<'no_med' | 'with_med'>('no_med');
  const [b4Sub, setB4Sub] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [redAlertPopup, setRedAlertPopup] = useState(false);

  const templateQuery = useIntakeTemplate(MAN_TEMPLATE_CODE);
  const tpl = templateQuery.data;

  const b3Triggers = useMemo(
    () =>
      getQuestionOptions(tpl, 'MAN_B3_HOAN_CANH')
        .filter((o) => o.option_value !== 'ngau_nhien')
        .map((o) => o.option_text),
    [tpl],
  );
  const b3SpontaneousLabel = useMemo(
    () =>
      getQuestionOptions(tpl, 'MAN_B3_HOAN_CANH').find((o) => o.option_value === 'ngau_nhien')
        ?.option_text ?? 'Ngẫu nhiên, không rõ nguyên nhân',
    [tpl],
  );
  const b3Aggravating = useMemo(
    () => getQuestionOptions(tpl, 'MAN_B3_YEU_TO_NANG').map((o) => o.option_text),
    [tpl],
  );
  const b3ShapeOptions = useMemo(
    () =>
      getQuestionOptions(
        tpl,
        b3MatrixTab === 'no_med' ? 'MAN_B3_DANG_KT' : 'MAN_B3_DANG_CT',
      ),
    [tpl, b3MatrixTab],
  );
  const b3DurationOptions = useMemo(
    () =>
      getQuestionOptions(
        tpl,
        b3MatrixTab === 'no_med' ? 'MAN_B3_TON_TAI_KT' : 'MAN_B3_TON_TAI_CT',
      ),
    [tpl, b3MatrixTab],
  );
  const b3TimeOptions = useMemo(
    () =>
      getQuestionOptions(
        tpl,
        b3MatrixTab === 'no_med' ? 'MAN_B3_THOI_DIEM_KT' : 'MAN_B3_THOI_DIEM_CT',
      ),
    [tpl, b3MatrixTab],
  );
  const b4ContextOptions = useMemo(() => getQuestionOptions(tpl, 'MAN_B4_HOAN_CANH'), [tpl]);
  const b4ContextsGeneral = useMemo(
    () =>
      b4ContextOptions
        .filter((o) => !B4_MED_OPTION_VALUES.has(o.option_value))
        .map((o) => o.option_text),
    [b4ContextOptions],
  );
  const b4ContextsMeds = useMemo(
    () =>
      b4ContextOptions
        .filter((o) => B4_MED_OPTION_VALUES.has(o.option_value))
        .map((o) => o.option_text),
    [b4ContextOptions],
  );
  const b4Locations = useMemo(
    () =>
      getQuestionOptions(tpl, 'MAN_B4_VI_TRI').map((o) => ({
        label: o.option_text,
        danger: o.option_value === 'thanh_quan',
      })),
    [tpl],
  );
  const b4DurNoMed = useMemo(
    () => getQuestionOptions(tpl, 'MAN_B4_TON_TAI_KT').map((o) => o.option_text),
    [tpl],
  );
  const b4DurWithMed = useMemo(
    () => getQuestionOptions(tpl, 'MAN_B4_TON_TAI_CT').map((o) => o.option_text),
    [tpl],
  );
  const questionTexts = useMemo(
    () => ({
      b3Context: getQuestionText(
        tpl,
        'MAN_B3_HOAN_CANH',
        'Sẩn phù thường xuất hiện trong hoàn cảnh nào?',
      ),
      b3Aggravating: getQuestionText(
        tpl,
        'MAN_B3_YEU_TO_NANG',
        'Điều gì thường khiến sẩn phù nặng hơn?',
      ),
      b4Context: getQuestionText(
        tpl,
        'MAN_B4_HOAN_CANH',
        'Phù mạch xuất hiện trong hoàn cảnh nào?',
      ),
      b4Location: getQuestionText(tpl, 'MAN_B4_VI_TRI', 'Bạn bị sưng ở vị trí nào?'),
      b5LastEpisodeAgo: getQuestionText(
        tpl,
        'MAN_B5_CACH_DAY',
        'Đợt gần nhất trước đây cách đợt bệnh hiện tại bao lâu?',
      ),
    }),
    [tpl],
  );

  const manifestation = chronic.b2Manifestation ?? draft.classify.lesionKind;
  const activeIds = visibleChronicSectionIds(manifestation).filter(
    (id) => id !== 'B.9' && id !== 'B.10',
  );
  const currentId = (step || 'B.1') as (typeof activeIds)[number];
  const stepIndex = Math.max(0, activeIds.indexOf(currentId));
  const resolvedSections = useMemo(
    () =>
      CHRONIC_SECTIONS.map((sec) => ({
        id: sec.id,
        title: findTemplateSectionByOrder(tpl, sec.order)?.title ?? sec.title,
      })),
    [tpl],
  );
  const sectionMeta =
    resolvedSections.find((s) => s.id === currentId) ?? resolvedSections[0];
  const isFinalStep = stepIndex === activeIds.length - 1;

  const goToPatientHome = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/patient');
  };

  const finishChronic = async (completedSteps: string[]) => {
    if (!patientId || submitting) return;
    setSubmitting(true);
    try {
      const { recordId, updatedExisting, missing } = await submitChronicIntake(patientId, {
        ...draft,
        chronic: { ...chronic, completedSteps },
      });
      setCreatedRecordId(recordId);
      await resetDraft();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['medical-records'] }),
        queryClient.invalidateQueries({ queryKey: ['uas7'] }),
      ]);
      if (missing.length) {
        toast.error(
          updatedExisting
            ? `Đã cập nhật hồ sơ mày đay mạn tính. Chưa lưu được ${missing.join(', ')}.`
            : `Đã lưu hồ sơ mày đay mạn tính. Chưa lưu được ${missing.join(', ')}.`,
        );
      } else {
        toast.success(
          updatedExisting
            ? 'Đã cập nhật hồ sơ bệnh án mày đay mạn tính.'
            : 'Đã lưu hồ sơ bệnh án mày đay mạn tính.',
        );
      }
      goToPatientHome();
    } catch (error) {
      if (error instanceof IntakeRecordConflictError) {
        await resetDraft();
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['medical-records'] }),
          queryClient.invalidateQueries({ queryKey: ['uas7'] }),
        ]);
        toast.info(error.message);
        goToPatientHome();
        return;
      }
      toast.error(`Chưa lưu được bệnh án: ${getErrorMessage(error)}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (currentId === 'B.3' && b3Sub < 4) {
      setB3Sub((s) => (s + 1) as 1 | 2 | 3 | 4);
      return;
    }
    if (currentId === 'B.4' && b4Sub < 3) {
      setB4Sub((s) => (s + 1) as 1 | 2 | 3);
      return;
    }

    const nextDone = Array.from(new Set([...chronic.completedSteps, currentId]));
    patchChronic((p) => ({ ...p, completedSteps: nextDone }));

    if (!isFinalStep) {
      const nextId = activeIds[stepIndex + 1];
      setB3Sub(1);
      setB4Sub(1);
      const target = `/patient/intake/chronic/${nextId}`;
      setLastRoute(target);
      router.push(target as Href);
      return;
    }

    void finishChronic(nextDone);
  };

  const handleBack = () => {
    if (currentId === 'B.3' && b3Sub > 1) {
      setB3Sub((s) => (s - 1) as 1 | 2 | 3 | 4);
      return;
    }
    if (currentId === 'B.4' && b4Sub > 1) {
      setB4Sub((s) => (s - 1) as 1 | 2 | 3);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/patient/intake/chronic/map' as Href);
  };

  const headerTitle =
    currentId === 'B.3'
      ? `B.3 SẨN PHÙ · ${b3Sub}/4`
      : currentId === 'B.4'
        ? `B.4 PHÙ MẠCH · ${b4Sub}/3`
        : sectionMeta.title;

  const matrixCards = b3MatrixTab === 'no_med' ? chronic.b3CardsNoMed : chronic.b3CardsWithMed;
  const setMatrixCards = (updater: (cards: WhealMorphologyCard[]) => WhealMorphologyCard[]) => {
    patchChronic((p) =>
      b3MatrixTab === 'no_med'
        ? { ...p, b3CardsNoMed: updater(p.b3CardsNoMed) }
        : { ...p, b3CardsWithMed: updater(p.b3CardsWithMed) },
    );
  };

  const activeSections = activeIds
    .map((id) => resolvedSections.find((s) => s.id === id))
    .filter((s): s is (typeof resolvedSections)[number] => Boolean(s));

  const handleJumpToStep = (id: string) => {
    setB3Sub(1);
    setB4Sub(1);
    const target = `/patient/intake/chronic/${id}`;
    setLastRoute(target);
    router.replace(target as Href);
  };

  if (templateQuery.isLoading && !tpl) {
    return (
      <Screen
        header={
          <StepProgressHeader
            stepLabel={headerTitle}
            progress={(stepIndex + 1) / activeIds.length}
            onBack={handleBack}
          />
        }
        scroll={false}
      >
        <Spinner fill />
      </Screen>
    );
  }

  if (templateQuery.isError && !tpl) {
    return (
      <Screen
        header={
          <StepProgressHeader
            stepLabel={headerTitle}
            progress={(stepIndex + 1) / activeIds.length}
            onBack={handleBack}
          />
        }
        scroll={false}
      >
        <ErrorState
          fill
          title="Chưa tải được mẫu phiếu mày đay mạn"
          description={getErrorMessage(templateQuery.error)}
          onRetry={() => void templateQuery.refetch()}
        />
      </Screen>
    );
  }

  if (isDesktopWeb) {
    return (
      <ChronicStepWebView
        activeSections={activeSections}
        currentId={currentId}
        sectionTitle={sectionMeta.title}
        stepIndex={stepIndex}
        isFinalStep={isFinalStep}
        manifestation={manifestation}
        b3Sub={b3Sub}
        b3MatrixTab={b3MatrixTab}
        b4Sub={b4Sub}
        draft={draft}
        b3SpontaneousLabel={b3SpontaneousLabel}
        b3Triggers={b3Triggers}
        b3ShapeOptions={b3ShapeOptions}
        b3DurationOptions={b3DurationOptions}
        b3TimeOptions={b3TimeOptions}
        b3Aggravating={b3Aggravating}
        b4ContextsGeneral={b4ContextsGeneral}
        b4ContextsMeds={b4ContextsMeds}
        b4Locations={b4Locations}
        b4DurNoMed={b4DurNoMed}
        b4DurWithMed={b4DurWithMed}
        questionTexts={questionTexts}
        submitting={submitting}
        redAlertPopup={redAlertPopup}
        lastSavedAt={lastSavedAt}
        onPatchChronic={patchChronic}
        onSelectB3Sub={setB3Sub}
        onChangeB3MatrixTab={setB3MatrixTab}
        onSelectB4Sub={setB4Sub}
        onJumpToStep={handleJumpToStep}
        onOpenMap={() => router.replace('/patient/intake/chronic/map' as Href)}
        onBack={handleBack}
        onNext={handleNext}
        onTriggerRedAlert={() => setRedAlertPopup(true)}
        onDismissRedAlert={() => setRedAlertPopup(false)}
        onOpenTriage={() => {
          setRedAlertPopup(false);
          router.push('/patient/triage');
        }}
        onNavigateHome={() => router.replace('/patient')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel={headerTitle}
          progress={(stepIndex + 1) / activeIds.length}
          refTag={`${stepIndex + 1}/${activeIds.length}`}
          onBack={handleBack}
        />
      }
      footer={
        <Button
          title={isFinalStep ? 'Hoàn tất bệnh án' : 'Tiếp tục'}
          fullWidth
          loading={submitting}
          onPress={handleNext}
        />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        {/* B.1 CHẨN ĐOÁN TRƯỚC ĐÓ */}
        {currentId === 'B.1' && (
          <View className="gap-4">
            <TextField
              label="Trước khi đến đây, bạn đã được chẩn đoán bệnh gì ở nơi khác chưa?"
              placeholder="VD: Mày đay mạn tính — khám tại phòng khám tư..."
              multiline
              value={chronic.b1PrevDiagnosis}
              onChange={(b1PrevDiagnosis) => patchChronic((p) => ({ ...p, b1PrevDiagnosis }))}
            />
            <TextField
              label="Khi đăng ký khám hôm nay, bạn có được thông báo chẩn đoán ban đầu không?"
              placeholder="Nếu có, ghi lại đúng như bạn được thông báo..."
              multiline
              value={chronic.b1ClinicInitialDiagnosis}
              onChange={(b1ClinicInitialDiagnosis) =>
                patchChronic((p) => ({ ...p, b1ClinicInitialDiagnosis }))
              }
            />
            <Card padding="md" className="bg-surface-2">
              <Text variant="caption" tone="muted" className="text-[14px]">
                Không nhớ rõ thì để trống — bác sĩ sẽ đối chiếu lại từ hệ thống.
              </Text>
            </Card>
          </View>
        )}

        {/* B.2 THỜI GIAN & BIỂU HIỆN */}
        {currentId === 'B.2' && (
          <View className="gap-5">
            <Stepper
              label="Bạn bắt đầu có biểu hiện từ bao nhiêu tuần trước?"
              value={chronic.b2DurationWeeks}
              min={1}
              max={520}
              unit="tuần"
              onChange={(b2DurationWeeks) => patchChronic((p) => ({ ...p, b2DurationWeeks }))}
            />

            <View className="gap-2.5">
              <Text variant="h2" className="text-[20px] leading-[28px]">
                Trong suốt thời gian bị bệnh, bạn có biểu hiện nào?
              </Text>
              {(
                [
                  {
                    value: 'wheal',
                    title: 'Chỉ nổi sẩn phù — mẩn đỏ, ngứa, mất trong 24 giờ',
                  },
                  {
                    value: 'angioedema',
                    title: 'Chỉ phù mạch — sưng mặt, môi, mí mắt, tay chân',
                  },
                  {
                    value: 'both',
                    title: 'Cả sẩn phù và phù mạch',
                  },
                ] as { value: LesionKind; title: string }[]
              ).map((opt) => (
                <SelectableOptionCard
                  key={opt.value}
                  mode="single"
                  title={opt.title}
                  selected={manifestation === opt.value}
                  onPress={() => patchChronic((p) => ({ ...p, b2Manifestation: opt.value }))}
                />
              ))}
            </View>

            {manifestation === 'both' && (
              <View className="gap-2">
                <Text weight="semibold" className="text-[15px]">
                  Khi có cả hai, biểu hiện nào xuất hiện trước?
                </Text>
                <View className="flex-row gap-2">
                  {(
                    [
                      { v: 'wheal', l: 'Sẩn phù' },
                      { v: 'angioedema', l: 'Phù mạch' },
                      { v: 'simultaneous', l: 'Đồng thời' },
                    ] as const
                  ).map((item) => {
                    const active = chronic.b2FirstAppeared === item.v;
                    return (
                      <Pressable
                        key={item.v}
                        onPress={() => patchChronic((p) => ({ ...p, b2FirstAppeared: item.v }))}
                        className={cn(
                          'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px] py-2',
                          active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                        )}
                      >
                        <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                          {item.l}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        )}

        {/* B.3 ĐẶC ĐIỂM SẨN PHÙ (4 SUB-STEPS) */}
        {currentId === 'B.3' && b3Sub === 1 && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Hiện tại bạn có đang bị nổi sẩn phù không?
            </Text>
            <View className="flex-row gap-2">
              {(
                [
                  { v: 'yes', l: 'Có' },
                  { v: 'no', l: 'Không' },
                ] as const
              ).map((item) => {
                const active = chronic.b3CurrentWheal === item.v;
                return (
                  <Pressable
                    key={item.v}
                    onPress={() => patchChronic((p) => ({ ...p, b3CurrentWheal: item.v }))}
                    className={cn(
                      'min-h-[48px] flex-1 items-center justify-center rounded-input border-[1.5px]',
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

            {draft.classify.photos[0]?.uri ? (
              <Card padding="md" className="gap-2.5 border-primary/40 bg-primary-soft/45">
                <View className="flex-row items-center gap-3">
                  <Image
                    source={{ uri: draft.classify.photos[0].uri }}
                    style={{ width: 52, height: 52, borderRadius: 10 }}
                    contentFit="cover"
                  />
                  <View className="flex-1">
                    <Text weight="semibold" tone="primary" className="text-[15px]">
                      Dùng lại ảnh đã tải ở Bước 2–3
                    </Text>
                    <Text variant="caption" tone="muted">
                      Không bắt buộc chụp lại nếu tổn thương vẫn như vậy.
                    </Text>
                  </View>
                </View>
                <View className="flex-row gap-2">
                  <Button
                    title="Dùng lại ảnh cũ"
                    size="sm"
                    variant={chronic.b3ReuseStep2Photo ? 'primary' : 'outline'}
                    className="flex-1"
                    onPress={() => patchChronic((p) => ({ ...p, b3ReuseStep2Photo: true }))}
                  />
                  <Button
                    title="Chụp ảnh mới"
                    size="sm"
                    variant={!chronic.b3ReuseStep2Photo ? 'primary' : 'outline'}
                    className="flex-1"
                    onPress={() => patchChronic((p) => ({ ...p, b3ReuseStep2Photo: false }))}
                  />
                </View>
              </Card>
            ) : null}

            {(!draft.classify.photos[0]?.uri || !chronic.b3ReuseStep2Photo) && (
              <ImagePickerField
                label="Ảnh vùng da đang bị sẩn phù"
                value={chronic.b3NewPhotos}
                max={3}
                onChange={(b3NewPhotos) => patchChronic((p) => ({ ...p, b3NewPhotos }))}
              />
            )}

            <View className="gap-2">
              <Text weight="semibold" className="text-[16px]">
                Sẩn phù xuất hiện ở đâu trên cơ thể?
              </Text>
              {(
                [
                  { v: 'generalized', l: 'Khắp cơ thể, không cố định' },
                  { v: 'specific', l: 'Một vài vị trí đặc biệt (ghi rõ)' },
                  { v: 'unknown', l: 'Không rõ / không để ý' },
                ] as const
              ).map((loc) => (
                <SelectableOptionCard
                  key={loc.v}
                  mode="single"
                  title={loc.l}
                  selected={chronic.b3LocationType === loc.v}
                  onPress={() => patchChronic((p) => ({ ...p, b3LocationType: loc.v }))}
                />
              ))}
              {chronic.b3LocationType === 'specific' && (
                <TextField
                  label="Vị trí cụ thể"
                  placeholder="VD: Cánh tay, lưng, đùi..."
                  value={chronic.b3LocationDetail}
                  onChange={(b3LocationDetail) => patchChronic((p) => ({ ...p, b3LocationDetail }))}
                />
              )}
            </View>
          </View>
        )}

        {currentId === 'B.3' && b3Sub === 2 && (
          <View className="gap-4">
            <TriggerRecap />
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Sẩn phù thường xuất hiện trong hoàn cảnh nào?
            </Text>
            <SelectableOptionCard
              mode="multi"
              title={b3SpontaneousLabel}
              selected={
                chronic.b3Triggers.includes('ngau_nhien') ||
                chronic.b3Triggers.includes('spontaneous')
              }
              onPress={() =>
                patchChronic((p) => {
                  const has =
                    p.b3Triggers.includes('ngau_nhien') || p.b3Triggers.includes('spontaneous');
                  const cleaned = p.b3Triggers.filter(
                    (x) => x !== 'ngau_nhien' && x !== 'spontaneous',
                  );
                  return {
                    ...p,
                    b3Triggers: has ? cleaned : [...cleaned, 'ngau_nhien'],
                  };
                })
              }
            />
            <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.5px]">
              Có yếu tố kích thích (chọn nhiều)
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {b3Triggers.map((trig) => {
                const active = chronic.b3Triggers.includes(trig);
                return (
                  <Pressable
                    key={trig}
                    onPress={() =>
                      patchChronic((p) => ({
                        ...p,
                        b3Triggers: active
                          ? p.b3Triggers.filter((x) => x !== trig)
                          : [...p.b3Triggers, trig],
                      }))
                    }
                    className={cn(
                      'min-h-[42px] items-center justify-center rounded-input border-[1.5px] px-3 py-2',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                    )}
                  >
                    <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                      {trig}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {chronic.b3Triggers.some((t) => t.toLowerCase().includes('vật cụ thể')) && (
              <TextField
                label="Vật cụ thể gây kích thích"
                placeholder="VD: Dây thắt lưng, quai túi..."
                value={chronic.b3TriggerSpecificObject}
                onChange={(b3TriggerSpecificObject) =>
                  patchChronic((p) => ({ ...p, b3TriggerSpecificObject }))
                }
              />
            )}
            {chronic.b3Triggers.some((t) => t.toLowerCase().includes('khác')) && (
              <TextField
                label="Hoàn cảnh kích thích khác"
                placeholder="Ghi rõ..."
                value={chronic.b3TriggerOther}
                onChange={(b3TriggerOther) => patchChronic((p) => ({ ...p, b3TriggerOther }))}
              />
            )}

            <Card padding="md" className="gap-2 bg-surface-2">
              <Text weight="semibold" className="text-[15px]">
                Cái nào xảy ra thường xuyên hơn?
              </Text>
              <View className="flex-row gap-2">
                {(
                  [
                    { v: 'spontaneous', l: 'Ngẫu nhiên' },
                    { v: 'inducible', l: 'Kích thích' },
                    { v: 'equal', l: 'Tương đương' },
                  ] as const
                ).map((item) => {
                  const active = chronic.b3MoreFrequent === item.v;
                  return (
                    <Pressable
                      key={item.v}
                      onPress={() => patchChronic((p) => ({ ...p, b3MoreFrequent: item.v }))}
                      className={cn(
                        'min-h-[42px] flex-1 items-center justify-center rounded-input border-[1.5px] py-2',
                        active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                      )}
                    >
                      <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                        {item.l}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
          </View>
        )}

        {currentId === 'B.3' && b3Sub === 3 && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Nốt sẩn của bạn trông thế nào?
            </Text>
            <SegmentedControl
              value={b3MatrixTab}
              onChange={setB3MatrixTab}
              options={[
                { value: 'no_med', label: 'Khi KHÔNG thuốc' },
                { value: 'with_med', label: 'Khi CÓ thuốc' },
              ]}
            />
            <DynamicCardList
              items={matrixCards}
              itemTitle={(_item, i) => `Dạng ${i + 1}`}
              addLabel="+ Thêm một dạng tổn thương"
              onAdd={() =>
                setMatrixCards((cards) => [
                  ...cards,
                  {
                    id: `w-${b3MatrixTab}-${Date.now()}`,
                    shape: '',
                    size: null,
                    duration: '',
                    commonTimes: [],
                  },
                ])
              }
              onRemove={(idx) =>
                setMatrixCards((cards) => cards.filter((_, i) => i !== idx))
              }
              renderItem={(cardItem, idx) => (
                <View className="gap-3">
                  <View className="gap-1.5">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Dạng tổn thương
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      {b3ShapeOptions.map((opt) => {
                        const active =
                          cardItem.shape === opt.option_value ||
                          cardItem.shape === opt.option_text;
                        return (
                          <Pressable
                            key={opt.option_value}
                            onPress={() =>
                              setMatrixCards((cards) =>
                                cards.map((c, i) =>
                                  i === idx ? { ...c, shape: opt.option_value } : c,
                                ),
                              )
                            }
                            className={cn(
                              'min-h-[36px] items-center justify-center rounded-input border-[1.5px] px-2.5 py-1.5',
                              active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                            )}
                          >
                            <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                              {opt.option_text}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View className="gap-1.5">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Kích thước
                    </Text>
                    <View className="flex-row gap-2">
                      {(
                        [
                          { v: 'le_5mm', l: '≤ 5 mm' },
                          { v: 'gt_5mm', l: '> 5 mm' },
                        ] as const
                      ).map((sz) => {
                        const active = cardItem.size === sz.v;
                        return (
                          <Pressable
                            key={sz.v}
                            onPress={() =>
                              setMatrixCards((cards) =>
                                cards.map((c, i) => (i === idx ? { ...c, size: sz.v } : c)),
                              )
                            }
                            className={cn(
                              'min-h-[40px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                              active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                            )}
                          >
                            <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                              {sz.l}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View className="gap-1.5">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Thời gian tồn tại
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      {b3DurationOptions.map((opt) => {
                        const active =
                          cardItem.duration === opt.option_value ||
                          cardItem.duration === opt.option_text;
                        return (
                          <Pressable
                            key={opt.option_value}
                            onPress={() =>
                              setMatrixCards((cards) =>
                                cards.map((c, i) =>
                                  i === idx ? { ...c, duration: opt.option_value } : c,
                                ),
                              )
                            }
                            className={cn(
                              'min-h-[36px] items-center justify-center rounded-input border-[1.5px] px-2.5 py-1.5',
                              active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                            )}
                          >
                            <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                              {opt.option_text}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View className="gap-1.5">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Hay xuất hiện
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      {b3TimeOptions.map((opt) => {
                        const active = cardItem.commonTimes.includes(opt.option_value);
                        return (
                          <Pressable
                            key={opt.option_value}
                            onPress={() =>
                              setMatrixCards((cards) =>
                                cards.map((c, i) =>
                                  i === idx
                                    ? {
                                        ...c,
                                        commonTimes: active
                                          ? c.commonTimes.filter((x) => x !== opt.option_value)
                                          : [...c.commonTimes, opt.option_value],
                                      }
                                    : c,
                                ),
                              )
                            }
                            className={cn(
                              'min-h-[36px] items-center justify-center rounded-input border-[1.5px] px-3 py-1.5',
                              active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                            )}
                          >
                            <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                              {opt.option_text}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}
            />
          </View>
        )}

        {currentId === 'B.3' && b3Sub === 4 && (
          <View className="gap-3">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              {getQuestionText(tpl, 'MAN_B3_YEU_TO_NANG', 'Điều gì thường khiến sẩn phù nặng hơn?')}
            </Text>
            <Text variant="caption" tone="muted">
              Có thể chọn nhiều yếu tố
            </Text>
            {b3Aggravating.map((factor) => {
              const selected = chronic.b3AggravatingFactors.includes(factor);
              return (
                <SelectableOptionCard
                  key={factor}
                  mode="multi"
                  title={factor}
                  selected={selected}
                  onPress={() =>
                    patchChronic((p) => ({
                      ...p,
                      b3AggravatingFactors: selected
                        ? p.b3AggravatingFactors.filter((x) => x !== factor)
                        : [...p.b3AggravatingFactors, factor],
                    }))
                  }
                />
              );
            })}
          </View>
        )}

        {/* B.4 ĐẶC ĐIỂM PHÙ MẠCH (3 SUB-STEPS) */}
        {currentId === 'B.4' && b4Sub === 1 && (
          <View className="gap-3">
            <TriggerRecap />
            <Text variant="h1" className="text-[22px] leading-[30px]">
              {getQuestionText(tpl, 'MAN_B4_HOAN_CANH', 'Phù mạch xuất hiện trong hoàn cảnh nào?')}
            </Text>
            {b4ContextsGeneral.map((ctx) => {
              const active = chronic.b4Contexts.includes(ctx);
              return (
                <SelectableOptionCard
                  key={ctx}
                  mode="multi"
                  title={ctx}
                  selected={active}
                  onPress={() =>
                    patchChronic((p) => ({
                      ...p,
                      b4Contexts: active
                        ? p.b4Contexts.filter((x) => x !== ctx)
                        : [...p.b4Contexts, ctx],
                    }))
                  }
                />
              );
            })}
            <Text variant="tiny" weight="bold" tone="muted" className="mt-1 uppercase tracking-[0.5px]">
              Sau khi dùng thuốc
            </Text>
            {b4ContextsMeds.map((ctx) => {
              const active = chronic.b4Contexts.includes(ctx);
              return (
                <SelectableOptionCard
                  key={ctx}
                  mode="multi"
                  title={ctx}
                  selected={active}
                  onPress={() =>
                    patchChronic((p) => ({
                      ...p,
                      b4Contexts: active
                        ? p.b4Contexts.filter((x) => x !== ctx)
                        : [...p.b4Contexts, ctx],
                    }))
                  }
                />
              );
            })}
            {chronic.b4Contexts.some((c) => c.toLowerCase().includes('khác')) && (
              <TextField
                label="Tên thuốc / hoàn cảnh nghi ngờ khác"
                value={chronic.b4OtherContext}
                onChange={(b4OtherContext) => patchChronic((p) => ({ ...p, b4OtherContext }))}
              />
            )}
          </View>
        )}

        {currentId === 'B.4' && b4Sub === 2 && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              {getQuestionText(tpl, 'MAN_B4_VI_TRI', 'Bạn bị sưng ở vị trí nào?')}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {b4Locations.map((loc) => {
                const active = chronic.b4Locations.includes(loc.label);
                return (
                  <Pressable
                    key={loc.label}
                    onPress={() => {
                      patchChronic((p) => ({
                        ...p,
                        b4Locations: active
                          ? p.b4Locations.filter((x) => x !== loc.label)
                          : [...p.b4Locations, loc.label],
                      }));
                      if (loc.danger && !active) setRedAlertPopup(true);
                    }}
                    className={cn(
                      'min-h-[42px] items-center justify-center rounded-input border-[1.5px] px-3.5 py-2',
                      active
                        ? loc.danger
                          ? 'border-danger bg-danger-soft'
                          : 'border-primary bg-primary-soft'
                        : loc.danger
                          ? 'border-danger/45 bg-surface'
                          : 'border-border bg-surface',
                    )}
                  >
                    <Text
                      variant="caption"
                      weight="semibold"
                      tone={active ? (loc.danger ? 'danger' : 'primary') : loc.danger ? 'danger' : 'default'}
                    >
                      {loc.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {b4Locations.some((l) => l.danger && chronic.b4Locations.includes(l.label)) && (
              <Card padding="md" className="border-danger bg-danger-soft">
                <Text variant="caption" weight="semibold" tone="danger" className="text-[14px]">
                  Chọn họng – thanh quản kèm khó thở hoặc khó nuốt sẽ kích hoạt lại cảnh báo phản vệ Bước 0.
                </Text>
              </Card>
            )}

            <View className="flex-row gap-2">
              {(
                [
                  { v: 'unilateral', l: 'Một bên' },
                  { v: 'bilateral', l: 'Hai bên' },
                ] as const
              ).map((side) => {
                const active = chronic.b4Side === side.v;
                return (
                  <Pressable
                    key={side.v}
                    onPress={() => patchChronic((p) => ({ ...p, b4Side: side.v }))}
                    className={cn(
                      'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                    )}
                  >
                    <Text weight="semibold" tone={active ? 'primary' : 'default'}>
                      {side.l}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text weight="semibold" className="text-[16px]">
              Từ đầu đợt bệnh này, bạn bị sưng bao nhiêu lần?
            </Text>
            <View className="flex-row gap-3">
              <View className="flex-1">
                <NumberField
                  label="Tổng số lần"
                  placeholder="VD: 6"
                  value={chronic.b4TotalEpisodes}
                  onChange={(b4TotalEpisodes) => patchChronic((p) => ({ ...p, b4TotalEpisodes }))}
                />
              </View>
              <View className="flex-1">
                <NumberField
                  label="Phải đến viện"
                  placeholder="VD: 1"
                  value={chronic.b4HospitalEpisodes}
                  onChange={(b4HospitalEpisodes) =>
                    patchChronic((p) => ({ ...p, b4HospitalEpisodes }))
                  }
                />
              </View>
            </View>
          </View>
        )}

        {currentId === 'B.4' && b4Sub === 3 && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Mỗi lần sưng kéo dài bao lâu?
            </Text>
            <Card padding="md" className="gap-2.5">
              <Text variant="label" tone="muted">
                Khi KHÔNG dùng thuốc
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {b4DurNoMed.map((d) => {
                  const active = chronic.b4DurationNoMed === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => patchChronic((p) => ({ ...p, b4DurationNoMed: d }))}
                      className={cn(
                        'min-h-[38px] items-center justify-center rounded-input border-[1.5px] px-3',
                        active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                      )}
                    >
                      <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                        {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            <Card padding="md" className="gap-2.5">
              <Text variant="label" tone="muted">
                Khi CÓ dùng thuốc
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {b4DurWithMed.map((d) => {
                  const active = chronic.b4DurationWithMed === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => patchChronic((p) => ({ ...p, b4DurationWithMed: d }))}
                      className={cn(
                        'min-h-[38px] items-center justify-center rounded-input border-[1.5px] px-3',
                        active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                      )}
                    >
                      <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                        {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Card>

            <View className="gap-2">
              <Text weight="semibold" className="text-[15px]">
                Trong 1 tuần gần đây, bạn có bị đợt phù mạch nào không? (Cầu nối nhật ký AAS7)
              </Text>
              <YesNoPills
                value={chronic.b4RecentWeekAngioedema}
                onChange={(b4RecentWeekAngioedema) =>
                  patchChronic((p) => ({ ...p, b4RecentWeekAngioedema }))
                }
              />
            </View>
          </View>
        )}

        {/* B.5 CÁC ĐỢT BỆNH TRƯỚC ĐÂY */}
        {currentId === 'B.5' && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Trước đợt này, bạn từng bị đợt tương tự chưa?
            </Text>
            <YesNoPills
              value={chronic.b5HadPreviousEpisodes}
              onChange={(b5HadPreviousEpisodes) =>
                patchChronic((p) => ({ ...p, b5HadPreviousEpisodes }))
              }
            />
            <View className="flex-row gap-3">
              <View className="flex-1">
                <NumberField
                  label="Tuổi khởi phát"
                  placeholder="VD: 28"
                  value={chronic.b5AgeAtOnset}
                  onChange={(b5AgeAtOnset) => patchChronic((p) => ({ ...p, b5AgeAtOnset }))}
                />
              </View>
              <View className="flex-1">
                <NumberField
                  label="Số đợt trước"
                  placeholder="VD: 3"
                  value={chronic.b5PreviousCount}
                  onChange={(b5PreviousCount) => patchChronic((p) => ({ ...p, b5PreviousCount }))}
                />
              </View>
            </View>

            <View className="gap-2">
              <Text weight="semibold" className="text-[15px]">
                Bệnh của bạn diễn tiến kiểu nào?
              </Text>
              <SelectableOptionCard
                mode="single"
                title="Gần như liên tục, hiếm khi hết hẳn"
                selected={chronic.b5Course === 'continuous'}
                onPress={() => patchChronic((p) => ({ ...p, b5Course: 'continuous' }))}
              />
              <SelectableOptionCard
                mode="single"
                title="Từng đợt, giữa các đợt hết hoàn toàn"
                selected={chronic.b5Course === 'intermittent'}
                onPress={() => patchChronic((p) => ({ ...p, b5Course: 'intermittent' }))}
              />
            </View>

            <View className="gap-2">
              <Text weight="semibold" className="text-[15px]">
                Đã từng cấp cứu / nhập viện vì bệnh này?
              </Text>
              <YesNoPills
                value={chronic.b5Hospitalized}
                onChange={(b5Hospitalized) => patchChronic((p) => ({ ...p, b5Hospitalized }))}
              />
              {chronic.b5Hospitalized === 'yes' && (
                <TextField
                  label="Số lần cấp cứu / nhập viện"
                  placeholder="VD: 1"
                  keyboardType="number-pad"
                  value={chronic.b5HospitalizedCount}
                  onChange={(b5HospitalizedCount) =>
                    patchChronic((p) => ({ ...p, b5HospitalizedCount }))
                  }
                />
              )}
            </View>

            <TextField
              label={getQuestionText(
                tpl,
                'MAN_B5_CACH_DAY',
                'Đợt gần nhất trước đây cách đợt bệnh hiện tại bao lâu?',
              )}
              placeholder="VD: 6 tháng trước"
              value={chronic.b5LastEpisodeAgo ?? ''}
              onChange={(b5LastEpisodeAgo) => patchChronic((p) => ({ ...p, b5LastEpisodeAgo }))}
            />

            <TextField
              label="Mô tả thêm diễn biến các đợt trước (không bắt buộc)"
              multiline
              value={chronic.b5Notes}
              onChange={(b5Notes) => patchChronic((p) => ({ ...p, b5Notes }))}
            />
          </View>
        )}

        {/* B.6 THUỐC ĐÃ DÙNG (THẺ DỌC + CHỤP VỎ THUỐC) */}
        {currentId === 'B.6' && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Bạn đã tự điều trị hoặc được điều trị chưa?
            </Text>
            <YesNoPills
              value={chronic.b6TreatedBefore}
              onChange={(b6TreatedBefore) => patchChronic((p) => ({ ...p, b6TreatedBefore }))}
            />

            {chronic.b6TreatedBefore === 'yes' && (
              <>
                <Card padding="md" className="bg-surface-2">
                  <Text variant="caption" tone="muted" className="text-[14px]">
                    Không nhớ tên thuốc thì bấm chụp ảnh vỏ thuốc hoặc đơn cũ ngay trong từng thẻ.
                  </Text>
                </Card>

                <DynamicCardList
                  items={chronic.b6Drugs}
                  itemTitle={(_item, i) => `Thuốc ${i + 1}`}
                  addLabel="+ Thêm thuốc"
                  onAdd={() =>
                    patchChronic((p) => ({
                      ...p,
                      b6Drugs: [
                        ...p.b6Drugs,
                        {
                          id: `drug-${Date.now()}`,
                          name: '',
                          dosage: '',
                          duration: '',
                          adherence: null,
                          response: null,
                          photo: null,
                        },
                      ],
                    }))
                  }
                  onRemove={(idx) =>
                    patchChronic((p) => ({
                      ...p,
                      b6Drugs: p.b6Drugs.filter((_, i) => i !== idx),
                    }))
                  }
                  renderItem={(drug, idx) => {
                    const updateDrug = (patch: Partial<typeof drug>) =>
                      patchChronic((p) => ({
                        ...p,
                        b6Drugs: p.b6Drugs.map((d, i) => (i === idx ? { ...d, ...patch } : d)),
                      }));
                    return (
                      <View className="gap-3">
                        <TextField
                          label="Tên thuốc (hoặc để trống nếu chụp vỏ thuốc)"
                          placeholder="VD: Loratadin 10mg"
                          value={drug.name}
                          onChange={(name) => updateDrug({ name })}
                        />
                        <View className="flex-row gap-2">
                          <View className="flex-1">
                            <TextField
                              label="Liều dùng"
                              placeholder="1 viên/ngày"
                              value={drug.dosage}
                              onChange={(dosage) => updateDrug({ dosage })}
                            />
                          </View>
                          <View className="flex-1">
                            <TextField
                              label="Thời gian"
                              placeholder="3 tuần"
                              value={drug.duration}
                              onChange={(duration) => updateDrug({ duration })}
                            />
                          </View>
                        </View>

                        <View className="gap-1.5">
                          <Text variant="caption" weight="semibold" tone="muted">
                            Tuân thủ
                          </Text>
                          <View className="flex-row gap-1.5">
                            {(
                              [
                                { v: 'regular', l: 'Đều' },
                                { v: 'irregular', l: 'Không đều' },
                                { v: 'unknown', l: 'Không rõ' },
                              ] as const
                            ).map((a) => (
                              <Pressable
                                key={a.v}
                                onPress={() => updateDrug({ adherence: a.v })}
                                className={cn(
                                  'min-h-[38px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                                  drug.adherence === a.v
                                    ? 'border-primary bg-primary-soft'
                                    : 'border-border bg-bg',
                                )}
                              >
                                <Text
                                  variant="caption"
                                  weight="semibold"
                                  tone={drug.adherence === a.v ? 'primary' : 'default'}
                                >
                                  {a.l}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>

                        <View className="gap-1.5">
                          <Text variant="caption" weight="semibold" tone="muted">
                            Đáp ứng
                          </Text>
                          <View className="flex-row gap-1.5">
                            {(
                              [
                                { v: 'resolved', l: 'Hết hẳn' },
                                { v: 'partial', l: 'Đỡ một phần' },
                                { v: 'none', l: 'Không đỡ' },
                              ] as const
                            ).map((r) => (
                              <Pressable
                                key={r.v}
                                onPress={() => updateDrug({ response: r.v })}
                                className={cn(
                                  'min-h-[38px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                                  drug.response === r.v
                                    ? 'border-primary bg-primary-soft'
                                    : 'border-border bg-bg',
                                )}
                              >
                                <Text
                                  variant="caption"
                                  weight="semibold"
                                  tone={drug.response === r.v ? 'primary' : 'default'}
                                >
                                  {r.l}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>

                        <ImagePickerField
                          label="Chụp ảnh vỏ thuốc / đơn cũ (tùy chọn)"
                          value={drug.photo ? [drug.photo] : []}
                          max={1}
                          onChange={(list) => updateDrug({ photo: list[0] ?? null })}
                        />
                      </View>
                    );
                  }}
                />
              </>
            )}
          </View>
        )}

        {/* B.7 TIỀN SỬ BẢN THÂN (PREFILL TỪ BƯỚC 3) */}
        {currentId === 'B.7' && (
          <View className="gap-3">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Tiền sử bản thân
            </Text>
            <Text variant="caption" tone="muted">
              Chọn Có / Không / Không rõ cho từng mục. Hai mục xanh được điền sẵn từ Bước 3.
            </Text>

            {(
              [
                {
                  key: 'b7Atopic',
                  label: 'Bệnh lý cơ địa — viêm da cơ địa, hen, viêm mũi dị ứng',
                  prefill: false,
                },
                { key: 'b7Thyroid', label: 'Bệnh lý tuyến giáp', prefill: false },
                { key: 'b7Autoimmune', label: 'Bệnh tự miễn', prefill: false },
                {
                  key: 'b7Allergy',
                  label: 'Tiền sử dị ứng thuốc / thức ăn',
                  prefill: true,
                  hint: 'Kiểm tra và chỉnh sửa nếu cần.',
                },
                {
                  key: 'b7Anaphylaxis',
                  label: 'Đã từng bị phản vệ',
                  prefill: true,
                  hint: 'Kiểm tra và chỉnh sửa nếu cần.',
                },
                {
                  key: 'b7ChronicInfection',
                  label: 'Viêm nhiễm mạn tính — viêm xoang, H.pylori…',
                  prefill: false,
                },
                { key: 'b7OtherDisease', label: 'Bệnh lý khác', prefill: false },
              ] as const
            ).map((row) => (
              <Card
                key={row.key}
                padding="md"
                className={cn(
                  'gap-2.5',
                  row.prefill && 'border-primary/45 bg-primary-soft/45',
                )}
              >
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1 gap-0.5">
                    <Text weight="semibold" className="text-[15px] leading-[21px]">
                      {row.label}
                    </Text>
                    {row.prefill ? (
                      <Text variant="caption" tone="primary" weight="medium">
                        {row.hint}
                      </Text>
                    ) : null}
                  </View>
                  {row.prefill ? <Badge label="Bước 3" tone="primary" dot={false} /> : null}
                </View>
                <YesNoPills
                  value={chronic[row.key]}
                  onChange={(val) => patchChronic((p) => ({ ...p, [row.key]: val }))}
                />
              </Card>
            ))}

            <HistoryDetails />
            {chronic.b7OtherDisease === 'yes' && (
              <TextField
                label="Ghi rõ bệnh lý khác"
                value={chronic.b7OtherDiseaseDetail}
                onChange={(b7OtherDiseaseDetail) =>
                  patchChronic((p) => ({ ...p, b7OtherDiseaseDetail }))
                }
              />
            )}
          </View>
        )}

        {/* B.8 TIỀN SỬ GIA ĐÌNH */}
        {currentId === 'B.8' && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Trong gia đình có ai từng mắc mày đay mạn, bệnh tự miễn, hoặc bệnh cơ địa?
            </Text>
            <YesNoPills
              value={chronic.b8FamilyHas}
              onChange={(b8FamilyHas) => patchChronic((p) => ({ ...p, b8FamilyHas }))}
            />

            {chronic.b8FamilyHas === 'yes' && (
              <DynamicCardList
                items={chronic.b8FamilyMembers}
                itemTitle={(_m, i) => `Người ${i + 1}`}
                addLabel="+ Thêm người trong gia đình"
                onAdd={() =>
                  patchChronic((p) => ({
                    ...p,
                    b8FamilyMembers: [
                      ...p.b8FamilyMembers,
                      { id: `fam-${Date.now()}`, relation: '', condition: '', note: '' },
                    ],
                  }))
                }
                onRemove={(idx) =>
                  patchChronic((p) => ({
                    ...p,
                    b8FamilyMembers: p.b8FamilyMembers.filter((_, i) => i !== idx),
                  }))
                }
                renderItem={(member, idx) => {
                  const updateMember = (patch: Partial<typeof member>) =>
                    patchChronic((p) => ({
                      ...p,
                      b8FamilyMembers: p.b8FamilyMembers.map((m, i) =>
                        i === idx ? { ...m, ...patch } : m,
                      ),
                    }));
                  return (
                    <View className="gap-3">
                      <View className="flex-row gap-2">
                        <View className="flex-1">
                          <TextField
                            label="Quan hệ"
                            placeholder="VD: Mẹ"
                            value={member.relation}
                            onChange={(relation) => updateMember({ relation })}
                          />
                        </View>
                        <View className="flex-1">
                          <TextField
                            label="Bệnh lý"
                            placeholder="VD: Hen phế quản"
                            value={member.condition}
                            onChange={(condition) => updateMember({ condition })}
                          />
                        </View>
                      </View>
                      <TextField
                        label="Ghi chú diễn biến"
                        placeholder="Từ nhỏ, hiện kiểm soát bằng thuốc hít..."
                        value={member.note}
                        onChange={(note) => updateMember({ note })}
                      />
                    </View>
                  );
                }}
              />
            )}
          </View>
        )}
      </View>

      <BottomSheet
        visible={redAlertPopup}
        title="Cảnh báo vị trí nguy hiểm"
        onClose={() => setRedAlertPopup(false)}
        footer={
          <View className="gap-2.5">
            <Button
              title="Mở màn Sàng lọc & Gọi 115"
              variant="danger"
              leftIcon={PhoneCall}
              fullWidth
              onPress={() => {
                setRedAlertPopup(false);
                router.push('/patient/triage');
              }}
            />
            <Button
              title="Tôi không khó thở, tiếp tục khai báo"
              variant="outline"
              fullWidth
              onPress={() => setRedAlertPopup(false)}
            />
          </View>
        }
      >
        <View className="items-center gap-2.5 rounded-card bg-danger-soft p-4">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-danger">
            <Icon as={AlertTriangle} size={22} color="on-primary" />
          </View>
          <Text variant="h3" tone="danger" align="center">
            Phù nề vùng Họng – Thanh quản có nguy cơ gây nghẽn thở
          </Text>
          <Text align="center" className="text-[15px] leading-[22px]">
            Nếu đang khó thở hoặc nuốt vướng, hãy mở màn hình Sàng lọc &amp; Gọi 115 ngay lập tức.
          </Text>
        </View>
      </BottomSheet>
    </Screen>
  );
}
