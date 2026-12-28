import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import {
  useExamsList,
  usePreVisitReport,
  useUpsertPreVisitReport,
  type MedicationAdherence,
  type NonAdherenceReason,
  type TreatmentResponse,
} from '@/features/exams';
import { mediaApi, useMedia } from '@/features/media';
import { RecordSelector } from '@/features/medical-records';
import { ImagePickerField, TextField, type PickedImage } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Badge, Button, Card, Icon, Screen, Text, toast } from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { PreVisitFollowUpWebView } from '../components/web/PreVisitFollowUpWebView';

export type PreVisitOption<T extends string> = { value: T; label: string };

const ADHERENCE_OPTIONS: readonly PreVisitOption<MedicationAdherence>[] = [
  { value: 'dung_deu', label: 'Dùng đều đặn đúng như đơn' },
  { value: 'dung_khong_deu', label: 'Có dùng nhưng không đều đặn' },
  { value: 'tu_dung_thuoc', label: 'Đã tự dừng thuốc giữa chừng' },
  { value: 'khong_duoc_ke_don', label: 'Lần trước không được kê thuốc' },
];

const IRREGULAR_REASONS: readonly PreVisitOption<NonAdherenceReason>[] = [
  { value: 'quen_uong', label: 'Quên uống' },
  { value: 'tu_dung_giam_lieu', label: 'Thấy đỡ nên tự giảm' },
  { value: 'tac_dung_phu', label: 'Tác dụng phụ' },
  { value: 'dung_khong_do', label: 'Dùng mà không đỡ' },
  { value: 'khong_mua_duoc', label: 'Không mua được' },
  { value: 'khac', label: 'Khác' },
];

const SIDE_EFFECT_CHIPS = ['Buồn ngủ', 'Khô miệng', 'Đau đầu', 'Tăng cân', 'Khác (ghi rõ)'] as const;

const RESPONSE_LEVELS: readonly PreVisitOption<TreatmentResponse>[] = [
  { value: 'het_trieu_chung', label: 'Hết hẳn triệu chứng' },
  { value: 'do_nhieu', label: 'Đỡ nhiều' },
  { value: 'do_mot_phan', label: 'Đỡ một phần' },
  { value: 'khong_do', label: 'Không đỡ' },
  { value: 'nang_hon', label: 'Nặng hơn trước' },
];

type PreVisitFormState = {
  adherence: MedicationAdherence | null;
  irregularReasons: NonAdherenceReason[];
  irregularOther: string;
  hasSideEffect: 'yes' | 'no' | null;
  sideEffects: string[];
  sideEffectOther: string;
  responseLevel: TreatmentResponse | null;
  doctorQuestion: string;
};

const EMPTY_PREVISIT_FORM: PreVisitFormState = {
  adherence: null,
  irregularReasons: [],
  irregularOther: '',
  hasSideEffect: null,
  sideEffects: [],
  sideEffectOther: '',
  responseLevel: null,
  doctorQuestion: '',
};

/** Màn B.9 – B.10 (Slide 15): Khai báo trước mỗi lần tái khám & thư viện ảnh tiến triển. */
export function PreVisitFollowUpScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { recordId: rawRecordId, examId: rawExamId } = useLocalSearchParams<{
    recordId?: string;
    examId?: string;
  }>();
  const auth = useSession();
  const userId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : undefined;

  const [recordId, setRecordId] = useState<number | null>(
    rawRecordId && /^[1-9]\d*$/.test(rawRecordId) ? Number(rawRecordId) : null,
  );
  const explicitExamId = rawExamId && /^[1-9]\d*$/.test(rawExamId) ? Number(rawExamId) : null;
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [formOverrides, setFormOverrides] = useState<Record<string, PreVisitFormState>>({});

  // B.10
  const [visitLesionType, setVisitLesionType] = useState<'Sẩn phù' | 'Phù mạch' | 'Khác'>('Sẩn phù');
  const [todayPhotos, setTodayPhotos] = useState<PickedImage[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const examsQuery = useExamsList(recordId);
  const targetExam = useMemo(() => {
    const exams = examsQuery.data ?? [];
    if (explicitExamId) {
      const found = exams.find((e) => e.exam_id === explicitExamId);
      if (found) return found;
    }
    const eligible = exams
      .filter((e) => e.record_type === 'MAN' && e.status === 'completed' && Boolean(e.follow_up_date))
      .sort((a, b) => Number(b.visit_number ?? 0) - Number(a.visit_number ?? 0));
    return eligible[0] ?? null;
  }, [examsQuery.data, explicitExamId]);

  const reportQuery = usePreVisitReport(targetExam?.exam_id ?? null);
  const upsertReport = useUpsertPreVisitReport(targetExam?.exam_id ?? null);

  const serverForm = useMemo<PreVisitFormState>(() => {
    const report = reportQuery.data;
    if (!report) return EMPTY_PREVISIT_FORM;
    let sideEffects: string[] = [];
    let sideEffectOther = '';
    if (report.has_side_effects && report.side_effects_description) {
      const parts = report.side_effects_description
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const known = parts.filter(
        (p) => (SIDE_EFFECT_CHIPS as readonly string[]).includes(p) && p !== 'Khác (ghi rõ)',
      );
      const extras = parts.filter(
        (p) => !((SIDE_EFFECT_CHIPS as readonly string[]).includes(p) && p !== 'Khác (ghi rõ)'),
      );
      sideEffects = extras.length ? [...known, 'Khác (ghi rõ)'] : known;
      sideEffectOther = extras.join(', ');
    }
    return {
      adherence: report.medication_adherence,
      irregularReasons: report.non_adherence_reasons ?? [],
      irregularOther: report.non_adherence_other_reason ?? '',
      hasSideEffect: report.has_side_effects ? 'yes' : 'no',
      sideEffects,
      sideEffectOther,
      responseLevel: report.treatment_response,
      doctorQuestion: report.question_for_doctor ?? '',
    };
  }, [reportQuery.data]);

  const formKey = String(targetExam?.exam_id ?? recordId ?? 0);
  const currentForm = formOverrides[formKey] ?? serverForm;
  const patchForm = (updater: (prev: PreVisitFormState) => PreVisitFormState) => {
    setFormOverrides((prev) => ({
      ...prev,
      [formKey]: updater(prev[formKey] ?? serverForm),
    }));
  };

  const {
    adherence,
    irregularReasons,
    irregularOther,
    hasSideEffect,
    sideEffects,
    sideEffectOther,
    responseLevel,
    doctorQuestion,
  } = currentForm;
  const setAdherence = (val: MedicationAdherence) => patchForm((p) => ({ ...p, adherence: val }));
  const setIrregularReasons = (updater: (prev: NonAdherenceReason[]) => NonAdherenceReason[]) =>
    patchForm((p) => ({ ...p, irregularReasons: updater(p.irregularReasons) }));
  const setIrregularOther = (val: string) => patchForm((p) => ({ ...p, irregularOther: val }));
  const setHasSideEffect = (val: 'yes' | 'no') => patchForm((p) => ({ ...p, hasSideEffect: val }));
  const setSideEffects = (updater: (prev: string[]) => string[]) =>
    patchForm((p) => ({ ...p, sideEffects: updater(p.sideEffects) }));
  const setSideEffectOther = (val: string) => patchForm((p) => ({ ...p, sideEffectOther: val }));
  const setResponseLevel = (val: TreatmentResponse) => patchForm((p) => ({ ...p, responseLevel: val }));
  const setDoctorQuestion = (val: string) => patchForm((p) => ({ ...p, doctorQuestion: val }));

  const isLocked = Boolean(reportQuery.data?.locked);
  const needsReasons = adherence === 'dung_khong_deu' || adherence === 'tu_dung_thuoc';
  const eligibleInfo = targetExam
    ? {
        examId: targetExam.exam_id,
        visitNumber: targetExam.visit_number ?? targetExam.exam_id,
        followUpDate: targetExam.follow_up_date ?? null,
      }
    : null;

  const mediaQuery = useMedia(userId, recordId ?? undefined);
  const previousPhotos = mediaQuery.data ?? [];

  const handleBack = () => {
    if (step > 1) {
      setStep((s) => (s - 1) as 1 | 2 | 3);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/patient');
  };

  const handleFinish = async () => {
    if (submitting) return;
    if (!recordId) {
      toast.info('Vui lòng chọn hồ sơ bệnh án.');
      return;
    }

    if (targetExam && !isLocked) {
      if (!adherence) {
        setStep(1);
        toast.info('Vui lòng chọn mức độ tuân thủ thuốc.');
        return;
      }
      if (needsReasons && irregularReasons.length === 0) {
        setStep(1);
        toast.info('Vui lòng chọn ít nhất một lý do dùng thuốc không đều.');
        return;
      }
      if (needsReasons && irregularReasons.includes('khac') && !irregularOther.trim()) {
        setStep(1);
        toast.info('Vui lòng ghi rõ lý do khác.');
        return;
      }
      if (!hasSideEffect) {
        setStep(2);
        toast.info('Vui lòng chọn Có hoặc Không cho câu tác dụng phụ.');
        return;
      }
      const sideDesc = hasSideEffect === 'yes'
        ? [
            ...sideEffects.filter((c) => c !== 'Khác (ghi rõ)'),
            ...(sideEffects.includes('Khác (ghi rõ)') && sideEffectOther.trim()
              ? [sideEffectOther.trim()]
              : []),
          ].join(', ')
        : '';
      if (hasSideEffect === 'yes' && !sideDesc) {
        setStep(2);
        toast.info('Vui lòng chọn hoặc ghi rõ tác dụng phụ gặp phải.');
        return;
      }
      if (sideDesc.length > 1000) {
        setStep(2);
        toast.info('Mô tả tác dụng phụ tối đa 1000 ký tự.');
        return;
      }
      if (!responseLevel) {
        setStep(2);
        toast.info('Vui lòng chọn mức độ đáp ứng với phác đồ hiện tại.');
        return;
      }
      if (doctorQuestion.trim().length > 2000) {
        setStep(2);
        toast.info('Câu hỏi cho bác sĩ tối đa 2000 ký tự.');
        return;
      }

      setSubmitting(true);
      try {
        await upsertReport.mutateAsync({
          medication_adherence: adherence,
          ...(needsReasons
            ? {
                non_adherence_reasons: irregularReasons,
                ...(irregularReasons.includes('khac')
                  ? { non_adherence_other_reason: irregularOther.trim() }
                  : {}),
              }
            : {}),
          has_side_effects: hasSideEffect === 'yes',
          ...(hasSideEffect === 'yes' ? { side_effects_description: sideDesc } : {}),
          treatment_response: responseLevel,
          question_for_doctor: doctorQuestion.trim() || undefined,
        });

        let photoFailed = false;
        if (todayPhotos.length > 0) {
          for (const p of todayPhotos) {
            try {
              await mediaApi.upload(
                { uri: p.uri, name: p.name, mimeType: p.mimeType, size: p.size },
                {
                  medical_record_id: recordId,
                  category: 'follow_up_progress',
                  description: `${visitLesionType}${doctorQuestion.trim() ? ` · Câu hỏi BN: ${doctorQuestion.trim()}` : ''}`,
                },
              );
            } catch {
              photoFailed = true;
            }
          }
        }
        if (photoFailed) {
          toast.error('Đã gửi báo cáo trước tái khám, nhưng có ảnh chưa tải lên được.');
        } else {
          toast.success('Đã gửi báo cáo chuẩn bị tái khám cho bác sĩ.');
        }
        router.replace('/patient/follow-up');
      } catch (error) {
        toast.error(getErrorMessage(error));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Chưa có phiên khám đủ điều kiện hoặc báo cáo đã khoá → chỉ tải ảnh theo dõi (B.10) nếu có.
    if (todayPhotos.length === 0) {
      toast.info(
        isLocked
          ? 'Báo cáo đã khoá do bác sĩ đã mở phiên tái khám tiếp theo.'
          : 'Báo cáo B.9 mở sau khi bác sĩ hoàn tất phiên khám mạn tính và đặt ngày hẹn tái khám.',
      );
      return;
    }

    setSubmitting(true);
    try {
      for (const p of todayPhotos) {
        await mediaApi.upload(
          { uri: p.uri, name: p.name, mimeType: p.mimeType, size: p.size },
          {
            medical_record_id: recordId,
            category: 'follow_up_progress',
            description: visitLesionType,
          },
        );
      }
      toast.success('Đã tải ảnh theo dõi lên hồ sơ.');
      router.replace('/patient/follow-up');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const stepMeta =
    step === 1
      ? { label: 'B.9 · TUÂN THỦ ĐIỀU TRỊ', progress: 0.33 }
      : step === 2
        ? { label: 'B.9 · TÁC DỤNG PHỤ & ĐÁP ỨNG', progress: 0.66 }
        : { label: 'B.10 · THƯ VIỆN ẢNH THEO DÕI', progress: 1 };

  if (isDesktopWeb) {
    return (
      <PreVisitFollowUpWebView
        recordId={recordId}
        onChangeRecordId={(id) => {
          setRecordId(id);
        }}
        eligibleExam={eligibleInfo}
        examsLoading={examsQuery.isLoading || reportQuery.isLoading}
        reportLocked={isLocked}
        step={step}
        onSelectStep={setStep}
        adherenceOptions={ADHERENCE_OPTIONS}
        irregularReasonsOptions={IRREGULAR_REASONS}
        sideEffectChips={SIDE_EFFECT_CHIPS}
        responseLevels={RESPONSE_LEVELS}
        adherence={adherence}
        onSelectAdherence={setAdherence}
        irregularReasons={irregularReasons}
        onToggleIrregularReason={(reason) =>
          setIrregularReasons((prev) =>
            prev.includes(reason) ? prev.filter((x) => x !== reason) : [...prev, reason],
          )
        }
        irregularOther={irregularOther}
        onChangeIrregularOther={setIrregularOther}
        hasSideEffect={hasSideEffect}
        onSelectHasSideEffect={setHasSideEffect}
        sideEffects={sideEffects}
        onToggleSideEffect={(chip) =>
          setSideEffects((prev) =>
            prev.includes(chip) ? prev.filter((x) => x !== chip) : [...prev, chip],
          )
        }
        sideEffectOther={sideEffectOther}
        onChangeSideEffectOther={setSideEffectOther}
        responseLevel={responseLevel}
        onSelectResponseLevel={setResponseLevel}
        doctorQuestion={doctorQuestion}
        onChangeDoctorQuestion={setDoctorQuestion}
        previousPhotos={previousPhotos}
        visitLesionType={visitLesionType}
        onSelectVisitLesionType={setVisitLesionType}
        todayPhotos={todayPhotos}
        onChangeTodayPhotos={setTodayPhotos}
        submitting={submitting}
        onBack={handleBack}
        onNextOrFinish={() => {
          if (step < 3) {
            setStep((s) => (s + 1) as 1 | 2 | 3);
            return;
          }
          void handleFinish();
        }}
        onNavigateHome={() => router.replace('/patient')}
        onNavigateFollowUp={() => router.replace('/patient/follow-up')}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel={stepMeta.label}
          progress={stepMeta.progress}
          refTag="Trước tái khám"
          onBack={handleBack}
        />
      }
      footer={
        <Button
          title={
            step === 3
              ? targetExam && !isLocked
                ? 'Gửi cho bác sĩ'
                : 'Tải ảnh theo dõi'
              : 'Tiếp tục'
          }
          fullWidth
          loading={submitting}
          disabled={step === 3 && (!targetExam || isLocked) && todayPhotos.length === 0}
          onPress={() => {
            if (step < 3) {
              setStep((s) => (s + 1) as 1 | 2 | 3);
              return;
            }
            void handleFinish();
          }}
        />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <RecordSelector
          value={recordId}
          onChange={(id) => {
            setRecordId(id);
          }}
          preferActive
        />

        {recordId && !examsQuery.isLoading && !targetExam ? (
          <Card padding="md" className="gap-1 border-warning bg-warning-soft">
            <Text weight="bold" tone="warning">
              Chưa mở báo cáo B.9
            </Text>
            <Text variant="caption" tone="muted" className="text-[13.5px] leading-[19px]">
              Báo cáo trước tái khám chỉ mở sau khi bác sĩ hoàn tất phiên khám mạn tính và đặt ngày hẹn tái khám. Bạn vẫn có thể xem hoặc tải ảnh theo dõi ở bước B.10.
            </Text>
          </Card>
        ) : null}

        {isLocked ? (
          <Card padding="md" className="gap-1 border-border bg-surface-2">
            <Text weight="bold">Báo cáo đã khoá</Text>
            <Text variant="caption" tone="muted">
              Bác sĩ đã mở phiên tái khám tiếp theo nên bạn không thể chỉnh sửa báo cáo B.9 này nữa.
            </Text>
          </Card>
        ) : eligibleInfo ? (
          <Card padding="md" className="gap-1 border-primary/35 bg-primary-soft/45">
            <Text variant="caption" weight="semibold" tone="primary">
              Áp dụng cho Lần khám #{eligibleInfo.visitNumber}
              {eligibleInfo.followUpDate ? ` · Hẹn tái khám ${formatDate(eligibleInfo.followUpDate)}` : ''}
            </Text>
          </Card>
        ) : null}

        {step === 1 && (
          <View className="gap-3">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Từ lần khám trước, bạn dùng thuốc thế nào?
            </Text>
            {ADHERENCE_OPTIONS.map((opt) => (
              <SelectableOptionCard
                key={opt.value}
                mode="single"
                title={opt.label}
                selected={adherence === opt.value}
                onPress={() => !isLocked && setAdherence(opt.value)}
              />
            ))}

            {needsReasons && (
              <View className="mt-1 gap-2">
                <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.5px]">
                  Vì sao không đều? (Chọn nhiều)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {IRREGULAR_REASONS.map((reason) => {
                    const active = irregularReasons.includes(reason.value);
                    return (
                      <Pressable
                        key={reason.value}
                        disabled={isLocked}
                        onPress={() =>
                          setIrregularReasons((prev) =>
                            active ? prev.filter((x) => x !== reason.value) : [...prev, reason.value],
                          )
                        }
                        className={cn(
                          'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3 py-2',
                          active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                        )}
                      >
                        <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                          {reason.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {irregularReasons.includes('khac') && (
                  <TextField
                    label="Lý do khác"
                    required
                    disabled={isLocked}
                    placeholder="Ghi rõ lý do..."
                    value={irregularOther}
                    onChange={setIrregularOther}
                  />
                )}
              </View>
            )}

            <Card padding="md" className="bg-surface-2">
              <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                Trả lời thật giúp bác sĩ điều chỉnh phác đồ đúng — không ai đánh giá bạn.
              </Text>
            </Card>
          </View>
        )}

        {step === 2 && (
          <View className="gap-4">
            <View className="gap-2.5">
              <Text variant="h1" className="text-[22px] leading-[30px]">
                Bạn có gặp tác dụng phụ nào không?
              </Text>
              <View className="flex-row gap-2">
                {(
                  [
                    { v: 'yes', l: 'Có' },
                    { v: 'no', l: 'Không' },
                  ] as const
                ).map((item) => {
                  const active = hasSideEffect === item.v;
                  return (
                    <Pressable
                      key={item.v}
                      disabled={isLocked}
                      onPress={() => setHasSideEffect(item.v)}
                      className={cn(
                        'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px]',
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

              {hasSideEffect === 'yes' && (
                <View className="gap-2">
                  <View className="flex-row flex-wrap gap-2">
                    {SIDE_EFFECT_CHIPS.map((chip) => {
                      const active = sideEffects.includes(chip);
                      return (
                        <Pressable
                          key={chip}
                          disabled={isLocked}
                          onPress={() =>
                            setSideEffects((prev) =>
                              active ? prev.filter((x) => x !== chip) : [...prev, chip],
                            )
                          }
                          className={cn(
                            'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3',
                            active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                          )}
                        >
                          <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                            {chip}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  {sideEffects.includes('Khác (ghi rõ)') && (
                    <TextField
                      label="Tác dụng phụ khác"
                      required
                      disabled={isLocked}
                      value={sideEffectOther}
                      onChange={setSideEffectOther}
                    />
                  )}
                </View>
              )}
            </View>

            <View className="gap-2.5">
              <Text variant="h2" className="text-[20px] leading-[28px]">
                Bạn tự đánh giá mức đáp ứng với phác đồ hiện tại?
              </Text>
              {RESPONSE_LEVELS.map((lvl) => (
                <SelectableOptionCard
                  key={lvl.value}
                  mode="single"
                  title={lvl.label}
                  selected={responseLevel === lvl.value}
                  onPress={() => !isLocked && setResponseLevel(lvl.value)}
                />
              ))}
            </View>

            <TextField
              label="Bạn muốn hỏi bác sĩ điều gì trước buổi khám này? (không bắt buộc)"
              disabled={isLocked}
              placeholder="Ghi câu hỏi để bác sĩ trả lời trực tiếp khi khám..."
              multiline
              value={doctorQuestion}
              onChange={setDoctorQuestion}
            />
          </View>
        )}

        {step === 3 && (
          <View className="gap-4">
            <View className="gap-1">
              <Text variant="h1" className="text-[22px] leading-[30px]">
                Ảnh tổn thương qua từng lần khám
              </Text>
              <Text tone="muted" className="text-[15px]">
                Xếp ảnh theo mốc khám giúp bác sĩ thấy rõ tiến triển điều trị.
              </Text>
            </View>

            {previousPhotos.length > 0 ? (
              <Card padding="md" className="gap-2">
                <Text variant="label" tone="muted">
                  Ảnh các lần khám trước ({previousPhotos.length})
                </Text>
                {previousPhotos.slice(0, 4).map((att, idx) => (
                  <View
                    key={att.id}
                    className="flex-row items-center justify-between rounded-input bg-surface-2 px-3 py-2"
                  >
                    <View className="flex-row items-center gap-2">
                      <Icon as={Camera} size={16} color="primary" />
                      <Text variant="caption" weight="semibold">
                        Mốc {idx + 1} · {att.created_at ? formatDate(att.created_at) : 'Đã lưu'}
                      </Text>
                    </View>
                    <Badge label={att.category || 'Tổn thương'} tone="neutral" dot={false} />
                  </View>
                ))}
              </Card>
            ) : null}

            <Card padding="md" className="gap-3 border-primary/50">
              <Text variant="label" tone="primary">
                Lần tái khám sắp tới · Hôm nay
              </Text>
              <View className="flex-row gap-2">
                {(['Sẩn phù', 'Phù mạch', 'Khác'] as const).map((t) => {
                  const active = visitLesionType === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => setVisitLesionType(t)}
                      className={cn(
                        'min-h-[40px] flex-1 items-center justify-center rounded-input border-[1.5px]',
                        active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                      )}
                    >
                      <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                        {t}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <ImagePickerField
                label="+ Thêm ảnh cho lần khám này"
                value={todayPhotos}
                max={5}
                onChange={setTodayPhotos}
              />
            </Card>
          </View>
        )}
      </View>
    </Screen>
  );
}
