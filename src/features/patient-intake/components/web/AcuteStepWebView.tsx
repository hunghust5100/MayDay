import { Image } from 'expo-image';
import { ArrowRight, Check, LayoutGrid } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { DateField, TextField } from '@/shared/form';
import { Button, Card, Divider, Icon, ProgressBar, Text, WebStatusPill } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { SelectableOptionCard } from '../SelectableOptionCard';
import type {
  AcuteBranchData,
  CompareVsUsual,
  OrganThreeTier,
  PatientIntakeDraft,
  TimingEntry,
  TimingRelation,
  YesNoUnknown,
} from '../../types';
import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';
import { RedAlertWebModal } from './RedAlertWebModal';

type AcuteSectionItem = {
  readonly id: string;
  readonly title: string;
};

const COMPARE_CHOICES: { value: CompareVsUsual; label: string }[] = [
  { value: 'new', label: 'Mới xuất hiện' },
  { value: 'worsened', label: 'Tăng nặng' },
  { value: 'unchanged', label: 'Không thay đổi' },
];

const TIMING_RELATIONS: { value: TimingRelation; label: string }[] = [
  { value: 'before', label: 'Trước' },
  { value: 'concurrent', label: 'Đồng thời' },
  { value: 'after', label: 'Sau' },
  { value: 'none', label: 'Không' },
];

function toggleMultiWithNone(list: string[], item: string): string[] {
  if (item === 'Không có') return ['Không có'];
  const withoutNone = list.filter((x) => x !== 'Không có');
  return withoutNone.includes(item)
    ? withoutNone.filter((x) => x !== item)
    : [...withoutNone, item];
}

function pairOptions<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

function OrganThreeTierWeb({
  question,
  symptoms,
  historyTitle,
  histories,
  value,
  onChange,
  onDangerSelected,
  dangerBannerText,
}: {
  question: string;
  symptoms: { label: string; danger?: boolean }[];
  historyTitle: string;
  histories: string[];
  value: OrganThreeTier;
  onChange: (next: OrganThreeTier) => void;
  onDangerSelected?: () => void;
  dangerBannerText?: string;
}) {
  const hasDanger = symptoms.some((s) => s.danger && value.symptoms.includes(s.label));
  const symptomRows = pairOptions(symptoms);

  return (
    <View className="gap-6">
      <View className="gap-3">
        <View className="gap-0.5">
          <Text variant="h2" className="text-[20px] leading-[28px]">
            {question}
          </Text>
          <Text className="text-[14.5px] text-muted">Có thể chọn nhiều biểu hiện cùng lúc</Text>
        </View>

        <View className="gap-3">
          {symptomRows.map((row, rowIdx) => (
            <View key={`s-row-${rowIdx}`} className="flex-row gap-3">
              {row.map((sym) => {
                const selected = value.symptoms.includes(sym.label);
                return (
                  <View key={sym.label} className="min-w-0 flex-1">
                    <SelectableOptionCard
                      mode="multi"
                      tone={sym.danger ? 'danger' : 'primary'}
                      title={sym.label}
                      selected={selected}
                      onPress={() => {
                        const nextSymptoms = toggleMultiWithNone(value.symptoms, sym.label);
                        onChange({ ...value, symptoms: nextSymptoms });
                        if (sym.danger && !selected) {
                          onDangerSelected?.();
                        }
                      }}
                    />
                  </View>
                );
              })}
              {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
            </View>
          ))}
        </View>
      </View>

      {hasDanger && dangerBannerText ? (
        <Card padding="md" className="border-danger bg-danger-soft">
          <Text weight="semibold" tone="danger" className="text-[15px] leading-[22px]">
            {dangerBannerText}
          </Text>
        </Card>
      ) : null}

      <Divider />

      <View className="gap-2.5">
        <Text weight="semibold" className="text-[16px]">
          {historyTitle}
        </Text>
        {histories.length > 0 ? (
          <View className="flex-row flex-wrap gap-2.5">
            {histories.map((h) => {
              const active = value.history.includes(h);
              return (
                <Pressable
                  key={h}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                  onPress={() =>
                    onChange({ ...value, history: toggleMultiWithNone(value.history, h) })
                  }
                  className={cn(
                    'min-h-[44px] items-center justify-center rounded-full border-[1.5px] px-4 py-2 active:opacity-80',
                    active
                      ? 'border-primary bg-primary-soft'
                      : 'border-border bg-surface hover:border-primary/45',
                  )}
                >
                  <Text className="text-[14.5px]" weight="semibold" tone={active ? 'primary' : 'default'}>
                    {h}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <TextField
            label="Ghi rõ nếu có (bỏ trống nếu không)"
            placeholder="Nhập tiền sử bệnh lý liên quan..."
            multiline
            value={value.history.join(', ')}
            onChange={(text) => onChange({ ...value, history: text.trim() ? [text] : [] })}
          />
        )}
      </View>

      <Divider />

      <View className="gap-2.5">
        <Text weight="semibold" className="text-[16px]">
          So với thường ngày, biểu hiện hiện tại là?
        </Text>
        <View className="flex-row gap-3">
          {COMPARE_CHOICES.map((item) => {
            const active = value.vsUsual === item.value;
            return (
              <Pressable
                key={item.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => onChange({ ...value, vsUsual: item.value })}
                className={cn(
                  'min-h-[48px] flex-1 items-center justify-center rounded-input border-[1.5px] px-3 py-2.5 active:opacity-80',
                  active
                    ? 'border-primary bg-primary-soft/60'
                    : 'border-border bg-surface hover:border-primary/45',
                )}
              >
                <Text
                  weight={active ? 'bold' : 'semibold'}
                  tone={active ? 'primary' : 'default'}
                  className="text-[15px]"
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function TimingMatrixRowWeb({
  title,
  value,
  onChange,
}: {
  title: string;
  value: TimingEntry;
  onChange: (next: TimingEntry) => void;
}) {
  return (
    <Card padding="md" className="gap-3 bg-bg/45">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <Text weight="semibold" className="min-w-[200px] flex-1 text-[15.5px] leading-[22px]">
          {title}
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {TIMING_RELATIONS.map((rel) => {
            const active = value.relation === rel.value;
            return (
              <Pressable
                key={rel.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() =>
                  onChange({
                    relation: rel.value,
                    daysBefore: rel.value === 'before' ? value.daysBefore : '',
                  })
                }
                className={cn(
                  'min-h-[40px] items-center justify-center rounded-full border px-4 py-1.5 active:opacity-80',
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
                  {rel.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {value.relation === 'before' ? (
        <TextField
          label="Trước lúc nổi mày đay bao lâu?"
          placeholder="VD: Cách 3 ngày"
          value={value.daysBefore}
          onChange={(daysBefore) => onChange({ ...value, daysBefore })}
        />
      ) : null}
    </Card>
  );
}

function YesNoSegmentedWeb({
  question,
  value,
  onChange,
}: {
  question: string;
  value: YesNoUnknown | null;
  onChange: (next: YesNoUnknown) => void;
}) {
  return (
    <View className="gap-3">
      <Text variant="h2" className="text-[20px] leading-[28px]">
        {question}
      </Text>
      <View className="flex-row gap-3">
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
                'min-h-[50px] flex-1 items-center justify-center rounded-input border-[1.5px] py-2.5 active:opacity-80',
                active
                  ? 'border-primary bg-primary-soft'
                  : 'border-border bg-surface hover:border-primary/45',
              )}
            >
              <Text className="text-[15.5px]" weight="semibold" tone={active ? 'primary' : 'default'}>
                {item.l}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export type AcuteStepWebViewProps = {
  sections: readonly AcuteSectionItem[];
  current: AcuteSectionItem;
  stepIndex: number;
  isLast: boolean;
  draft: PatientIntakeDraft;
  onsetChips: readonly string[];
  skinSymptoms: readonly string[];
  skinHistories: readonly string[];
  respiratorySymptoms: { label: string; danger?: boolean }[];
  respiratoryHistories: readonly string[];
  cardioSymptoms: { label: string; danger?: boolean }[];
  cardioHistories: readonly string[];
  giSymptoms: { label: string; danger?: boolean }[];
  giHistories: readonly string[];
  comorbidityLabels: Record<string, string>;
  submitting: boolean;
  redAlertPopup: boolean;
  lastSavedAt: string | null;
  onPatchAcute: (updater: (prev: AcuteBranchData) => AcuteBranchData) => void;
  onJumpToStep: (stepId: string) => void;
  onOpenMap: () => void;
  onBack: () => void;
  onNext: () => void;
  onTriggerRedAlert: () => void;
  onDismissRedAlert: () => void;
  onOpenTriage: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn khai báo từng bước A.1–A.9 (Nhánh A) trên Desktop Web:
 * - Cột trái (asideWidth=290): Mini-map A.1–A.9 nhảy nhanh + tiến độ
 * - Cột phải: Form từng bước + cảnh báo đỏ kích hoạt Bước 0 + prefill A.8 từ Bước 3.
 */
export function AcuteStepWebView({
  sections,
  current,
  stepIndex,
  isLast,
  draft,
  onsetChips,
  skinSymptoms,
  skinHistories,
  respiratorySymptoms,
  respiratoryHistories,
  cardioSymptoms,
  cardioHistories,
  giSymptoms,
  giHistories,
  comorbidityLabels,
  submitting,
  redAlertPopup,
  lastSavedAt,
  onPatchAcute,
  onJumpToStep,
  onOpenMap,
  onBack,
  onNext,
  onTriggerRedAlert,
  onDismissRedAlert,
  onOpenTriage,
  onNavigateHome,
}: AcuteStepWebViewProps) {
  const doneSet = new Set(draft.acute.completedSteps);
  const progress = (stepIndex + 1) / sections.length;
  const selectedComorbidityNames = draft.risk.comorbidities.map(
    (code) => comorbidityLabels[code] ?? code,
  );

  const miniMapAside = (
    <Card padding="md" className="gap-3.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="label">Tiến độ Nhánh A</Text>
        <WebStatusPill label={`${doneSet.size}/${sections.length}`} tone="primary" />
      </View>

      <ProgressBar value={doneSet.size / sections.length} tone="primary" />

      <View className="gap-1.5">
        {sections.map((sec, idx) => {
          const isActive = sec.id === current.id;
          const isDone = doneSet.has(sec.id);

          return (
            <Pressable
              key={sec.id}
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
          );
        })}
      </View>

      <Divider />

      <Button
        title="Xem bản đồ A.map"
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
        { label: 'Bản đồ Nhánh A', onPress: onOpenMap },
        { label: current.id },
      ]}
      title={current.title}
      stepLabel="NHÁNH A · MÀY ĐAY CẤP"
      refTag={`${stepIndex + 1}/${sections.length}`}
      progress={progress}
      aside={miniMapAside}
      asideWidth={290}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      backDisabled={submitting}
      primaryAction={{
        title: isLast ? 'Hoàn tất & lưu bệnh án' : 'Tiếp tục',
        rightIcon: isLast ? Check : ArrowRight,
        loading: submitting,
        onPress: onNext,
      }}
    >
      <Card padding="lg" className="gap-5">
        {current.id === 'A.1' && (
          <View className="gap-5">
            <Text variant="h2" className="text-[20px] leading-[28px]">
              Đợt này xuất hiện từ khi nào?
            </Text>

            <View className="flex-row flex-wrap gap-2.5">
              {onsetChips.map((chip) => {
                const active = draft.acute.onsetQuick === chip;
                return (
                  <Pressable
                    key={chip}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    onPress={() => onPatchAcute((p) => ({ ...p, onsetQuick: chip }))}
                    className={cn(
                      'min-h-[46px] items-center justify-center rounded-input border-[1.5px] px-4 py-2 active:opacity-80',
                      active
                        ? 'border-primary bg-primary-soft'
                        : 'border-border bg-surface hover:border-primary/45',
                    )}
                  >
                    <Text weight="semibold" tone={active ? 'primary' : 'default'} className="text-[15px]">
                      {chip}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <DateField
              presentation="dialog"
              label="Hoặc chọn ngày cụ thể"
              value={draft.acute.onsetDate}
              onChange={(onsetDate) => onPatchAcute((p) => ({ ...p, onsetDate }))}
            />

            <Card padding="md" className="bg-surface-2">
              <Text className="text-[14.5px] leading-[21px] text-muted">
                Mốc thời gian này giúp bác sĩ đánh giá diễn tiến cấp (&lt; 6 tuần) chính xác hơn.
              </Text>
            </Card>
          </View>
        )}

        {current.id === 'A.2' && (
          <View className="gap-5">
            {draft.classify.photos[0]?.uri ? (
              <Card
                padding="md"
                className="flex-row items-center gap-3.5 border-primary/40 bg-primary-soft/45"
              >
                <Image
                  source={{ uri: draft.classify.photos[0].uri }}
                  style={{ width: 64, height: 64, borderRadius: 10 }}
                  contentFit="cover"
                />
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text weight="bold" tone="primary" className="text-[15px]">
                    Đã gắn ảnh tổn thương từ Bước 2
                  </Text>
                  <Text className="text-[14.5px] text-muted">
                    Không cần chụp lại trừ khi bạn muốn bổ sung ở lần khám sau.
                  </Text>
                </View>
              </Card>
            ) : null}

            <OrganThreeTierWeb
              question="Đợt này bạn đang có biểu hiện nào ở da?"
              symptoms={skinSymptoms.map((label) => ({ label }))}
              historyTitle="Tiền sử bệnh da liên quan"
              histories={[...skinHistories]}
              value={draft.acute.skin}
              onChange={(skin) => onPatchAcute((p) => ({ ...p, skin }))}
            />
          </View>
        )}

        {current.id === 'A.3' && (
          <OrganThreeTierWeb
            question="Bạn có triệu chứng hô hấp nào không?"
            symptoms={respiratorySymptoms}
            historyTitle="Tiền sử bệnh hô hấp"
            histories={[...respiratoryHistories]}
            value={draft.acute.respiratory}
            onChange={(respiratory) => onPatchAcute((p) => ({ ...p, respiratory }))}
            dangerBannerText="Chọn triệu chứng hô hấp sẽ kích hoạt lại cảnh báo phản vệ Bước 0."
            onDangerSelected={onTriggerRedAlert}
          />
        )}

        {current.id === 'A.4' && (
          <OrganThreeTierWeb
            question="Bạn có biểu hiện tuần hoàn nào không?"
            symptoms={cardioSymptoms}
            historyTitle="Tiền sử tim mạch liên quan"
            histories={[...cardioHistories]}
            value={draft.acute.cardiovascular}
            onChange={(cardiovascular) => onPatchAcute((p) => ({ ...p, cardiovascular }))}
            dangerBannerText="Dấu hiệu chóng mặt, tức ngực, sắp ngất có thể là cảnh báo sốc phản vệ."
            onDangerSelected={onTriggerRedAlert}
          />
        )}

        {current.id === 'A.5' && (
          <OrganThreeTierWeb
            question="Bạn có biểu hiện tiêu hóa nào không?"
            symptoms={giSymptoms}
            historyTitle="Tiền sử bệnh tiêu hóa"
            histories={[...giHistories]}
            value={draft.acute.gastrointestinal}
            onChange={(gastrointestinal) => onPatchAcute((p) => ({ ...p, gastrointestinal }))}
            dangerBannerText="Đau bụng quặn hoặc nôn mửa liên tục có thể là biểu hiện phản vệ."
            onDangerSelected={onTriggerRedAlert}
          />
        )}

        {current.id === 'A.6' && (
          <View className="gap-4">
            <View className="gap-0.5">
              <Text variant="h2" className="text-[20px] leading-[28px]">
                Các dấu hiệu nhiễm trùng gần đây xảy ra khi nào so với lúc nổi mày đay?
              </Text>
              <Text className="text-[14.5px] text-muted">
                Chọn mốc thời gian tương ứng cho từng nhóm triệu chứng.
              </Text>
            </View>

            <TimingMatrixRowWeb
              title="Ho, hắt hơi, đau họng, sổ mũi"
              value={draft.acute.infections.respiratory ?? { relation: null, daysBefore: '' }}
              onChange={(entry) =>
                onPatchAcute((p) => ({
                  ...p,
                  infections: { ...p.infections, respiratory: entry },
                }))
              }
            />

            <TimingMatrixRowWeb
              title="Tiểu buốt hoặc tiểu rắt"
              value={draft.acute.infections.urinary ?? { relation: null, daysBefore: '' }}
              onChange={(entry) =>
                onPatchAcute((p) => ({
                  ...p,
                  infections: { ...p.infections, urinary: entry },
                }))
              }
            />

            <TimingMatrixRowWeb
              title="Mụn hoặc nhọt"
              value={draft.acute.infections.skin ?? { relation: null, daysBefore: '' }}
              onChange={(entry) =>
                onPatchAcute((p) => ({
                  ...p,
                  infections: { ...p.infections, skin: entry },
                }))
              }
            />

            <TextField
              label="Biểu hiện nhiễm trùng khác (nếu có)"
              placeholder="Sốt, tiêu chảy nhiễm trùng, sâu răng..."
              value={draft.acute.infectionOtherDetail}
              onChange={(infectionOtherDetail) =>
                onPatchAcute((p) => ({ ...p, infectionOtherDetail }))
              }
            />
          </View>
        )}

        {current.id === 'A.7' && (
          <View className="gap-4">
            <YesNoSegmentedWeb
              question="Bạn đã tự điều trị hoặc dùng thuốc gì cho đợt này chưa?"
              value={draft.acute.treatmentBeforeVisit}
              onChange={(treatmentBeforeVisit) =>
                onPatchAcute((p) => ({ ...p, treatmentBeforeVisit }))
              }
            />

            {draft.acute.treatmentBeforeVisit === 'yes' ? (
              <TextField
                label="Tên thuốc / cách điều trị đã dùng"
                placeholder="VD: Loratadine 10mg, thuốc bôi..."
                multiline
                value={draft.acute.treatmentDetails}
                onChange={(treatmentDetails) => onPatchAcute((p) => ({ ...p, treatmentDetails }))}
              />
            ) : null}
          </View>
        )}

        {current.id === 'A.8' && (
          <View className="gap-5">
            <Text variant="h2" className="text-[20px] leading-[28px]">
              Xác nhận tiền sử bản thân
            </Text>

            <Card padding="lg" className="gap-2.5 border-primary/45 bg-primary-soft/55">
              <View className="flex-row items-center justify-between gap-2">
                <Text weight="bold" tone="primary" className="text-[15px]">
                  Đã lấy tự động từ Bước 3 — không cần nhập lại
                </Text>
                <WebStatusPill label="Bước 3" tone="primary" dot={false} />
              </View>
              <Divider className="my-1" />
              <Text className="text-[15.5px] leading-[23px] text-text">
                • Dị ứng thuốc/thức ăn:{' '}
                <Text weight="semibold">
                  {draft.risk.hasAllergyHistory === 'yes'
                    ? draft.risk.allergyHistoryDetail || 'Có'
                    : draft.risk.hasAllergyHistory === 'no'
                      ? 'Không'
                      : 'Chưa khai báo'}
                </Text>
              </Text>
              <Text className="text-[15.5px] leading-[23px] text-text">
                • Tiền sử phản vệ:{' '}
                <Text weight="semibold">
                  {draft.risk.hasAnaphylaxisHistory === 'yes'
                    ? draft.risk.anaphylaxisHistoryDetail || 'Có'
                    : draft.risk.hasAnaphylaxisHistory === 'no'
                      ? 'Không'
                      : 'Chưa khai báo'}
                </Text>
              </Text>
              <Text className="text-[15.5px] leading-[23px] text-text">
                • Bệnh nền đã chọn:{' '}
                <Text weight="semibold">
                  {selectedComorbidityNames.length
                    ? `${selectedComorbidityNames.length} mục (${selectedComorbidityNames.join(', ')})`
                    : 'Không có'}
                </Text>
              </Text>
            </Card>

            <View className="flex-row gap-4">
              <View className="min-w-0 flex-1">
                <TextField
                  label="Trước đây từng bị mày đay cấp bao nhiêu lần?"
                  placeholder="VD: 2 lần / Chưa từng"
                  value={draft.acute.a8PreviousCount ?? ''}
                  onChange={(a8PreviousCount) => onPatchAcute((p) => ({ ...p, a8PreviousCount }))}
                />
              </View>
              <View className="min-w-0 flex-1">
                <TextField
                  label="Bị mày đay lần đầu khi bao nhiêu tuổi?"
                  placeholder="VD: 24 tuổi"
                  value={draft.acute.a8FirstAge ?? ''}
                  onChange={(a8FirstAge) => onPatchAcute((p) => ({ ...p, a8FirstAge }))}
                />
              </View>
            </View>

            <View className="flex-row gap-4">
              <View className="min-w-0 flex-1">
                <TextField
                  label="Đợt gần nhất trước đây cách bao lâu?"
                  placeholder="VD: 6 tháng trước"
                  value={draft.acute.a8LastEpisodeAgo ?? ''}
                  onChange={(a8LastEpisodeAgo) => onPatchAcute((p) => ({ ...p, a8LastEpisodeAgo }))}
                />
              </View>
              <View className="min-w-0 flex-1">
                <TextField
                  label="Mỗi đợt thường kéo dài trung bình bao lâu?"
                  placeholder="VD: 3–5 ngày"
                  value={draft.acute.a8AvgDuration ?? ''}
                  onChange={(a8AvgDuration) => onPatchAcute((p) => ({ ...p, a8AvgDuration }))}
                />
              </View>
            </View>

            <TextField
              label="Ghi chú thêm về tiền sử bản thân (không bắt buộc)"
              multiline
              placeholder="Bệnh lý khác nếu có..."
              value={draft.acute.selfHistoryNotes}
              onChange={(selfHistoryNotes) => onPatchAcute((p) => ({ ...p, selfHistoryNotes }))}
            />
          </View>
        )}

        {current.id === 'A.9' && (
          <View className="gap-4">
            <YesNoSegmentedWeb
              question="Trong gia đình có ai từng mắc mày đay, dị ứng hoặc bệnh cơ địa không?"
              value={draft.acute.familyHistoryHas}
              onChange={(familyHistoryHas) => onPatchAcute((p) => ({ ...p, familyHistoryHas }))}
            />

            {draft.acute.familyHistoryHas === 'yes' ? (
              <TextField
                label="Ghi rõ người thân & bệnh lý"
                multiline
                placeholder="VD: Mẹ bị viêm mũi dị ứng..."
                value={draft.acute.familyHistoryDetail}
                onChange={(familyHistoryDetail) =>
                  onPatchAcute((p) => ({ ...p, familyHistoryDetail }))
                }
              />
            ) : null}
          </View>
        )}
      </Card>

      <RedAlertWebModal
        visible={redAlertPopup}
        title="Cảnh báo dấu hiệu nguy hiểm"
        heading="Triệu chứng bạn vừa chọn thuộc nhóm Báo động đỏ"
        description="Khuyến cáo dừng khai báo và mở màn hướng dẫn sơ cứu / gọi cấp cứu 115 ngay nếu đang khó thở, sưng họng hoặc chóng mặt."
        continueLabel="Tôi đã an toàn, tiếp tục khai báo"
        onOpenTriage={onOpenTriage}
        onDismiss={onDismissRedAlert}
      />
    </IntakeWebWizardShell>
  );
}
