import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { AlertTriangle, PhoneCall } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { DateField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  BottomSheet,
  Button,
  Card,
  ErrorState,
  Icon,
  Screen,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { cn } from '@/shared/utils';

import { IntakeRecordConflictError, submitAcuteIntake } from '../api/submitIntake';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { ThreeLevelComparePicker } from '../components/ThreeLevelComparePicker';
import { TimingMatrixRow } from '../components/TimingMatrixRow';
import { AcuteStepWebView } from '../components/web/AcuteStepWebView';
import {
  CAP_TEMPLATE_CODE,
  findTemplateSectionByOrder,
  getQuestionOptions,
  getQuestionText,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { OrganThreeTier, YesNoUnknown } from '../types';
import { ACUTE_SECTIONS } from './AcuteMapScreen';

const ONSET_CHIPS = ['Hôm nay', '2 ngày trước', '1 tuần', '2–3 tuần', '4–6 tuần'] as const;

const COMORBIDITY_LABELS: Record<string, string> = {
  asthma: 'Hen phế quản',
  copd: 'COPD',
  allergic_rhinitis: 'Viêm mũi dị ứng',
  cardiovascular: 'Bệnh tim mạch',
  recurrent_syncope: 'Ngất tái diễn',
  mastocytosis: 'Rối loạn tế bào mast',
  atopic_dermatitis: 'Viêm da cơ địa',
};

function isNoneOption(label: string): boolean {
  return label.trim().toLowerCase() === 'không có';
}

function toggleMultiWithNone(list: string[], item: string): string[] {
  if (isNoneOption(item)) return [item];
  const withoutNone = list.filter((x) => !isNoneOption(x));
  return withoutNone.includes(item)
    ? withoutNone.filter((x) => x !== item)
    : [...withoutNone, item];
}

function OrganThreeTierSection({
  question,
  symptoms,
  historyTitle,
  histories,
  historyFreeTextLabel,
  value,
  onChange,
  onDangerSelected,
  dangerBannerText,
}: {
  question: string;
  symptoms: { label: string; danger?: boolean; hasTextInput?: boolean }[];
  historyTitle: string;
  histories: { label: string; hasTextInput?: boolean }[];
  historyFreeTextLabel?: string;
  value: OrganThreeTier;
  onChange: (next: OrganThreeTier) => void;
  onDangerSelected?: () => void;
  dangerBannerText?: string;
}) {
  const hasDanger = symptoms.some((s) => s.danger && value.symptoms.includes(s.label));
  const showSymptomExtra = symptoms.some(
    (s) => s.hasTextInput && value.symptoms.includes(s.label),
  );
  const showHistoryOther = histories.some(
    (h) => h.hasTextInput && value.history.includes(h.label),
  );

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
        {showSymptomExtra && (
          <TextField
            label="Ghi rõ thêm (số lần / mô tả)"
            placeholder="Nhập chi tiết..."
            value={value.historyOther ?? ''}
            onChange={(historyOther) => onChange({ ...value, historyOther })}
          />
        )}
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
        {histories.length > 0 ? (
          <>
            <View className="flex-row flex-wrap gap-2">
              {histories.map((h) => {
                const active = value.history.includes(h.label);
                return (
                  <Pressable
                    key={h.label}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: active }}
                    onPress={() =>
                      onChange({ ...value, history: toggleMultiWithNone(value.history, h.label) })
                    }
                    className={cn(
                      'min-h-[42px] items-center justify-center rounded-full border-[1.5px] px-3.5 py-2 active:opacity-80',
                      active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                    )}
                  >
                    <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                      {h.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {showHistoryOther && (
              <TextField
                label="Ghi rõ bệnh nền khác"
                placeholder="Nhập tên bệnh..."
                value={value.historyOther ?? ''}
                onChange={(historyOther) => onChange({ ...value, historyOther })}
              />
            )}
          </>
        ) : (
          <TextField
            label={historyFreeTextLabel ?? 'Ghi rõ nếu có (bỏ trống nếu không)'}
            placeholder="Nhập tiền sử bệnh lý liên quan..."
            multiline
            value={value.history.join(', ')}
            onChange={(text) =>
              onChange({
                ...value,
                history: text.trim() ? [text] : [],
              })
            }
          />
        )}
      </View>

      <ThreeLevelComparePicker
        value={value.vsUsual}
        onChange={(vsUsual) => onChange({ ...value, vsUsual })}
      />
    </View>
  );
}

/** Màn khai báo chi tiết từng phần A.1 – A.9 (Nhánh A) — tải động 100% câu hỏi & lựa chọn từ `CAP_TU_KHAI`. */
export function AcuteStepScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDesktopWeb } = useLayoutMode();
  const { step } = useLocalSearchParams<{ step: string }>();
  const auth = useSession();
  const patientId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : 0;
  const { draft, lastSavedAt, patchAcute, setLastRoute, setCreatedRecordId, resetDraft } =
    usePatientIntake();
  const [submitting, setSubmitting] = useState(false);
  const [redAlertPopup, setRedAlertPopup] = useState(false);

  const templateQuery = useIntakeTemplate(CAP_TEMPLATE_CODE);
  const tpl = templateQuery.data;

  const sections = useMemo(
    () =>
      ACUTE_SECTIONS.map((sec) => ({
        id: sec.id,
        title: findTemplateSectionByOrder(tpl, sec.order)?.title ?? sec.title,
      })),
    [tpl],
  );

  const index = Math.max(
    0,
    sections.findIndex((s) => s.id === step),
  );
  const current = sections[index] ?? sections[0];
  const isLast = index === sections.length - 1;

  const skinSymptoms = useMemo(
    () =>
      getQuestionOptions(tpl, 'CAP_A2_TRIEU_CHUNG').map((o) => ({
        label: o.option_text,
        hasTextInput: o.has_text_input === 1,
      })),
    [tpl],
  );
  const skinHistories = useMemo(
    () =>
      getQuestionOptions(tpl, 'CAP_A2_TIEN_SU').map((o) => ({
        label: o.option_text,
        hasTextInput: o.has_text_input === 1,
      })),
    [tpl],
  );
  const respiratorySymptoms = useMemo(
    () =>
      getQuestionOptions(tpl, 'CAP_A3_TRIEU_CHUNG').map((o) => ({
        label: o.option_text,
        danger: o.option_value !== 'khong_co',
        hasTextInput: o.has_text_input === 1,
      })),
    [tpl],
  );
  const respiratoryHistories = useMemo(
    () =>
      getQuestionOptions(tpl, 'CAP_A3_TIEN_SU').map((o) => ({
        label: o.option_text,
        hasTextInput: o.has_text_input === 1,
      })),
    [tpl],
  );
  const cardioSymptoms = useMemo(
    () =>
      getQuestionOptions(tpl, 'CAP_A4_TRIEU_CHUNG').map((o) => ({
        label: o.option_text,
        danger: o.option_value !== 'khong_co',
        hasTextInput: o.has_text_input === 1,
      })),
    [tpl],
  );
  const giSymptoms = useMemo(
    () =>
      getQuestionOptions(tpl, 'CAP_A5_TRIEU_CHUNG').map((o) => ({
        label: o.option_text,
        danger: o.option_value !== 'khong_co',
        hasTextInput: o.has_text_input === 1,
      })),
    [tpl],
  );
  const questionTexts = useMemo(
    () => ({
      a1Onset: getQuestionText(tpl, 'CAP_A1_THOI_GIAN', 'Đợt này xuất hiện từ khi nào?'),
      a2Symptom: getQuestionText(
        tpl,
        'CAP_A2_TRIEU_CHUNG',
        'Đợt này bạn đang có biểu hiện nào ở da?',
      ),
      a2History: getQuestionText(tpl, 'CAP_A2_TIEN_SU', 'Tiền sử bệnh da liên quan'),
      a3Symptom: getQuestionText(
        tpl,
        'CAP_A3_TRIEU_CHUNG',
        'Bạn có triệu chứng hô hấp nào không?',
      ),
      a3History: getQuestionText(tpl, 'CAP_A3_TIEN_SU', 'Tiền sử bệnh hô hấp'),
      a4Symptom: getQuestionText(
        tpl,
        'CAP_A4_TRIEU_CHUNG',
        'Bạn có biểu hiện tuần hoàn nào không?',
      ),
      a4History: getQuestionText(tpl, 'CAP_A4_TIEN_SU', 'Tiền sử tim mạch liên quan'),
      a5Symptom: getQuestionText(
        tpl,
        'CAP_A5_TRIEU_CHUNG',
        'Bạn có biểu hiện tiêu hóa nào không?',
      ),
      a5History: getQuestionText(tpl, 'CAP_A5_TIEN_SU', 'Tiền sử bệnh tiêu hóa'),
      a6Other: getQuestionText(tpl, 'CAP_A6_KHAC', 'Biểu hiện nhiễm trùng khác (nếu có)'),
      a7Treated: getQuestionText(
        tpl,
        'CAP_A7_DA_DIEU_TRI',
        'Bạn đã dùng thuốc gì cho đợt này chưa?',
      ),
      a7Detail: getQuestionText(tpl, 'CAP_A7_CHI_TIET', 'Tên thuốc / cách điều trị đã dùng'),
      a8Count: getQuestionText(
        tpl,
        'CAP_A8_SO_LAN',
        'Trước đây từng bị mày đay cấp bao nhiêu lần?',
      ),
      a8FirstAge: getQuestionText(
        tpl,
        'CAP_A8_TUOI_LAN_DAU',
        'Bị mày đay lần đầu năm bao nhiêu tuổi?',
      ),
      a8LastAgo: getQuestionText(
        tpl,
        'CAP_A8_DOT_GAN_NHAT',
        'Đợt mày đay gần nhất trước đây cách bao lâu?',
      ),
      a8AvgDuration: getQuestionText(
        tpl,
        'CAP_A8_THOI_GIAN_KEO_DAI',
        'Mỗi đợt thường kéo dài trung bình bao lâu?',
      ),
      a9Family: getQuestionText(
        tpl,
        'CAP_A9_TIEN_SU_GIA_DINH',
        'Trong gia đình có ai từng mắc mày đay hoặc bệnh dị ứng tương tự không?',
      ),
    }),
    [tpl],
  );

  const goToPatientHome = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/patient');
  };

  const markCompletedAndNext = async () => {
    const nextDone = Array.from(new Set([...draft.acute.completedSteps, current.id]));
    patchAcute((prev) => ({ ...prev, completedSteps: nextDone }));

    if (!isLast) {
      const nextStep = sections[index + 1];
      const target = `/patient/intake/acute/${nextStep.id}`;
      setLastRoute(target);
      router.push(target as Href);
      return;
    }

    if (!patientId || submitting) return;
    setSubmitting(true);
    try {
      const { recordId, updatedExisting, missing } = await submitAcuteIntake(patientId, {
        ...draft,
        acute: { ...draft.acute, completedSteps: nextDone },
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
            ? `Đã cập nhật hồ sơ mày đay cấp. Chưa lưu được ${missing.join(', ')}.`
            : `Đã lưu hồ sơ mày đay cấp. Chưa lưu được ${missing.join(', ')}.`,
        );
      } else {
        toast.success(
          updatedExisting
            ? 'Đã cập nhật hồ sơ bệnh án mày đay cấp.'
            : 'Đã hoàn tất & lưu hồ sơ bệnh án mày đay cấp.',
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

  if (templateQuery.isLoading && !tpl) {
    return (
      <Screen
        header={
          <StepProgressHeader
            stepLabel={current.title}
            progress={(index + 1) / sections.length}
            onBack={() =>
              router.canGoBack() ? router.back() : router.replace('/patient/intake/acute/map' as Href)
            }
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
            stepLabel={current.title}
            progress={(index + 1) / sections.length}
            onBack={() =>
              router.canGoBack() ? router.back() : router.replace('/patient/intake/acute/map' as Href)
            }
          />
        }
        scroll={false}
      >
        <ErrorState
          fill
          title="Chưa tải được mẫu phiếu mày đay cấp"
          description={getErrorMessage(templateQuery.error)}
          onRetry={() => void templateQuery.refetch()}
        />
      </Screen>
    );
  }

  if (isDesktopWeb) {
    return (
      <AcuteStepWebView
        sections={sections}
        current={current}
        stepIndex={index}
        isLast={isLast}
        draft={draft}
        onsetChips={ONSET_CHIPS}
        skinSymptoms={skinSymptoms}
        skinHistories={skinHistories}
        respiratorySymptoms={respiratorySymptoms}
        respiratoryHistories={respiratoryHistories}
        cardioSymptoms={cardioSymptoms}
        cardioHistories={[]}
        giSymptoms={giSymptoms}
        giHistories={[]}
        questionTexts={questionTexts}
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
          progress={(index + 1) / sections.length}
          refTag={`${index + 1}/${sections.length}`}
          onBack={() =>
            router.canGoBack() ? router.back() : router.replace('/patient/intake/acute/map' as Href)
          }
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
              {getQuestionText(tpl, 'CAP_A1_THOI_GIAN', 'Đợt này xuất hiện từ khi nào?')}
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
                </View>
              </Card>
            ) : null}
            <OrganThreeTierSection
              question={getQuestionText(tpl, 'CAP_A2_TRIEU_CHUNG', 'Đợt này bạn đang có biểu hiện nào ở da?')}
              symptoms={skinSymptoms}
              historyTitle={getQuestionText(tpl, 'CAP_A2_TIEN_SU', 'Tiền sử bệnh da liên quan')}
              histories={skinHistories}
              value={draft.acute.skin}
              onChange={(skin) => patchAcute((p) => ({ ...p, skin }))}
            />
          </View>
        )}

        {current.id === 'A.3' && (
          <OrganThreeTierSection
            question={getQuestionText(tpl, 'CAP_A3_TRIEU_CHUNG', 'Bạn có triệu chứng hô hấp nào không?')}
            symptoms={respiratorySymptoms}
            historyTitle={getQuestionText(tpl, 'CAP_A3_TIEN_SU', 'Tiền sử bệnh hô hấp')}
            histories={respiratoryHistories}
            value={draft.acute.respiratory}
            onChange={(respiratory) => patchAcute((p) => ({ ...p, respiratory }))}
            dangerBannerText="Chọn triệu chứng hô hấp sẽ kích hoạt lại cảnh báo phản vệ Bước 0."
            onDangerSelected={() => setRedAlertPopup(true)}
          />
        )}

        {current.id === 'A.4' && (
          <OrganThreeTierSection
            question={getQuestionText(tpl, 'CAP_A4_TRIEU_CHUNG', 'Bạn có biểu hiện tuần hoàn nào không?')}
            symptoms={cardioSymptoms}
            historyTitle={getQuestionText(tpl, 'CAP_A4_TIEN_SU', 'Tiền sử tim mạch liên quan')}
            histories={[]}
            value={draft.acute.cardiovascular}
            onChange={(cardiovascular) => patchAcute((p) => ({ ...p, cardiovascular }))}
            dangerBannerText="Dấu hiệu chóng mặt, tức ngực, sắp ngất có thể là cảnh báo sốc phản vệ."
            onDangerSelected={() => setRedAlertPopup(true)}
          />
        )}

        {current.id === 'A.5' && (
          <OrganThreeTierSection
            question={getQuestionText(tpl, 'CAP_A5_TRIEU_CHUNG', 'Bạn có biểu hiện tiêu hóa nào không?')}
            symptoms={giSymptoms}
            historyTitle={getQuestionText(tpl, 'CAP_A5_TIEN_SU', 'Tiền sử bệnh tiêu hóa')}
            histories={[]}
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
              label={getQuestionText(tpl, 'CAP_A6_KHAC', 'Biểu hiện nhiễm trùng khác (nếu có)')}
              placeholder="Sốt, tiêu chảy nhiễm trùng, sâu răng..."
              multiline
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
              getQuestionText(tpl, 'CAP_A7_DA_DIEU_TRI', 'Bạn đã dùng thuốc gì cho đợt này chưa?'),
              draft.acute.treatmentBeforeVisit,
              (treatmentBeforeVisit) => patchAcute((p) => ({ ...p, treatmentBeforeVisit })),
            )}
            {draft.acute.treatmentBeforeVisit === 'yes' && (
              <TextField
                label={getQuestionText(tpl, 'CAP_A7_CHI_TIET', 'Tên thuốc / cách điều trị đã dùng')}
                placeholder="VD: Loratadine 10mg, 1 viên/ngày, đỡ một phần..."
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
              Tiền sử bản thân
            </Text>
            <Card padding="md" className="gap-2 border-primary/40 bg-primary-soft/55">
              <Text variant="caption" weight="bold" tone="primary">
                Đã lấy từ Bước 3 — không cần nhập lại
              </Text>
              <Text className="text-[15px]">
                • Dị ứng thuốc/thức ăn:{' '}
                {draft.risk.hasAllergyHistory === 'yes'
                  ? [
                      draft.risk.foodAllergyDetail,
                      draft.risk.medicationAllergyDetail,
                      draft.risk.allergyHistoryDetail,
                    ]
                      .filter(Boolean)
                      .join(', ') || 'Có'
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

            <Card padding="lg" className="gap-3.5">
              <TextField
                label={getQuestionText(tpl, 'CAP_A8_SO_LAN', 'Trước đây từng bị mày đay cấp bao nhiêu lần?')}
                placeholder="VD: 2 lần / Chưa từng"
                value={draft.acute.a8PreviousCount ?? ''}
                onChange={(a8PreviousCount) => patchAcute((p) => ({ ...p, a8PreviousCount }))}
              />
              <TextField
                label={getQuestionText(tpl, 'CAP_A8_TUOI_LAN_DAU', 'Bị mày đay lần đầu năm bao nhiêu tuổi?')}
                placeholder="VD: 24 tuổi"
                value={draft.acute.a8FirstAge ?? ''}
                onChange={(a8FirstAge) => patchAcute((p) => ({ ...p, a8FirstAge }))}
              />
              <TextField
                label={getQuestionText(tpl, 'CAP_A8_DOT_GAN_NHAT', 'Đợt mày đay gần nhất trước đây cách bao lâu?')}
                placeholder="VD: 6 tháng trước"
                value={draft.acute.a8LastEpisodeAgo ?? ''}
                onChange={(a8LastEpisodeAgo) => patchAcute((p) => ({ ...p, a8LastEpisodeAgo }))}
              />
              <TextField
                label={getQuestionText(tpl, 'CAP_A8_THOI_GIAN_KEO_DAI', 'Mỗi đợt thường kéo dài trung bình bao lâu?')}
                placeholder="VD: 3–5 ngày"
                value={draft.acute.a8AvgDuration ?? ''}
                onChange={(a8AvgDuration) => patchAcute((p) => ({ ...p, a8AvgDuration }))}
              />
              <TextField
                label="Ghi chú thêm (không bắt buộc)"
                multiline
                placeholder="Bệnh lý khác nếu có..."
                value={draft.acute.selfHistoryNotes}
                onChange={(selfHistoryNotes) => patchAcute((p) => ({ ...p, selfHistoryNotes }))}
              />
            </Card>
          </View>
        )}

        {current.id === 'A.9' && (
          <View className="gap-4">
            {renderYesNoChoices(
              getQuestionText(
                tpl,
                'CAP_A9_TIEN_SU_GIA_DINH',
                'Trong gia đình có ai từng mắc mày đay hoặc bệnh dị ứng tương tự không?',
              ),
              draft.acute.familyHistoryHas,
              (familyHistoryHas) => patchAcute((p) => ({ ...p, familyHistoryHas })),
            )}
            {draft.acute.familyHistoryHas === 'yes' && (
              <TextField
                label="Ghi rõ thành viên — bệnh lý — diễn biến"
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

      <BottomSheet
        visible={redAlertPopup}
        title="Cảnh báo dấu hiệu nguy hiểm"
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
              title="Tôi đã an toàn, tiếp tục khai báo"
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
            Triệu chứng bạn vừa chọn thuộc nhóm Báo động đỏ
          </Text>
          <Text align="center" className="text-[15px] leading-[22px]">
            Khuyến cáo dừng khai báo và mở màn hướng dẫn sơ cứu / gọi cấp cứu 115 ngay nếu đang khó thở, sưng họng hoặc chóng mặt.
          </Text>
        </View>
      </BottomSheet>
    </Screen>
  );
}
