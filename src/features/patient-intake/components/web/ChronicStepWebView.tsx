import { Image } from 'expo-image';
import { ArrowRight, Check, LayoutGrid } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { ImagePickerField, NumberField, Stepper, TextField } from '@/shared/form';
import {
  Badge,
  Button,
  Card,
  Divider,
  Icon,
  ProgressBar,
  SegmentedControl,
  Text,
  WebStatusPill,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { HistoryDetails, TriggerRecap } from '../IntakeHistoryFields';
import { DynamicCardList } from '../DynamicCardList';
import { SelectableOptionCard } from '../SelectableOptionCard';
import type {
  ChronicBranchData,
  LesionKind,
  PatientIntakeDraft,
  WhealMorphologyCard,
  YesNoUnknown,
} from '../../types';
import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';
import { RedAlertWebModal } from './RedAlertWebModal';

type ChronicSectionItem = {
  readonly id: string;
  readonly title: string;
};

type TemplateChoiceOption = {
  readonly option_value: string;
  readonly option_text: string;
};

type ChronicQuestionTexts = {
  readonly b3Context: string;
  readonly b3Aggravating: string;
  readonly b4Context: string;
  readonly b4Location: string;
  readonly b5LastEpisodeAgo: string;
};

function pairItems<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

function YesNoPillsWeb({
  value,
  onChange,
}: {
  value: YesNoUnknown | null;
  onChange: (next: YesNoUnknown) => void;
}) {
  return (
    <View className="flex-row gap-2.5">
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
              'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px] px-3 py-2 active:opacity-80',
              active
                ? 'border-primary bg-primary-soft'
                : 'border-border bg-surface hover:border-primary/45',
            )}
          >
            <Text className="text-[14.5px]" weight="semibold" tone={active ? 'primary' : 'default'}>
              {item.l}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type ChronicStepWebViewProps = {
  activeSections: readonly ChronicSectionItem[];
  currentId: string;
  sectionTitle: string;
  stepIndex: number;
  isFinalStep: boolean;
  manifestation: LesionKind | null;
  b3Sub: 1 | 2 | 3 | 4;
  b3MatrixTab: 'no_med' | 'with_med';
  b4Sub: 1 | 2 | 3;
  draft: PatientIntakeDraft;
  b3SpontaneousLabel: string;
  b3Triggers: readonly string[];
  b3ShapeOptions: readonly TemplateChoiceOption[];
  b3DurationOptions: readonly TemplateChoiceOption[];
  b3TimeOptions: readonly TemplateChoiceOption[];
  b3Aggravating: readonly string[];
  b4ContextsGeneral: readonly string[];
  b4ContextsMeds: readonly string[];
  b4Locations: readonly { label: string; danger: boolean }[];
  b4DurNoMed: readonly string[];
  b4DurWithMed: readonly string[];
  questionTexts: ChronicQuestionTexts;
  submitting: boolean;
  redAlertPopup: boolean;
  lastSavedAt: string | null;
  onPatchChronic: (updater: (prev: ChronicBranchData) => ChronicBranchData) => void;
  onSelectB3Sub: (sub: 1 | 2 | 3 | 4) => void;
  onChangeB3MatrixTab: (tab: 'no_med' | 'with_med') => void;
  onSelectB4Sub: (sub: 1 | 2 | 3) => void;
  onJumpToStep: (id: string) => void;
  onOpenMap: () => void;
  onBack: () => void;
  onNext: () => void;
  onTriggerRedAlert: () => void;
  onDismissRedAlert: () => void;
  onOpenTriage: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn khai báo từng mục B.1–B.8 (Nhánh B: Mày đay mạn tính) trên Desktop Web:
 * - Cột trái: Mini-map B.1–B.8 tự ẩn/hiện B.3 & B.4 theo B.2
 * - Cột phải: Form chi tiết (B.3c ma trận 2 cột, B.4b vị trí đỏ + 2 ô số ngang nhau,
 *   B.6 thuốc + chụp vỏ thuốc, B.7 prefill xanh nhạt từ Bước 3, B.8 gia đình).
 */
export function ChronicStepWebView({
  activeSections,
  currentId,
  sectionTitle,
  stepIndex,
  isFinalStep,
  manifestation,
  b3Sub,
  b3MatrixTab,
  b4Sub,
  draft,
  b3SpontaneousLabel,
  b3Triggers,
  b3ShapeOptions,
  b3DurationOptions,
  b3TimeOptions,
  b3Aggravating,
  b4ContextsGeneral,
  b4ContextsMeds,
  b4Locations,
  b4DurNoMed,
  b4DurWithMed,
  questionTexts,
  submitting,
  redAlertPopup,
  lastSavedAt,
  onPatchChronic,
  onSelectB3Sub,
  onChangeB3MatrixTab,
  onSelectB4Sub,
  onJumpToStep,
  onOpenMap,
  onBack,
  onNext,
  onTriggerRedAlert,
  onDismissRedAlert,
  onOpenTriage,
  onNavigateHome,
}: ChronicStepWebViewProps) {
  const { chronic } = draft;
  const doneSet = new Set(chronic.completedSteps);
  const progress = (stepIndex + 1) / Math.max(activeSections.length, 1);

  const matrixCards = b3MatrixTab === 'no_med' ? chronic.b3CardsNoMed : chronic.b3CardsWithMed;
  const setMatrixCards = (updater: (cards: WhealMorphologyCard[]) => WhealMorphologyCard[]) => {
    onPatchChronic((p) =>
      b3MatrixTab === 'no_med'
        ? { ...p, b3CardsNoMed: updater(p.b3CardsNoMed) }
        : { ...p, b3CardsWithMed: updater(p.b3CardsWithMed) },
    );
  };

  const headerTitle =
    currentId === 'B.3'
      ? `B.3 Đặc điểm sẩn phù · Phần ${b3Sub}/4`
      : currentId === 'B.4'
        ? `B.4 Đặc điểm phù mạch · Phần ${b4Sub}/3`
        : sectionTitle;

  const hiddenHint =
    manifestation === 'wheal'
      ? 'Đang ẩn B.4 (Phù mạch) theo B.2'
      : manifestation === 'angioedema'
        ? 'Đang ẩn B.3 (Sẩn phù) theo B.2'
        : null;

  const visibleDoneCount = activeSections.filter((sec) => doneSet.has(sec.id)).length;

  const miniMapAside = (
    <Card padding="md" className="gap-3.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="label">Tiến độ Nhánh B</Text>
        <WebStatusPill
          label={`${visibleDoneCount}/${activeSections.length}`}
          tone="primary"
        />
      </View>

      <ProgressBar value={visibleDoneCount / Math.max(activeSections.length, 1)} tone="primary" />

      <View className="gap-1.5">
        {activeSections.map((sec, idx) => {
          const isActive = sec.id === currentId;
          const isDone = doneSet.has(sec.id);

          return (
            <View key={sec.id} className="gap-1">
              <Pressable
                accessibilityRole="button"
                onPress={() => onJumpToStep(sec.id)}
                className={cn(
                  'flex-row items-center gap-2.5 rounded-input border px-3 py-2 active:opacity-80',
                  isActive
                    ? 'border-primary bg-primary-soft'
                    : isDone
                      ? 'border-primary/30 bg-primary-soft/25 hover:bg-primary-soft/45'
                      : 'border-transparent bg-surface hover:bg-surface-2/75',
                )}
              >
                <View
                  className={cn(
                    'h-6 w-6 shrink-0 items-center justify-center rounded-full',
                    isDone
                      ? 'bg-primary'
                      : isActive
                        ? 'border-[1.5px] border-primary bg-surface'
                        : 'bg-surface-2',
                  )}
                >
                  {isDone ? (
                    <Icon as={Check} size={13} color="on-primary" />
                  ) : (
                    <Text
                      variant="tiny"
                      weight="bold"
                      tone={isActive ? 'primary' : 'muted'}
                    >
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  className={cn(
                    'min-w-0 flex-1 text-[13.5px]',
                    isActive
                      ? 'font-sans-bold text-primary-strong'
                      : isDone
                        ? 'font-sans-semibold text-text'
                        : 'font-sans-medium text-muted',
                  )}
                >
                  {sec.title}
                </Text>
              </Pressable>

              {isActive && sec.id === 'B.3' ? (
                <View className="ml-6 flex-row flex-wrap gap-1.5 pb-1">
                  {([1, 2, 3, 4] as const).map((sub) => (
                    <Pressable
                      key={`b3-${sub}`}
                      onPress={() => onSelectB3Sub(sub)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5',
                        b3Sub === sub
                          ? 'border-primary bg-primary text-on-primary'
                          : 'border-border bg-bg',
                      )}
                    >
                      <Text
                        variant="tiny"
                        weight="bold"
                        tone={b3Sub === sub ? 'inverse' : 'muted'}
                      >
                        {`B.3${String.fromCharCode(96 + sub)}`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}

              {isActive && sec.id === 'B.4' ? (
                <View className="ml-6 flex-row flex-wrap gap-1.5 pb-1">
                  {([1, 2, 3] as const).map((sub) => (
                    <Pressable
                      key={`b4-${sub}`}
                      onPress={() => onSelectB4Sub(sub)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5',
                        b4Sub === sub
                          ? 'border-primary bg-primary'
                          : 'border-border bg-bg',
                      )}
                    >
                      <Text
                        variant="tiny"
                        weight="bold"
                        tone={b4Sub === sub ? 'inverse' : 'muted'}
                      >
                        {`B.4${String.fromCharCode(96 + sub)}`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {hiddenHint ? (
        <View className="rounded-input bg-surface-2 px-3 py-2">
          <Text variant="tiny" tone="muted">
            {hiddenHint}
          </Text>
        </View>
      ) : null}

      <Divider />

      <Button
        title="Xem bản đồ B.map"
        variant="outline"
        size="sm"
        leftIcon={LayoutGrid}
        onPress={onOpenMap}
      />
    </Card>
  );

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Bản đồ Nhánh B', onPress: onOpenMap },
        { label: currentId },
      ]}
      title={headerTitle}
      stepLabel="NHÁNH B · MÀY ĐAY MẠN"
      refTag={`${stepIndex + 1}/${activeSections.length}`}
      progress={progress}
      aside={miniMapAside}
      asideWidth={290}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      backDisabled={submitting}
      primaryAction={{
        title: isFinalStep ? 'Hoàn tất bệnh án' : 'Tiếp tục',
        rightIcon: isFinalStep ? Check : ArrowRight,
        loading: submitting,
        onPress: onNext,
      }}
    >
      <Card padding="lg" className="gap-5">
        {/* B.1 CHẨN ĐOÁN TRƯỚC ĐÓ */}
        {currentId === 'B.1' && (
          <View className="gap-4">
            <TextField
              label="Trước khi đến đây, bạn đã được chẩn đoán bệnh gì ở nơi khác chưa?"
              placeholder="VD: Mày đay mạn tính — khám tại phòng khám tư..."
              multiline
              value={chronic.b1PrevDiagnosis}
              onChange={(b1PrevDiagnosis) => onPatchChronic((p) => ({ ...p, b1PrevDiagnosis }))}
            />
            <TextField
              label="Khi đăng ký khám hôm nay, bạn có được thông báo chẩn đoán ban đầu không?"
              placeholder="Nếu có, ghi lại đúng như bạn được thông báo..."
              multiline
              value={chronic.b1ClinicInitialDiagnosis}
              onChange={(b1ClinicInitialDiagnosis) =>
                onPatchChronic((p) => ({ ...p, b1ClinicInitialDiagnosis }))
              }
            />
            <Card padding="md" className="bg-surface-2">
              <Text className="text-[14.5px] leading-[21px] text-muted">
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
              onChange={(b2DurationWeeks) => onPatchChronic((p) => ({ ...p, b2DurationWeeks }))}
            />

            <Divider />

            <View className="gap-3">
              <View className="gap-0.5">
                <Text variant="h2" className="text-[20px] leading-[28px]">
                  Trong suốt thời gian bị bệnh, bạn có biểu hiện nào?
                </Text>
                <Text className="text-[14.5px] text-muted">
                  Lựa chọn này tự động ẩn hoặc hiện mục B.3 (Sẩn phù) và B.4 (Phù mạch) trên bản đồ câu hỏi.
                </Text>
              </View>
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
                  onPress={() => onPatchChronic((p) => ({ ...p, b2Manifestation: opt.value }))}
                />
              ))}
            </View>

            {manifestation === 'both' ? (
              <View className="gap-2.5 rounded-input bg-surface-2 p-4">
                <Text weight="semibold" className="text-[15.5px]">
                  Khi có cả hai, biểu hiện nào xuất hiện trước?
                </Text>
                <View className="flex-row gap-2.5">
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
                        onPress={() => onPatchChronic((p) => ({ ...p, b2FirstAppeared: item.v }))}
                        className={cn(
                          'min-h-[46px] flex-1 items-center justify-center rounded-input border-[1.5px] py-2',
                          active
                            ? 'border-primary bg-primary-soft'
                            : 'border-border bg-surface hover:border-primary/45',
                        )}
                      >
                        <Text
                          className="text-[14.5px]"
                          weight="semibold"
                          tone={active ? 'primary' : 'default'}
                        >
                          {item.l}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        )}

        {/* B.3 ĐẶC ĐIỂM SẨN PHÙ (4 SUB-STEPS) */}
        {currentId === 'B.3' && (
          <View className="gap-5">
            <View className="flex-row gap-2">
              {([
                { sub: 1 as const, label: 'B.3a Hiện trạng & Vị trí' },
                { sub: 2 as const, label: 'B.3b Hoàn cảnh' },
                { sub: 3 as const, label: 'B.3c Ma trận tổn thương' },
                { sub: 4 as const, label: 'B.3d Yếu tố làm nặng' },
              ]).map((tab) => {
                const active = b3Sub === tab.sub;
                return (
                  <Pressable
                    key={tab.sub}
                    onPress={() => onSelectB3Sub(tab.sub)}
                    className={cn(
                      'min-w-0 flex-1 items-center justify-center rounded-input border px-3 py-2',
                      active
                        ? 'border-primary bg-primary-soft'
                        : 'border-border bg-bg/50 hover:border-primary/40',
                    )}
                  >
                    <Text
                      numberOfLines={1}
                      className="text-[13.5px]"
                      weight={active ? 'bold' : 'semibold'}
                      tone={active ? 'primary' : 'muted'}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {b3Sub === 1 && (
              <View className="gap-5">
                <View className="gap-2.5">
                  <Text variant="h2" className="text-[20px]">
                    Hiện tại bạn có đang bị nổi sẩn phù không?
                  </Text>
                  <View className="flex-row gap-3">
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
                          onPress={() => onPatchChronic((p) => ({ ...p, b3CurrentWheal: item.v }))}
                          className={cn(
                            'min-h-[48px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                            active
                              ? 'border-primary bg-primary-soft'
                              : 'border-border bg-surface hover:border-primary/45',
                          )}
                        >
                          <Text
                            className="text-[15.5px]"
                            weight="semibold"
                            tone={active ? 'primary' : 'default'}
                          >
                            {item.l}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {draft.classify.photos[0]?.uri ? (
                  <Card
                    padding="md"
                    className="flex-row flex-wrap items-center justify-between gap-4 border-primary/40 bg-primary-soft/45"
                  >
                    <View className="min-w-0 flex-1 flex-row items-center gap-3.5">
                      <Image
                        source={{ uri: draft.classify.photos[0].uri }}
                        style={{ width: 64, height: 64, borderRadius: 10 }}
                        contentFit="cover"
                      />
                      <View className="min-w-0 flex-1 gap-0.5">
                        <Text weight="bold" tone="primary" className="text-[15px]">
                          Dùng lại ảnh đã tải ở Bước 2–3
                        </Text>
                        <Text className="text-[14px] text-muted">
                          Không bắt buộc chụp lại nếu tổn thương vẫn như vậy.
                        </Text>
                      </View>
                    </View>
                    <View className="flex-row gap-2">
                      <Button
                        title="Dùng lại ảnh cũ"
                        size="sm"
                        variant={chronic.b3ReuseStep2Photo ? 'primary' : 'outline'}
                        onPress={() => onPatchChronic((p) => ({ ...p, b3ReuseStep2Photo: true }))}
                      />
                      <Button
                        title="Tải ảnh mới"
                        size="sm"
                        variant={!chronic.b3ReuseStep2Photo ? 'primary' : 'outline'}
                        onPress={() => onPatchChronic((p) => ({ ...p, b3ReuseStep2Photo: false }))}
                      />
                    </View>
                  </Card>
                ) : null}

                {!draft.classify.photos[0]?.uri || !chronic.b3ReuseStep2Photo ? (
                  <ImagePickerField
                    label="Ảnh vùng da đang bị sẩn phù"
                    value={chronic.b3NewPhotos}
                    columns={4}
                    max={3}
                    onChange={(b3NewPhotos) => onPatchChronic((p) => ({ ...p, b3NewPhotos }))}
                  />
                ) : null}

                <View className="gap-2.5">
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
                      onPress={() => onPatchChronic((p) => ({ ...p, b3LocationType: loc.v }))}
                    />
                  ))}
                  {chronic.b3LocationType === 'specific' ? (
                    <TextField
                      label="Vị trí cụ thể"
                      placeholder="VD: Cánh tay, lưng, đùi..."
                      value={chronic.b3LocationDetail}
                      onChange={(b3LocationDetail) =>
                        onPatchChronic((p) => ({ ...p, b3LocationDetail }))
                      }
                    />
                  ) : null}
                </View>
              </View>
            )}

            {b3Sub === 2 && (
              <View className="gap-4">
                <TriggerRecap />
                <Text variant="h2" className="text-[20px]">
                  {questionTexts.b3Context}
                </Text>

                <SelectableOptionCard
                  mode="multi"
                  title={b3SpontaneousLabel}
                  selected={
                    chronic.b3Triggers.includes('ngau_nhien') ||
                    chronic.b3Triggers.includes('spontaneous')
                  }
                  onPress={() =>
                    onPatchChronic((p) => {
                      const has =
                        p.b3Triggers.includes('ngau_nhien') ||
                        p.b3Triggers.includes('spontaneous');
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

                <View className="flex-row flex-wrap gap-2.5">
                  {b3Triggers.map((trig) => {
                    const active = chronic.b3Triggers.includes(trig);
                    return (
                      <Pressable
                        key={trig}
                        onPress={() =>
                          onPatchChronic((p) => ({
                            ...p,
                            b3Triggers: active
                              ? p.b3Triggers.filter((x) => x !== trig)
                              : [...p.b3Triggers, trig],
                          }))
                        }
                        className={cn(
                          'min-h-[44px] items-center justify-center rounded-input border-[1.5px] px-4 py-2',
                          active
                            ? 'border-primary bg-primary-soft'
                            : 'border-border bg-surface hover:border-primary/45',
                        )}
                      >
                        <Text
                          className="text-[14.5px]"
                          weight="semibold"
                          tone={active ? 'primary' : 'default'}
                        >
                          {trig}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {chronic.b3Triggers.some((t) => t.toLowerCase().includes('vật cụ thể')) ? (
                  <TextField
                    label="Vật cụ thể gây kích thích"
                    placeholder="VD: Dây thắt lưng, quai túi..."
                    value={chronic.b3TriggerSpecificObject}
                    onChange={(b3TriggerSpecificObject) =>
                      onPatchChronic((p) => ({ ...p, b3TriggerSpecificObject }))
                    }
                  />
                ) : null}

                {chronic.b3Triggers.some((t) => t.toLowerCase().includes('khác')) ? (
                  <TextField
                    label="Hoàn cảnh kích thích khác"
                    placeholder="Ghi rõ..."
                    value={chronic.b3TriggerOther}
                    onChange={(b3TriggerOther) =>
                      onPatchChronic((p) => ({ ...p, b3TriggerOther }))
                    }
                  />
                ) : null}

                <Card padding="md" className="gap-2.5 bg-surface-2">
                  <Text weight="semibold" className="text-[15.5px]">
                    Cái nào xảy ra thường xuyên hơn?
                  </Text>
                  <View className="flex-row gap-2.5">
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
                          onPress={() =>
                            onPatchChronic((p) => ({ ...p, b3MoreFrequent: item.v }))
                          }
                          className={cn(
                            'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px] py-2',
                            active
                              ? 'border-primary bg-primary-soft'
                              : 'border-border bg-surface',
                          )}
                        >
                          <Text
                            className="text-[14.5px]"
                            weight="semibold"
                            tone={active ? 'primary' : 'default'}
                          >
                            {item.l}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Card>
              </View>
            )}

            {b3Sub === 3 && (
              <View className="gap-4">
                <View className="gap-0.5">
                  <Text variant="h2" className="text-[20px]">
                    Nốt sẩn của bạn trông thế nào? (Ma trận tổn thương)
                  </Text>
                  <Text className="text-[14.5px] text-muted">
                    Ghi nhận từng dạng tổn thương khi không dùng thuốc và khi có dùng thuốc.
                  </Text>
                </View>

                <SegmentedControl
                  value={b3MatrixTab}
                  onChange={onChangeB3MatrixTab}
                  options={[
                    { value: 'no_med', label: 'Khi KHÔNG thuốc' },
                    { value: 'with_med', label: 'Khi CÓ thuốc' },
                  ]}
                />

                <DynamicCardList
                  items={matrixCards}
                  itemTitle={(_item, i) => `Dạng tổn thương ${i + 1}`}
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
                    <View className="gap-4">
                      <View className="gap-2">
                        <Text variant="caption" weight="semibold" tone="muted">
                          Dạng tổn thương
                        </Text>
                        <View className="flex-row flex-wrap gap-2">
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
                                  'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3.5 py-2',
                                  active
                                    ? 'border-primary bg-primary-soft'
                                    : 'border-border bg-bg hover:border-primary/45',
                                )}
                              >
                                <Text
                                  className="text-[14px]"
                                  weight="semibold"
                                  tone={active ? 'primary' : 'default'}
                                >
                                  {opt.option_text}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View className="gap-2">
                        <Text variant="caption" weight="semibold" tone="muted">
                          Thời gian tồn tại
                        </Text>
                        <View className="flex-row flex-wrap gap-2">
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
                                  'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3.5 py-2',
                                  active
                                    ? 'border-primary bg-primary-soft'
                                    : 'border-border bg-bg hover:border-primary/45',
                                )}
                              >
                                <Text
                                  className="text-[14px]"
                                  weight="semibold"
                                  tone={active ? 'primary' : 'default'}
                                >
                                  {opt.option_text}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View className="flex-row items-start gap-4">
                        <View className="min-w-0 flex-1 gap-2">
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
                                      cards.map((c, i) =>
                                        i === idx ? { ...c, size: sz.v } : c,
                                      ),
                                    )
                                  }
                                  className={cn(
                                    'min-h-[42px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                                    active
                                      ? 'border-primary bg-primary-soft'
                                      : 'border-border bg-bg hover:border-primary/45',
                                  )}
                                >
                                  <Text
                                    className="text-[14px]"
                                    weight="semibold"
                                    tone={active ? 'primary' : 'default'}
                                  >
                                    {sz.l}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>

                        <View className="min-w-0 flex-1 gap-2">
                          <Text variant="caption" weight="semibold" tone="muted">
                            Hay xuất hiện
                          </Text>
                          <View className="flex-row flex-wrap gap-2">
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
                                                ? c.commonTimes.filter(
                                                    (x) => x !== opt.option_value,
                                                  )
                                                : [...c.commonTimes, opt.option_value],
                                            }
                                          : c,
                                      ),
                                    )
                                  }
                                  className={cn(
                                    'min-h-[42px] items-center justify-center rounded-input border-[1.5px] px-3.5 py-2',
                                    active
                                      ? 'border-primary bg-primary-soft'
                                      : 'border-border bg-bg hover:border-primary/45',
                                  )}
                                >
                                  <Text
                                    className="text-[14px]"
                                    weight="semibold"
                                    tone={active ? 'primary' : 'default'}
                                  >
                                    {opt.option_text}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                    </View>
                  )}
                />
              </View>
            )}

            {b3Sub === 4 && (
              <View className="gap-3.5">
                <View className="gap-0.5">
                  <Text variant="h2" className="text-[20px]">
                    {questionTexts.b3Aggravating}
                  </Text>
                  <Text className="text-[14.5px] text-muted">Có thể chọn nhiều yếu tố.</Text>
                </View>

                <View className="gap-3">
                  {pairItems(b3Aggravating).map((row, idx) => (
                    <View key={`agg-${idx}`} className="flex-row gap-3">
                      {row.map((factor) => {
                        const selected = chronic.b3AggravatingFactors.includes(factor);
                        return (
                          <View key={factor} className="min-w-0 flex-1">
                            <SelectableOptionCard
                              mode="multi"
                              title={factor}
                              selected={selected}
                              onPress={() =>
                                onPatchChronic((p) => ({
                                  ...p,
                                  b3AggravatingFactors: selected
                                    ? p.b3AggravatingFactors.filter((x) => x !== factor)
                                    : [...p.b3AggravatingFactors, factor],
                                }))
                              }
                            />
                          </View>
                        );
                      })}
                      {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}

        {/* B.4 ĐẶC ĐIỂM PHÙ MẠCH (3 SUB-STEPS) */}
        {currentId === 'B.4' && (
          <View className="gap-5">
            <View className="flex-row gap-2">
              {([
                { sub: 1 as const, label: 'B.4a Hoàn cảnh' },
                { sub: 2 as const, label: 'B.4b Vị trí & Số lần' },
                { sub: 3 as const, label: 'B.4c Thời gian sưng' },
              ]).map((tab) => {
                const active = b4Sub === tab.sub;
                return (
                  <Pressable
                    key={tab.sub}
                    onPress={() => onSelectB4Sub(tab.sub)}
                    className={cn(
                      'min-w-0 flex-1 items-center justify-center rounded-input border px-3 py-2',
                      active
                        ? 'border-primary bg-primary-soft'
                        : 'border-border bg-bg/50 hover:border-primary/40',
                    )}
                  >
                    <Text
                      numberOfLines={1}
                      className="text-[13.5px]"
                      weight={active ? 'bold' : 'semibold'}
                      tone={active ? 'primary' : 'muted'}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {b4Sub === 1 && (
              <View className="gap-4">
                <TriggerRecap />
                <Text variant="h2" className="text-[20px]">
                  {questionTexts.b4Context}
                </Text>

                <View className="gap-3">
                  {pairItems(b4ContextsGeneral).map((row, idx) => (
                    <View key={`b4g-${idx}`} className="flex-row gap-3">
                      {row.map((ctx) => {
                        const active = chronic.b4Contexts.includes(ctx);
                        return (
                          <View key={ctx} className="min-w-0 flex-1">
                            <SelectableOptionCard
                              mode="multi"
                              title={ctx}
                              selected={active}
                              onPress={() =>
                                onPatchChronic((p) => ({
                                  ...p,
                                  b4Contexts: active
                                    ? p.b4Contexts.filter((x) => x !== ctx)
                                    : [...p.b4Contexts, ctx],
                                }))
                              }
                            />
                          </View>
                        );
                      })}
                      {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
                    </View>
                  ))}
                </View>

                <Text variant="tiny" weight="bold" tone="muted" className="pt-1 uppercase tracking-[0.5px]">
                  Sau khi dùng thuốc
                </Text>

                <View className="gap-3">
                  {pairItems(b4ContextsMeds).map((row, idx) => (
                    <View key={`b4m-${idx}`} className="flex-row gap-3">
                      {row.map((ctx) => {
                        const active = chronic.b4Contexts.includes(ctx);
                        return (
                          <View key={ctx} className="min-w-0 flex-1">
                            <SelectableOptionCard
                              mode="multi"
                              title={ctx}
                              selected={active}
                              onPress={() =>
                                onPatchChronic((p) => ({
                                  ...p,
                                  b4Contexts: active
                                    ? p.b4Contexts.filter((x) => x !== ctx)
                                    : [...p.b4Contexts, ctx],
                                }))
                              }
                            />
                          </View>
                        );
                      })}
                      {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
                    </View>
                  ))}
                </View>

                {chronic.b4Contexts.some((c) => c.toLowerCase().includes('khác')) ? (
                  <TextField
                    label="Tên thuốc / hoàn cảnh nghi ngờ khác"
                    value={chronic.b4OtherContext}
                    onChange={(b4OtherContext) =>
                      onPatchChronic((p) => ({ ...p, b4OtherContext }))
                    }
                  />
                ) : null}
              </View>
            )}

            {b4Sub === 2 && (
              <View className="gap-5">
                <View className="gap-2.5">
                  <Text variant="h2" className="text-[20px]">
                    {questionTexts.b4Location}
                  </Text>
                  <View className="flex-row flex-wrap gap-2.5">
                    {b4Locations.map((loc) => {
                      const active = chronic.b4Locations.includes(loc.label);
                      return (
                        <Pressable
                          key={loc.label}
                          onPress={() => {
                            onPatchChronic((p) => ({
                              ...p,
                              b4Locations: active
                                ? p.b4Locations.filter((x) => x !== loc.label)
                                : [...p.b4Locations, loc.label],
                            }));
                            if (loc.danger && !active) onTriggerRedAlert();
                          }}
                          className={cn(
                            'min-h-[46px] items-center justify-center rounded-input border-[1.5px] px-4 py-2 active:opacity-85',
                            active
                              ? loc.danger
                                ? 'border-danger bg-danger-soft'
                                : 'border-primary bg-primary-soft'
                              : loc.danger
                                ? 'border-danger/60 bg-danger-soft/30 hover:bg-danger-soft/50'
                                : 'border-border bg-surface hover:border-primary/45',
                          )}
                        >
                          <Text
                            className="text-[15px]"
                            weight={loc.danger || active ? 'bold' : 'semibold'}
                            tone={
                              loc.danger ? 'danger' : active ? 'primary' : 'default'
                            }
                          >
                            {loc.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {b4Locations.some((l) => l.danger && chronic.b4Locations.includes(l.label)) ? (
                  <Card padding="md" className="border-danger bg-danger-soft">
                    <Text weight="semibold" tone="danger" className="text-[14.5px] leading-[21px]">
                      Chọn họng – thanh quản kèm khó thở hoặc khó nuốt sẽ kích hoạt lại cảnh báo phản vệ Bước 0.
                    </Text>
                  </Card>
                ) : null}

                <View className="gap-2">
                  <Text weight="semibold" className="text-[15.5px]">
                    Phạm vi sưng
                  </Text>
                  <View className="flex-row gap-3">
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
                          onPress={() => onPatchChronic((p) => ({ ...p, b4Side: side.v }))}
                          className={cn(
                            'min-h-[46px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                            active
                              ? 'border-primary bg-primary-soft'
                              : 'border-border bg-surface hover:border-primary/45',
                          )}
                        >
                          <Text
                            className="text-[15px]"
                            weight="semibold"
                            tone={active ? 'primary' : 'default'}
                          >
                            {side.l}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="gap-2.5">
                  <Text weight="semibold" className="text-[16px]">
                    Từ đầu đợt bệnh này, bạn bị sưng bao nhiêu lần?
                  </Text>
                  <View className="flex-row items-start gap-4">
                    <View className="min-w-0 flex-1">
                      <NumberField
                        label="Tổng số lần"
                        placeholder="VD: 6"
                        value={chronic.b4TotalEpisodes}
                        onChange={(b4TotalEpisodes) =>
                          onPatchChronic((p) => ({ ...p, b4TotalEpisodes }))
                        }
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <NumberField
                        label="Phải đến viện"
                        placeholder="VD: 1"
                        value={chronic.b4HospitalEpisodes}
                        onChange={(b4HospitalEpisodes) =>
                          onPatchChronic((p) => ({ ...p, b4HospitalEpisodes }))
                        }
                      />
                    </View>
                  </View>
                </View>
              </View>
            )}

            {b4Sub === 3 && (
              <View className="gap-5">
                <Text variant="h2" className="text-[20px]">
                  Mỗi lần sưng kéo dài bao lâu?
                </Text>

                <View className="flex-row items-stretch gap-4">
                  <Card padding="md" className="min-w-0 flex-1 gap-3 bg-bg/50">
                    <Text variant="label" tone="muted">
                      Khi KHÔNG dùng thuốc
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      {b4DurNoMed.map((d) => {
                        const active = chronic.b4DurationNoMed === d;
                        return (
                          <Pressable
                            key={d}
                            onPress={() =>
                              onPatchChronic((p) => ({ ...p, b4DurationNoMed: d }))
                            }
                            className={cn(
                              'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3',
                              active
                                ? 'border-primary bg-primary-soft'
                                : 'border-border bg-surface hover:border-primary/45',
                            )}
                          >
                            <Text
                              className="text-[14px]"
                              weight="semibold"
                              tone={active ? 'primary' : 'default'}
                            >
                              {d}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Card>

                  <Card padding="md" className="min-w-0 flex-1 gap-3 bg-bg/50">
                    <Text variant="label" tone="muted">
                      Khi CÓ dùng thuốc
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      {b4DurWithMed.map((d) => {
                        const active = chronic.b4DurationWithMed === d;
                        return (
                          <Pressable
                            key={d}
                            onPress={() =>
                              onPatchChronic((p) => ({ ...p, b4DurationWithMed: d }))
                            }
                            className={cn(
                              'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3',
                              active
                                ? 'border-primary bg-primary-soft'
                                : 'border-border bg-surface hover:border-primary/45',
                            )}
                          >
                            <Text
                              className="text-[14px]"
                              weight="semibold"
                              tone={active ? 'primary' : 'default'}
                            >
                              {d}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </Card>
                </View>

                <View className="gap-2.5">
                  <Text weight="semibold" className="text-[15.5px]">
                    Trong 1 tuần gần đây, bạn có bị đợt phù mạch nào không? (Cầu nối nhật ký AAS7)
                  </Text>
                  <YesNoPillsWeb
                    value={chronic.b4RecentWeekAngioedema}
                    onChange={(b4RecentWeekAngioedema) =>
                      onPatchChronic((p) => ({ ...p, b4RecentWeekAngioedema }))
                    }
                  />
                </View>
              </View>
            )}
          </View>
        )}

        {/* B.5 CÁC ĐỢT BỆNH TRƯỚC ĐÂY */}
        {currentId === 'B.5' && (
          <View className="gap-5">
            <View className="gap-2.5">
              <Text variant="h2" className="text-[20px]">
                Trước đợt này, bạn từng bị đợt tương tự chưa?
              </Text>
              <YesNoPillsWeb
                value={chronic.b5HadPreviousEpisodes}
                onChange={(b5HadPreviousEpisodes) =>
                  onPatchChronic((p) => ({ ...p, b5HadPreviousEpisodes }))
                }
              />
            </View>

            <View className="flex-row items-start gap-4">
              <View className="min-w-0 flex-1">
                <NumberField
                  label="Tuổi khởi phát"
                  placeholder="VD: 28"
                  value={chronic.b5AgeAtOnset}
                  onChange={(b5AgeAtOnset) => onPatchChronic((p) => ({ ...p, b5AgeAtOnset }))}
                />
              </View>
              <View className="min-w-0 flex-1">
                <NumberField
                  label="Số đợt trước"
                  placeholder="VD: 3"
                  value={chronic.b5PreviousCount}
                  onChange={(b5PreviousCount) =>
                    onPatchChronic((p) => ({ ...p, b5PreviousCount }))
                  }
                />
              </View>
            </View>

            <View className="gap-2.5">
              <Text weight="semibold" className="text-[15.5px]">
                Bệnh của bạn diễn tiến kiểu nào?
              </Text>
              <View className="flex-row gap-3">
                <View className="min-w-0 flex-1">
                  <SelectableOptionCard
                    mode="single"
                    title="Gần như liên tục, hiếm khi hết hẳn"
                    selected={chronic.b5Course === 'continuous'}
                    onPress={() => onPatchChronic((p) => ({ ...p, b5Course: 'continuous' }))}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <SelectableOptionCard
                    mode="single"
                    title="Từng đợt, giữa các đợt hết hoàn toàn"
                    selected={chronic.b5Course === 'intermittent'}
                    onPress={() => onPatchChronic((p) => ({ ...p, b5Course: 'intermittent' }))}
                  />
                </View>
              </View>
            </View>

            <View className="gap-2.5">
              <Text weight="semibold" className="text-[15.5px]">
                Đã từng cấp cứu / nhập viện vì bệnh này?
              </Text>
              <YesNoPillsWeb
                value={chronic.b5Hospitalized}
                onChange={(b5Hospitalized) => onPatchChronic((p) => ({ ...p, b5Hospitalized }))}
              />
              {chronic.b5Hospitalized === 'yes' ? (
                <TextField
                  label="Số lần cấp cứu / nhập viện"
                  placeholder="VD: 1"
                  keyboardType="number-pad"
                  value={chronic.b5HospitalizedCount}
                  onChange={(b5HospitalizedCount) =>
                    onPatchChronic((p) => ({ ...p, b5HospitalizedCount }))
                  }
                />
              ) : null}
            </View>

            <TextField
              label={questionTexts.b5LastEpisodeAgo}
              placeholder="VD: 6 tháng trước"
              value={chronic.b5LastEpisodeAgo ?? ''}
              onChange={(b5LastEpisodeAgo) =>
                onPatchChronic((p) => ({ ...p, b5LastEpisodeAgo }))
              }
            />

            <TextField
              label="Mô tả thêm diễn biến các đợt trước (không bắt buộc)"
              multiline
              value={chronic.b5Notes}
              onChange={(b5Notes) => onPatchChronic((p) => ({ ...p, b5Notes }))}
            />
          </View>
        )}

        {/* B.6 THUỐC ĐÃ DÙNG (DANH SÁCH + CHỤP/TẢI ẢNH VỎ THUỐC) */}
        {currentId === 'B.6' && (
          <View className="gap-4">
            <View className="gap-2.5">
              <Text variant="h2" className="text-[20px]">
                Bạn đã tự điều trị hoặc được điều trị chưa?
              </Text>
              <YesNoPillsWeb
                value={chronic.b6TreatedBefore}
                onChange={(b6TreatedBefore) =>
                  onPatchChronic((p) => ({ ...p, b6TreatedBefore }))
                }
              />
            </View>

            {chronic.b6TreatedBefore === 'yes' ? (
              <>
                <Card padding="md" className="bg-surface-2">
                  <Text className="text-[14.5px] leading-[21px] text-muted">
                    Không nhớ tên thuốc thì tải ảnh vỏ thuốc hoặc đơn cũ ngay trong từng thẻ thuốc bên dưới.
                  </Text>
                </Card>

                <DynamicCardList
                  items={chronic.b6Drugs}
                  itemTitle={(_item, i) => `Thuốc ${i + 1}`}
                  addLabel="+ Thêm thuốc"
                  onAdd={() =>
                    onPatchChronic((p) => ({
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
                    onPatchChronic((p) => ({
                      ...p,
                      b6Drugs: p.b6Drugs.filter((_, i) => i !== idx),
                    }))
                  }
                  renderItem={(drug, idx) => {
                    const updateDrug = (patch: Partial<typeof drug>) =>
                      onPatchChronic((p) => ({
                        ...p,
                        b6Drugs: p.b6Drugs.map((d, i) => (i === idx ? { ...d, ...patch } : d)),
                      }));
                    return (
                      <View className="gap-3.5">
                        <View className="flex-row items-start gap-4">
                          <View className="min-w-0 flex-1">
                            <TextField
                              label="Tên thuốc (hoặc để trống nếu tải ảnh vỏ thuốc)"
                              placeholder="VD: Loratadin 10mg"
                              value={drug.name}
                              onChange={(name) => updateDrug({ name })}
                            />
                          </View>
                          <View className="min-w-0 flex-1 flex-row gap-3">
                            <View className="min-w-0 flex-1">
                              <TextField
                                label="Liều dùng"
                                placeholder="1 viên/ngày"
                                value={drug.dosage}
                                onChange={(dosage) => updateDrug({ dosage })}
                              />
                            </View>
                            <View className="min-w-0 flex-1">
                              <TextField
                                label="Thời gian"
                                placeholder="3 tuần"
                                value={drug.duration}
                                onChange={(duration) => updateDrug({ duration })}
                              />
                            </View>
                          </View>
                        </View>

                        <View className="flex-row items-start gap-4">
                          <View className="min-w-0 flex-1 gap-1.5">
                            <Text variant="caption" weight="semibold" tone="muted">
                              Tuân thủ
                            </Text>
                            <View className="flex-row gap-2">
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
                                    'min-h-[40px] flex-1 items-center justify-center rounded-input border-[1.5px]',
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

                          <View className="min-w-0 flex-1 gap-1.5">
                            <Text variant="caption" weight="semibold" tone="muted">
                              Đáp ứng
                            </Text>
                            <View className="flex-row gap-2">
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
                                    'min-h-[40px] flex-1 items-center justify-center rounded-input border-[1.5px]',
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
                        </View>

                        <ImagePickerField
                          label="Chụp / tải ảnh vỏ thuốc hoặc đơn cũ (tùy chọn)"
                          value={drug.photo ? [drug.photo] : []}
                          columns={4}
                          max={1}
                          onChange={(list) => updateDrug({ photo: list[0] ?? null })}
                        />
                      </View>
                    );
                  }}
                />
              </>
            ) : null}
          </View>
        )}

        {/* B.7 TIỀN SỬ BẢN THÂN (PREFILL XANH NHẠT TỪ BƯỚC 3) */}
        {currentId === 'B.7' && (
          <View className="gap-3.5">
            <View className="gap-0.5">
              <Text variant="h2" className="text-[20px]">
                Tiền sử bản thân
              </Text>
              <Text className="text-[14.5px] text-muted">
                Chọn Có / Không / Không rõ cho từng mục. Hai mục nền xanh nhạt được điền sẵn từ Bước 3.
              </Text>
            </View>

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
                  'flex-row flex-wrap items-center justify-between gap-4',
                  row.prefill && 'border-primary/45 bg-primary-soft/45',
                )}
              >
                <View className="min-w-[260px] flex-1 gap-1">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text weight="semibold" className="text-[15.5px] leading-[22px]">
                      {row.label}
                    </Text>
                    {row.prefill ? <Badge label="Bước 3" tone="primary" dot={false} /> : null}
                  </View>
                  {row.prefill ? (
                    <Text className="text-[13.5px] font-sans-medium text-primary">
                      {row.hint}
                    </Text>
                  ) : null}
                </View>

                <View className="w-[280px] shrink-0">
                  <YesNoPillsWeb
                    value={chronic[row.key]}
                    onChange={(val) => onPatchChronic((p) => ({ ...p, [row.key]: val }))}
                  />
                </View>
              </Card>
            ))}

            <HistoryDetails />
            {chronic.b7OtherDisease === 'yes' ? (
              <TextField
                label="Ghi rõ bệnh lý khác"
                value={chronic.b7OtherDiseaseDetail}
                onChange={(b7OtherDiseaseDetail) =>
                  onPatchChronic((p) => ({ ...p, b7OtherDiseaseDetail }))
                }
              />
            ) : null}
          </View>
        )}

        {/* B.8 TIỀN SỬ GIA ĐÌNH */}
        {currentId === 'B.8' && (
          <View className="gap-4">
            <View className="gap-2.5">
              <Text variant="h2" className="text-[20px]">
                Trong gia đình có ai từng mắc mày đay mạn, bệnh tự miễn, hoặc bệnh cơ địa?
              </Text>
              <YesNoPillsWeb
                value={chronic.b8FamilyHas}
                onChange={(b8FamilyHas) => onPatchChronic((p) => ({ ...p, b8FamilyHas }))}
              />
            </View>

            {chronic.b8FamilyHas === 'yes' ? (
              <DynamicCardList
                items={chronic.b8FamilyMembers}
                itemTitle={(_m, i) => `Người thân ${i + 1}`}
                addLabel="+ Thêm người trong gia đình"
                onAdd={() =>
                  onPatchChronic((p) => ({
                    ...p,
                    b8FamilyMembers: [
                      ...p.b8FamilyMembers,
                      { id: `fam-${Date.now()}`, relation: '', condition: '', note: '' },
                    ],
                  }))
                }
                onRemove={(idx) =>
                  onPatchChronic((p) => ({
                    ...p,
                    b8FamilyMembers: p.b8FamilyMembers.filter((_, i) => i !== idx),
                  }))
                }
                renderItem={(member, idx) => {
                  const updateMember = (patch: Partial<typeof member>) =>
                    onPatchChronic((p) => ({
                      ...p,
                      b8FamilyMembers: p.b8FamilyMembers.map((m, i) =>
                        i === idx ? { ...m, ...patch } : m,
                      ),
                    }));
                  return (
                    <View className="gap-3">
                      <View className="flex-row items-start gap-4">
                        <View className="min-w-0 flex-1">
                          <TextField
                            label="Quan hệ"
                            placeholder="VD: Mẹ"
                            value={member.relation}
                            onChange={(relation) => updateMember({ relation })}
                          />
                        </View>
                        <View className="min-w-0 flex-1">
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
            ) : null}
          </View>
        )}
      </Card>

      <RedAlertWebModal
        visible={redAlertPopup}
        title="Cảnh báo vị trí nguy hiểm"
        heading="Phù nề vùng Họng – Thanh quản có nguy cơ gây nghẽn thở"
        description="Nếu đang khó thở hoặc nuốt vướng, hãy mở màn hình Sàng lọc & Gọi 115 ngay lập tức."
        continueLabel="Tôi không khó thở, tiếp tục khai báo"
        onOpenTriage={onOpenTriage}
        onDismiss={onDismissRedAlert}
      />
    </IntakeWebWizardShell>
  );
}
