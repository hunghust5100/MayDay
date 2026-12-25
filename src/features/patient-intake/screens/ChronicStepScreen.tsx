import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { AlertTriangle, PhoneCall } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { ImagePickerField, NumberField, Stepper, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  Badge,
  Button,
  Card,
  ContentModal,
  Icon,
  Screen,
  SegmentedControl,
  Text,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { submitChronicIntake } from '../api/submitIntake';
import { HistoryDetails, TriggerRecap } from '../components/IntakeHistoryFields';
import { DynamicCardList } from '../components/DynamicCardList';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { ChronicStepWebView } from '../components/web/ChronicStepWebView';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { LesionKind, WhealMorphologyCard, YesNoUnknown } from '../types';
import { CHRONIC_SECTIONS, visibleChronicSectionIds } from './ChronicMapScreen';

const B3_TRIGGERS = [
  'Gãi, chà xát',
  'Nước nóng, thể dục, ăn cay',
  'Tì đè, đồ chật',
  'Tiếp xúc lạnh',
  'Tiếp xúc nóng',
  'Rung, lắc',
  'Ra nắng',
  'Tiếp xúc nước',
  'Vật cụ thể (ghi rõ)',
  'Khác (ghi rõ)',
];

const B3_AGGRAVATING = ['Stress / lo âu', 'Thiếu ngủ', 'Nhiễm trùng', 'Kinh nguyệt', 'Thức ăn / rượu bia', 'Thuốc (NSAIDs...)'];

const B4_CONTEXTS_GENERAL = [
  'Ngẫu nhiên',
  'Sau áp lực, tì đè — đứng lâu, bê nặng, đồ chật',
  'Sau khi ngủ dậy',
  'Sau khi tiếp xúc lạnh',
];

const B4_CONTEXTS_MEDS = [
  'Thuốc giảm đau kháng viêm (NSAIDs)',
  'Thuốc ức chế men chuyển',
  'Opioids',
  'Thuốc khác (ghi rõ)',
];

const B4_LOCATIONS = [
  { label: 'Môi', danger: false },
  { label: 'Mí mắt', danger: false },
  { label: 'Lưỡi', danger: false },
  { label: 'Vùng khác trên mặt', danger: false },
  { label: 'Họng – thanh quản', danger: true },
  { label: 'Bàn tay', danger: false },
  { label: 'Bàn chân', danger: false },
  { label: 'Bộ phận sinh dục', danger: false },
];

const B4_DUR_NO_MED = ['<1h', '1–6h', '6–12h', '12–24h', '24–48h', '48–72h', '>72h'];
const B4_DUR_WITH_MED = ['<1h', '1–6h', '6–12h', '12–24h', '24–48h', '>48h'];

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

  const manifestation = chronic.b2Manifestation ?? draft.classify.lesionKind;
  const activeIds = visibleChronicSectionIds(manifestation).filter(
    (id) => id !== 'B.9' && id !== 'B.10',
  );
  const currentId = (step || 'B.1') as (typeof activeIds)[number];
  const stepIndex = Math.max(0, activeIds.indexOf(currentId));
  const sectionMeta =
    CHRONIC_SECTIONS.find((s) => s.id === currentId) ?? CHRONIC_SECTIONS[0];
  const isFinalStep = stepIndex === activeIds.length - 1;

  const finishChronic = async (completedSteps: string[]) => {
    if (!patientId || submitting) return;
    setSubmitting(true);
    try {
      const { recordId, missing } = await submitChronicIntake(patientId, {
        ...draft,
        chronic: { ...chronic, completedSteps },
      });
      setCreatedRecordId(recordId);
      await resetDraft();
      if (missing.length) {
        toast.error(`Đã tạo bệnh án #${recordId}. Chưa lưu được ${missing.join(', ')}.`);
      } else {
        toast.success('Đã lưu bệnh án mày đay mạn tính.');
      }
      router.replace(`/patient/records/${recordId}`);
    } catch (error) {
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
    .map((id) => CHRONIC_SECTIONS.find((s) => s.id === id))
    .filter((s): s is (typeof CHRONIC_SECTIONS)[number] => Boolean(s));

  const handleJumpToStep = (id: string) => {
    setB3Sub(1);
    setB4Sub(1);
    const target = `/patient/intake/chronic/${id}`;
    setLastRoute(target);
    router.replace(target as Href);
  };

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
        b3Triggers={B3_TRIGGERS}
        b3Aggravating={B3_AGGRAVATING}
        b4ContextsGeneral={B4_CONTEXTS_GENERAL}
        b4ContextsMeds={B4_CONTEXTS_MEDS}
        b4Locations={B4_LOCATIONS}
        b4DurNoMed={B4_DUR_NO_MED}
        b4DurWithMed={B4_DUR_WITH_MED}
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
              title="Ngẫu nhiên, không rõ nguyên nhân"
              selected={chronic.b3Triggers.includes('spontaneous')}
              onPress={() =>
                patchChronic((p) => ({
                  ...p,
                  b3Triggers: p.b3Triggers.includes('spontaneous')
                    ? p.b3Triggers.filter((x) => x !== 'spontaneous')
                    : [...p.b3Triggers, 'spontaneous'],
                }))
              }
            />
            <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.5px]">
              Có yếu tố kích thích (chọn nhiều)
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {B3_TRIGGERS.map((trig) => {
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
            {chronic.b3Triggers.includes('Vật cụ thể (ghi rõ)') && (
              <TextField
                label="Vật cụ thể gây kích thích"
                placeholder="VD: Dây thắt lưng, quai túi..."
                value={chronic.b3TriggerSpecificObject}
                onChange={(b3TriggerSpecificObject) =>
                  patchChronic((p) => ({ ...p, b3TriggerSpecificObject }))
                }
              />
            )}
            {chronic.b3Triggers.includes('Khác (ghi rõ)') && (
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
                  <TextField
                    label="Dạng tổn thương"
                    placeholder="VD: Hình vòng, mảng lớn, chấm nhỏ..."
                    value={cardItem.shape}
                    onChange={(shape) =>
                      setMatrixCards((cards) =>
                        cards.map((c, i) => (i === idx ? { ...c, shape } : c)),
                      )
                    }
                  />
                  <View className="flex-row gap-3">
                    <View className="flex-1 gap-1.5">
                      <Text variant="caption" weight="semibold" tone="muted">
                        Kích thước
                      </Text>
                      <View className="flex-row gap-1.5">
                        {(
                          [
                            { v: 'le_5mm', l: '≤5mm' },
                            { v: 'gt_5mm', l: '>5mm' },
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
                    <View className="flex-1">
                      <TextField
                        label="Tồn tại"
                        placeholder="VD: 2–6 giờ"
                        value={cardItem.duration}
                        onChange={(duration) =>
                          setMatrixCards((cards) =>
                            cards.map((c, i) => (i === idx ? { ...c, duration } : c)),
                          )
                        }
                      />
                    </View>
                  </View>
                  <View className="gap-1.5">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Hay xuất hiện
                    </Text>
                    <View className="flex-row gap-2">
                      {(
                        [
                          { v: 'morning', l: 'Sáng' },
                          { v: 'afternoon', l: 'Chiều' },
                          { v: 'night', l: 'Đêm' },
                        ] as const
                      ).map((t) => {
                        const active = cardItem.commonTimes.includes(t.v);
                        return (
                          <Pressable
                            key={t.v}
                            onPress={() =>
                              setMatrixCards((cards) =>
                                cards.map((c, i) =>
                                  i === idx
                                    ? {
                                        ...c,
                                        commonTimes: active
                                          ? c.commonTimes.filter((x) => x !== t.v)
                                          : [...c.commonTimes, t.v],
                                      }
                                    : c,
                                ),
                              )
                            }
                            className={cn(
                              'min-h-[40px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                              active ? 'border-primary bg-primary-soft' : 'border-border bg-bg',
                            )}
                          >
                            <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                              {t.l}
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
              Điều gì thường khiến sẩn phù nặng hơn?
            </Text>
            <Text variant="caption" tone="muted">
              Có thể chọn nhiều yếu tố
            </Text>
            {B3_AGGRAVATING.map((factor) => {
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
              Phù mạch xuất hiện trong hoàn cảnh nào?
            </Text>
            {B4_CONTEXTS_GENERAL.map((ctx) => {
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
            {B4_CONTEXTS_MEDS.map((ctx) => {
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
            {chronic.b4Contexts.includes('Thuốc khác (ghi rõ)') && (
              <TextField
                label="Tên thuốc nghi ngờ khác"
                value={chronic.b4OtherContext}
                onChange={(b4OtherContext) => patchChronic((p) => ({ ...p, b4OtherContext }))}
              />
            )}
          </View>
        )}

        {currentId === 'B.4' && b4Sub === 2 && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Bạn bị sưng ở vị trí nào?
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {B4_LOCATIONS.map((loc) => {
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

            {chronic.b4Locations.includes('Họng – thanh quản') && (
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
                {B4_DUR_NO_MED.map((d) => {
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
                {B4_DUR_WITH_MED.map((d) => {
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

      <ContentModal
        visible={redAlertPopup}
        title="Cảnh báo vị trí nguy hiểm"
        onClose={() => setRedAlertPopup(false)}
      >
        <View className="gap-4 pb-2">
          <View className="items-center gap-2 rounded-card bg-danger-soft p-4">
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
          <Button
            title="Mở màn Sàng lọc & Gọi 115"
            variant="danger"
            leftIcon={PhoneCall}
            fullWidth
            onPress={() => {
              setRedAlertPopup(false);
              router.push('/triage');
            }}
          />
          <Button
            title="Tôi không khó thở, tiếp tục khai báo"
            variant="outline"
            fullWidth
            onPress={() => setRedAlertPopup(false)}
          />
        </View>
      </ContentModal>
    </Screen>
  );
}
