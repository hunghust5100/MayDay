import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { AlertTriangle, PhoneCall } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { DateField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  Button,
  Card,
  ContentModal,
  Icon,
  Screen,
  Text,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { submitAcuteIntake } from '../api/submitIntake';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { ThreeLevelComparePicker } from '../components/ThreeLevelComparePicker';
import { TimingMatrixRow } from '../components/TimingMatrixRow';
import { AcuteStepWebView } from '../components/web/AcuteStepWebView';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { OrganThreeTier, YesNoUnknown } from '../types';
import { ACUTE_SECTIONS } from './AcuteMapScreen';

const ONSET_CHIPS = ['Hôm nay', '2 ngày trước', '1 tuần', '2–3 tuần', '4–6 tuần'] as const;

const SKIN_SYMPTOMS = [
  'Sẩn phù lan rộng',
  'Phù mạch (sưng nề)',
  'Đỏ bừng da',
  'Không có',
];
const SKIN_HISTORIES = ['Viêm da cơ địa', 'Mày đay cũ', 'Không có'];

const RESPIRATORY_SYMPTOMS = [
  { label: 'Thở khò khè', danger: true },
  { label: 'Tiếng rít thanh quản', danger: true },
  { label: 'Khó thở', danger: true },
  { label: 'Nghẹn họng', danger: true },
  { label: 'Không có', danger: false },
];
const RESPIRATORY_HISTORIES = ['Hen phế quản', 'Viêm mũi dị ứng', 'COPD', 'Không có'];

const CARDIO_SYMPTOMS = [
  { label: 'Chóng mặt, xây xẩm mặt mày', danger: true },
  { label: 'Tức ngực / hồi hộp đánh trống ngực', danger: true },
  { label: 'Ngất hoặc cảm giác sắp ngất', danger: true },
  { label: 'Không có', danger: false },
];
const CARDIO_HISTORIES = ['Tăng huyết áp', 'Bệnh tim mạch', 'Ngất tái diễn', 'Không có'];

const GI_SYMPTOMS = [
  { label: 'Đau bụng quặn', danger: true },
  { label: 'Nôn mửa liên tục', danger: true },
  { label: 'Tiêu chảy / buồn nôn nhẹ', danger: false },
  { label: 'Không có', danger: false },
];
const GI_HISTORIES = ['Viêm loét dạ dày', 'Bệnh tiêu hóa mạn', 'Không có'];

function toggleMultiWithNone(list: string[], item: string): string[] {
  if (item === 'Không có') return ['Không có'];
  const withoutNone = list.filter((x) => x !== 'Không có');
  return withoutNone.includes(item)
    ? withoutNone.filter((x) => x !== item)
    : [...withoutNone, item];
}

function OrganThreeTierSection({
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

  return (
    <View className="gap-5">
      <View className="gap-2.5">
        <Text variant="h1" className="text-[22px] leading-[30px]">
          {question}
        </Text>
        <Text variant="caption" tone="muted">
          Có thể chọn nhiều
        </Text>
        {symptoms.map((sym) => {
          const selected = value.symptoms.includes(sym.label);
          return (
            <SelectableOptionCard
              key={sym.label}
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
          );
        })}
      </View>

      {hasDanger && dangerBannerText ? (
        <Card padding="md" className="border-danger bg-danger-soft">
          <Text variant="caption" weight="semibold" tone="danger" className="text-[14px] leading-[20px]">
            {dangerBannerText}
          </Text>
        </Card>
      ) : null}

      <View className="gap-2">
        <Text weight="semibold" className="text-[15px]">
          {historyTitle}
        </Text>
        <View className="flex-row flex-wrap gap-2">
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
                  'min-h-[42px] items-center justify-center rounded-full border-[1.5px] px-3.5 py-2 active:opacity-80',
                  active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                )}
              >
                <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                  {h}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ThreeLevelComparePicker
        value={value.vsUsual}
        onChange={(vsUsual) => onChange({ ...value, vsUsual })}
      />
    </View>
  );
}

const COMORBIDITY_LABELS: Record<string, string> = {
  asthma: 'Hen phế quản',
  copd: 'COPD',
  allergic_rhinitis: 'Viêm mũi dị ứng',
  cardiovascular: 'Bệnh tim mạch',
  recurrent_syncope: 'Ngất tái diễn',
  mastocytosis: 'Rối loạn tế bào mast',
  atopic_dermatitis: 'Viêm da cơ địa',
};

/** Màn khai báo chi tiết từng phần A.1 – A.9 (Nhánh A). */
export function AcuteStepScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { step } = useLocalSearchParams<{ step: string }>();
  const auth = useSession();
  const patientId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : 0;
  const { draft, lastSavedAt, patchAcute, setLastRoute, setCreatedRecordId, resetDraft } = usePatientIntake();
  const [submitting, setSubmitting] = useState(false);
  const [redAlertPopup, setRedAlertPopup] = useState(false);

  const index = Math.max(
    0,
    ACUTE_SECTIONS.findIndex((s) => s.id === step),
  );
  const current = ACUTE_SECTIONS[index] ?? ACUTE_SECTIONS[0];
  const isLast = index === ACUTE_SECTIONS.length - 1;

  const markCompletedAndNext = async () => {
    const nextDone = Array.from(new Set([...draft.acute.completedSteps, current.id]));
    patchAcute((prev) => ({ ...prev, completedSteps: nextDone }));

    if (!isLast) {
      const nextStep = ACUTE_SECTIONS[index + 1];
      const target = `/patient/intake/acute/${nextStep.id}`;
      setLastRoute(target);
      router.push(target as Href);
      return;
    }

    if (!patientId || submitting) return;
    setSubmitting(true);
    try {
      const { recordId, missing } = await submitAcuteIntake(patientId, {
        ...draft,
        acute: { ...draft.acute, completedSteps: nextDone },
      });
      setCreatedRecordId(recordId);
      await resetDraft();
      if (missing.length) {
        toast.error(`Đã tạo bệnh án #${recordId}. Chưa lưu được ${missing.join(', ')}.`);
      } else {
        toast.success('Đã hoàn tất & lưu bệnh án mày đay cấp.');
      }
      router.replace(`/patient/records/${recordId}`);
    } catch (error) {
      toast.error(`Chưa lưu được bệnh án: ${getErrorMessage(error)}`);
    } finally {
      setSubmitting(false);
    }
  };

  const renderYesNoChoices = (
    label: string,
    value: YesNoUnknown | null,
    onChange: (next: YesNoUnknown) => void,
  ) => (
    <View className="gap-2.5">
      <Text variant="h1" className="text-[22px] leading-[30px]">
        {label}
      </Text>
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
                'min-h-[48px] flex-1 items-center justify-center rounded-input border-[1.5px] py-2.5 active:opacity-80',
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
    </View>
  );

  const handleJumpToStep = (stepId: string) => {
    const target = `/patient/intake/acute/${stepId}`;
    setLastRoute(target);
    router.replace(target as Href);
  };

  if (isDesktopWeb) {
    return (
      <AcuteStepWebView
        sections={ACUTE_SECTIONS}
        current={current}
        stepIndex={index}
        isLast={isLast}
        draft={draft}
        onsetChips={ONSET_CHIPS}
        skinSymptoms={SKIN_SYMPTOMS}
        skinHistories={SKIN_HISTORIES}
        respiratorySymptoms={RESPIRATORY_SYMPTOMS}
        respiratoryHistories={RESPIRATORY_HISTORIES}
        cardioSymptoms={CARDIO_SYMPTOMS}
        cardioHistories={CARDIO_HISTORIES}
        giSymptoms={GI_SYMPTOMS}
        giHistories={GI_HISTORIES}
        comorbidityLabels={COMORBIDITY_LABELS}
        submitting={submitting}
        redAlertPopup={redAlertPopup}
        lastSavedAt={lastSavedAt}
        onPatchAcute={patchAcute}
        onJumpToStep={handleJumpToStep}
        onOpenMap={() => router.replace('/patient/intake/acute/map' as Href)}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace('/patient/intake/acute/map' as Href)
        }
        onNext={() => void markCompletedAndNext()}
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
          stepLabel={current.title}
          progress={(index + 1) / ACUTE_SECTIONS.length}
          refTag={`${index + 1}/${ACUTE_SECTIONS.length}`}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/intake/acute/map' as Href))}
        />
      }
      footer={
        <Button
          title={isLast ? 'Hoàn tất & lưu bệnh án' : 'Tiếp tục'}
          fullWidth
          loading={submitting}
          onPress={() => void markCompletedAndNext()}
        />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        {current.id === 'A.1' && (
          <View className="gap-4">
            <Text variant="h1" className="text-[23px] leading-[31px]">
              Đợt này xuất hiện từ khi nào?
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {ONSET_CHIPS.map((chip) => {
                const active = draft.acute.onsetQuick === chip;
                return (
                  <Pressable
                    key={chip}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active }}
                    onPress={() => patchAcute((p) => ({ ...p, onsetQuick: chip }))}
                    className={cn(
                      'min-h-[44px] items-center justify-center rounded-input border-[1.5px] px-4 py-2 active:opacity-80',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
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
              label="Hoặc chọn ngày cụ thể"
              value={draft.acute.onsetDate}
              onChange={(onsetDate) => patchAcute((p) => ({ ...p, onsetDate }))}
            />
            <Card padding="md" className="bg-surface-2">
              <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                Mốc thời gian này giúp bác sĩ đánh giá diễn tiến cấp (&lt; 6 tuần) chính xác hơn.
              </Text>
            </Card>
          </View>
        )}

        {current.id === 'A.2' && (
          <View className="gap-4">
            {draft.classify.photos[0]?.uri ? (
              <Card padding="md" className="flex-row items-center gap-3 border-primary/40 bg-primary-soft/45">
                <Image
                  source={{ uri: draft.classify.photos[0].uri }}
                  style={{ width: 52, height: 52, borderRadius: 10 }}
                  contentFit="cover"
                />
                <View className="flex-1">
                  <Text weight="semibold" tone="primary" className="text-[14px]">
                    Đã gắn ảnh tổn thương từ Bước 2
                  </Text>
                  <Text variant="caption" tone="muted">
                    Không cần chụp lại trừ khi bạn muốn bổ sung.
                  </Text>
                </View>
              </Card>
            ) : null}
            <OrganThreeTierSection
              question="Đợt này bạn đang có biểu hiện nào ở da?"
              symptoms={SKIN_SYMPTOMS.map((label) => ({ label }))}
              historyTitle="Tiền sử bệnh da liên quan"
              histories={SKIN_HISTORIES}
              value={draft.acute.skin}
              onChange={(skin) => patchAcute((p) => ({ ...p, skin }))}
            />
          </View>
        )}

        {current.id === 'A.3' && (
          <OrganThreeTierSection
            question="Bạn có triệu chứng hô hấp nào không?"
            symptoms={RESPIRATORY_SYMPTOMS}
            historyTitle="Tiền sử bệnh hô hấp"
            histories={RESPIRATORY_HISTORIES}
            value={draft.acute.respiratory}
            onChange={(respiratory) => patchAcute((p) => ({ ...p, respiratory }))}
            dangerBannerText="Chọn triệu chứng hô hấp sẽ kích hoạt lại cảnh báo phản vệ Bước 0."
            onDangerSelected={() => setRedAlertPopup(true)}
          />
        )}

        {current.id === 'A.4' && (
          <OrganThreeTierSection
            question="Bạn có biểu hiện tuần hoàn nào không?"
            symptoms={CARDIO_SYMPTOMS}
            historyTitle="Tiền sử tim mạch liên quan"
            histories={CARDIO_HISTORIES}
            value={draft.acute.cardiovascular}
            onChange={(cardiovascular) => patchAcute((p) => ({ ...p, cardiovascular }))}
            dangerBannerText="Dấu hiệu chóng mặt, tức ngực, sắp ngất có thể là cảnh báo sốc phản vệ."
            onDangerSelected={() => setRedAlertPopup(true)}
          />
        )}

        {current.id === 'A.5' && (
          <OrganThreeTierSection
            question="Bạn có biểu hiện tiêu hóa nào không?"
            symptoms={GI_SYMPTOMS}
            historyTitle="Tiền sử bệnh tiêu hóa"
            histories={GI_HISTORIES}
            value={draft.acute.gastrointestinal}
            onChange={(gastrointestinal) => patchAcute((p) => ({ ...p, gastrointestinal }))}
            dangerBannerText="Đau bụng quặn hoặc nôn mửa liên tục có thể là biểu hiện phản vệ."
            onDangerSelected={() => setRedAlertPopup(true)}
          />
        )}

        {current.id === 'A.6' && (
          <View className="gap-3">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Các dấu hiệu nhiễm trùng gần đây xảy ra khi nào so với lúc nổi mày đay?
            </Text>
            <TimingMatrixRow
              title="Ho, hắt hơi, đau họng, sổ mũi"
              value={draft.acute.infections.respiratory ?? { relation: null, daysBefore: '' }}
              onChange={(entry) =>
                patchAcute((p) => ({
                  ...p,
                  infections: { ...p.infections, respiratory: entry },
                }))
              }
            />
            <TimingMatrixRow
              title="Tiểu buốt hoặc tiểu rắt"
              value={draft.acute.infections.urinary ?? { relation: null, daysBefore: '' }}
              onChange={(entry) =>
                patchAcute((p) => ({
                  ...p,
                  infections: { ...p.infections, urinary: entry },
                }))
              }
            />
            <TimingMatrixRow
              title="Mụn hoặc nhọt"
              value={draft.acute.infections.skin ?? { relation: null, daysBefore: '' }}
              onChange={(entry) =>
                patchAcute((p) => ({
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
                patchAcute((p) => ({ ...p, infectionOtherDetail }))
              }
            />
          </View>
        )}

        {current.id === 'A.7' && (
          <View className="gap-4">
            {renderYesNoChoices(
              'Bạn đã tự điều trị hoặc dùng thuốc gì cho đợt này chưa?',
              draft.acute.treatmentBeforeVisit,
              (treatmentBeforeVisit) => patchAcute((p) => ({ ...p, treatmentBeforeVisit })),
            )}
            {draft.acute.treatmentBeforeVisit === 'yes' && (
              <TextField
                label="Tên thuốc / cách điều trị đã dùng"
                placeholder="VD: Loratadine 10mg, thuốc bôi..."
                multiline
                value={draft.acute.treatmentDetails}
                onChange={(treatmentDetails) => patchAcute((p) => ({ ...p, treatmentDetails }))}
              />
            )}
          </View>
        )}

        {current.id === 'A.8' && (
          <View className="gap-4">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Xác nhận tiền sử bản thân
            </Text>
            <Card padding="md" className="gap-2 border-primary/40 bg-primary-soft/55">
              <Text variant="caption" weight="bold" tone="primary">
                Đã lấy từ Bước 3 — không cần nhập lại
              </Text>
              <Text className="text-[15px]">
                • Dị ứng thuốc/thức ăn:{' '}
                {draft.risk.hasAllergyHistory === 'yes'
                  ? [draft.risk.foodAllergyDetail, draft.risk.medicationAllergyDetail, draft.risk.allergyHistoryDetail].filter(Boolean).join(', ') || 'Có'
                  : draft.risk.hasAllergyHistory === 'no'
                    ? 'Không'
                    : 'Chưa khai báo'}
              </Text>
              <Text className="text-[15px]">
                • Tiền sử phản vệ:{' '}
                {draft.risk.hasAnaphylaxisHistory === 'yes'
                  ? draft.risk.anaphylaxisHistoryDetail || 'Có'
                  : draft.risk.hasAnaphylaxisHistory === 'no'
                    ? 'Không'
                    : 'Chưa khai báo'}
              </Text>
              <Text className="text-[15px]">
                • Bệnh nền đã chọn:{' '}
                {draft.risk.comorbidities.length
                  ? `${draft.risk.comorbidities.length} mục`
                  : 'Không có'}
              </Text>
            </Card>
            <TextField
              label="Ghi chú thêm về tiền sử bản thân (không bắt buộc)"
              multiline
              placeholder="Bệnh lý khác nếu có..."
              value={draft.acute.selfHistoryNotes}
              onChange={(selfHistoryNotes) => patchAcute((p) => ({ ...p, selfHistoryNotes }))}
            />
          </View>
        )}

        {current.id === 'A.9' && (
          <View className="gap-4">
            {renderYesNoChoices(
              'Trong gia đình có ai từng mắc mày đay, dị ứng hoặc bệnh cơ địa không?',
              draft.acute.familyHistoryHas,
              (familyHistoryHas) => patchAcute((p) => ({ ...p, familyHistoryHas })),
            )}
            {draft.acute.familyHistoryHas === 'yes' && (
              <TextField
                label="Ghi rõ người thân & bệnh lý"
                multiline
                placeholder="VD: Mẹ bị viêm mũi dị ứng..."
                value={draft.acute.familyHistoryDetail}
                onChange={(familyHistoryDetail) =>
                  patchAcute((p) => ({ ...p, familyHistoryDetail }))
                }
              />
            )}
          </View>
        )}
      </View>

      <ContentModal
        visible={redAlertPopup}
        title="Cảnh báo dấu hiệu nguy hiểm"
        onClose={() => setRedAlertPopup(false)}
      >
        <View className="gap-4 pb-2">
          <View className="items-center gap-2 rounded-card bg-danger-soft p-4">
            <View className="h-11 w-11 items-center justify-center rounded-full bg-danger">
              <Icon as={AlertTriangle} size={22} color="on-primary" />
            </View>
            <Text variant="h3" tone="danger" align="center">
              Triệu chứng bạn vừa chọn thuộc nhóm Báo động đỏ
            </Text>
            <Text align="center" className="text-[15px] leading-[22px]">
              Khuyến cáo dừng khai báo và mở màn hướng dẫn sơ cứu / gọi cấp cứu 115 ngay nếu đang khó thở, sưng họng hoặc chóng mặt.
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
            title="Tôi đã an toàn, tiếp tục khai báo"
            variant="outline"
            fullWidth
            onPress={() => setRedAlertPopup(false)}
          />
        </View>
      </ContentModal>
    </Screen>
  );
}
