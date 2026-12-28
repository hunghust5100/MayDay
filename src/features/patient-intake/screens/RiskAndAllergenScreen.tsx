import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useSession } from '@/core/auth';
import { lesionsApi } from '@/features/lesions/api/lesions-api';
import { mediaApi, type MediaAttachment } from '@/features/media';
import { useRecords } from '@/features/medical-records';
import { ImagePickerField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Screen, Text, toast } from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import { AllergyDetails } from '../components/IntakeHistoryFields';
import { LesionPhotoCompareCard } from '../components/LesionPhotoCompareCard';
import { NearestClinicsSheet } from '../components/NearestClinicsSheet';
import { RiskSummary } from '../components/RiskSummary';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { RiskAndAllergenWebView } from '../components/web/RiskAndAllergenWebView';
import {
  getOptionText,
  MAN_TEMPLATE_CODE,
  useIntakeTemplate,
} from '../hooks/useIntakeTemplate';
import { latestLesionPhoto } from '../rules/lesionPhotos';
import { changeSuspect, chronicHistory, evaluateRiskScreen, historyIssue, reactionFor, suspects } from '../rules/riskRules';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { AllergenSuspect, SuspectKey, YesNoUnknown } from '../types';
import { riskSteps } from '../utils/intakeSteps';

const YES_NO_UNKNOWN: { value: YesNoUnknown; label: string }[] = [
  { value: 'yes', label: 'Có' },
  { value: 'no', label: 'Không' },
  { value: 'unknown', label: 'Không rõ' },
];

const COMORBIDITY_TEMPLATE_MAP: { code: string; templateValue: string; fallbackLabel: string }[] = [
  { code: 'asthma', templateValue: 'hen', fallbackLabel: 'Hen phế quản' },
  { code: 'copd', templateValue: 'copd', fallbackLabel: 'COPD' },
  { code: 'allergic_rhinitis', templateValue: 'viemmui', fallbackLabel: 'Viêm mũi dị ứng' },
  { code: 'cardiovascular', templateValue: 'timmach', fallbackLabel: 'Bệnh tim mạch' },
  { code: 'recurrent_syncope', templateValue: 'ngat', fallbackLabel: 'Ngất tái diễn' },
  { code: 'mastocytosis', templateValue: 'mast', fallbackLabel: 'Rối loạn tế bào mast' },
  { code: 'atopic_dermatitis', templateValue: 'ad', fallbackLabel: 'Viêm da cơ địa' },
];

export const COMORBIDITIES: { code: string; label: string }[] = COMORBIDITY_TEMPLATE_MAP.map(
  ({ code, fallbackLabel }) => ({ code, label: fallbackLabel }),
);

function YesNoSegmented({
  label,
  value,
  onChange,
}: {
  label: string;
  value: YesNoUnknown | null;
  onChange: (next: YesNoUnknown) => void;
}) {
  return (
    <View className="gap-2">
      <Text weight="semibold" className="text-[15px] leading-[22px]">
        {label}
      </Text>
      <View className="flex-row gap-2">
        {YES_NO_UNKNOWN.map((opt) => {
          const active = value === opt.value;
          return (
            <Pressable
              key={opt.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onChange(opt.value)}
              className={cn(
                'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px] px-2 py-2 active:opacity-80',
                active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
              )}
            >
              <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Bước 3/4 (Slide 6): Đối chiếu ảnh, 4 nhóm dị nguyên, bệnh nền & Auto cảnh báo (dùng chung 2 nhánh). */
export function RiskAndAllergenScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const auth = useSession();
  const userId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : undefined;
  const { draft, lastSavedAt, patchRisk, patchClassify, patchChronic, setLastRoute } = usePatientIntake();
  const [subStep, setSubStep] = useState<1 | 2 | 3>(1);
  const [clinicsOpen, setClinicsOpen] = useState(false);
  const templateQuery = useIntakeTemplate(MAN_TEMPLATE_CODE);
  const manTemplate = templateQuery.data;

  const comorbidities = useMemo(
    () =>
      COMORBIDITY_TEMPLATE_MAP.map((item) => ({
        code: item.code,
        label: getOptionText(manTemplate, 'MAN_S3_BENH_NEN', item.templateValue, item.fallbackLabel),
      })),
    [manTemplate],
  );

  const records = useRecords({}, userId, Boolean(userId));
  const recordIds = records.items.map((record) => record.medical_record_id);
  const history = useQuery({
    queryKey: ['patient-intake', 'lesion-history', userId, recordIds],
    enabled: Boolean(userId && subStep === 1),
    queryFn: async ({ signal }) => {
      const photos: MediaAttachment[] = [];
      let partial = false;
      // Ảnh lần tái khám có thể nằm trong bệnh án cũ hơn hoặc trong kho ảnh tổn thương da (lesion-photos).
      for (let i = 0; i < recordIds.length && !signal.aborted; i += 4) {
        const batch = await Promise.allSettled(
          recordIds.slice(i, i + 4).map((id) => mediaApi.list(userId!, id, signal)),
        );
        for (const result of batch) {
          if (result.status === 'fulfilled') photos.push(...result.value);
          else partial = true;
        }
      }
      try {
        const episodes = await lesionsApi.episodes(undefined, signal);
        const recentEpisodes = episodes.slice(0, 6);
        const epPhotos = await Promise.allSettled(
          recentEpisodes.map((ep) => lesionsApi.photosByEpisode(ep.episode_id, signal)),
        );
        for (const result of epPhotos) {
          if (result.status !== 'fulfilled') continue;
          for (const p of result.value) {
            const url = p.attachment?.file_url || p.annotated_url;
            if (!url) continue;
            photos.push({
              id: String(p.attachment_id || p.photo_id || ''),
              medical_record_id: null,
              question_id: null,
              file_url: url,
              file_type: 'image/jpeg',
              category: 'lesion_intake',
              created_at: p.taken_at || p.created_at,
            });
          }
        }
      } catch {
        // Không chặn nếu bệnh nhân chưa có đợt tổn thương da nào.
      }
      return { photo: latestLesionPhoto(photos), partial };
    },
  });
  const previousPhoto = history.data?.photo;
  const photoControls = (
    <View className="gap-2">
      {records.isLoading || history.isLoading ? (
        <Text tone="muted">Đang tìm ảnh tổn thương lần trước…</Text>
      ) : records.isError || history.isError || history.data?.partial ? (
        <Button title="Tải lại lịch sử ảnh chưa đầy đủ" variant="outline" onPress={() => {
          if (records.isError) void records.refetch();
          else void history.refetch();
        }} />
      ) : null}
      {records.hasNextPage && (
        <Button
          title={records.isFetchingNextPage ? 'Đang tải…' : 'Tìm ảnh trong các bệnh án cũ hơn'}
          variant="outline"
          disabled={records.isFetching || history.isFetching}
          onPress={() => {
            patchRisk((prev) => ({ ...prev, photoTrend: null }));
            void records.fetchNextPage();
          }}
        />
      )}
      <ImagePickerField
        label="Ảnh tổn thương hiện tại"
        hint="Dùng lại ảnh từ bước 2 hoặc thêm ảnh mới. Có thể bỏ qua nếu chưa có ảnh."
        max={5}
        value={draft.classify.photos}
        onChange={(photos) => {
          patchClassify({ photos });
          patchRisk((prev) => ({ ...prev, photoTrend: null }));
        }}
      />
    </View>
  );

  const currentPhotoUri = draft.classify.photos[0]?.uri ?? null;
  const riskEval = evaluateRiskScreen(draft);

  const navigateToBranch = () => {
    const branch = draft.classify.branch ?? (draft.classify.over6Weeks ? 'MAN' : 'CAP');
    // Prefill B.7 từ Bước 3 cho Nhánh B.
    if (branch === 'MAN') {
      patchChronic((prev) => ({
        ...prev,
        ...chronicHistory(draft.risk),
        // Chỉ hiện tên thuốc khi BN chọn “Thuốc khác”, không tự suy ra nguyên nhân.
        b4OtherContext: prev.b4Contexts.includes('Thuốc khác (ghi rõ)')
          ? prev.b4OtherContext
          : draft.risk.allergen.medication.trim(),
      }));
      const target = '/patient/intake/chronic/overview';
      setLastRoute(target);
      router.push(target as Href);
      return;
    }

    const target = '/patient/intake/acute/advice';
    setLastRoute(target);
    router.push(target as Href);
  };

  const handleBack = () => {
    if (subStep > 1) {
      setSubStep((s) => (s - 1) as 1 | 2 | 3);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/patient/intake/classify');
  };

  const handleNext = () => {
    if (subStep === 1) {
      if (previousPhoto && currentPhotoUri && !draft.risk.photoTrend) {
        toast.info('Vui lòng chọn mức độ thay đổi tổn thương so với ảnh cũ.');
        return;
      }
      setSubStep(2);
      return;
    }
    if (subStep === 2) {
      const issue = historyIssue(draft.risk);
      if (issue) {
        toast.info(issue);
        return;
      }
      setSubStep(3);
      return;
    }
    navigateToBranch();
  };

  const stepMeta = riskSteps[subStep];

  const updateAllergen = (update: (a: AllergenSuspect) => AllergenSuspect) =>
    patchRisk((prev) => ({ ...prev, allergen: update(prev.allergen) }));
  const onChangeAllergyHistory = (hasAllergyHistory: YesNoUnknown) =>
    patchRisk((prev) => ({
      ...prev, hasAllergyHistory,
      foodAllergyDetail: hasAllergyHistory === 'yes' ? prev.foodAllergyDetail : '',
      medicationAllergyDetail: hasAllergyHistory === 'yes' ? prev.medicationAllergyDetail : '',
      allergyHistoryDetail: hasAllergyHistory === 'yes' ? prev.allergyHistoryDetail : '',
    }));

  const onChangeAnaphylaxisHistory = (hasAnaphylaxisHistory: YesNoUnknown) =>
    patchRisk((prev) => ({
      ...prev, hasAnaphylaxisHistory,
      anaphylaxisHistoryDetail: hasAnaphylaxisHistory === 'yes' ? prev.anaphylaxisHistoryDetail : '',
    }));

  const onChangeAllergenField = (key: SuspectKey, value: string) =>
    updateAllergen((a) => changeSuspect(a, key, value));

  const reactionFields = suspects.map(({ key, label }) => draft.risk.allergen[key].trim() ? (
    <YesNoSegmented
      key={key}
      label={`${label} — bạn từng phản ứng tương tự với yếu tố này chưa?`}
      value={reactionFor(draft.risk.allergen, key) ?? null}
      onChange={(answer) => updateAllergen((a) => ({
        ...a, reactions: { ...a.reactions, [key]: answer },
      }))}
    />
  ) : null);


  const toggleComorbidity = (code: string) => {
    patchRisk((prev) => {
      const exists = prev.comorbidities.includes(code);
      return {
        ...prev,
        comorbidities: exists
          ? prev.comorbidities.filter((c) => c !== code)
          : [...prev.comorbidities, code],
      };
    });
  };

  if (isDesktopWeb) {
    return (
      <RiskAndAllergenWebView
        subStep={subStep}
        previousPhotoUri={previousPhoto?.file_url ?? null}
        previousPhotoDateLabel={
          previousPhoto?.created_at ? formatDate(previousPhoto.created_at) : null
        }
        currentPhotoUri={currentPhotoUri}
        risk={draft.risk}
        comorbidities={comorbidities}
        riskEval={riskEval}
        clinicsOpen={clinicsOpen}
        lastSavedAt={lastSavedAt}
        onSelectSubStep={setSubStep}
        onChangePhotoTrend={(photoTrend) => patchRisk((prev) => ({ ...prev, photoTrend }))}
        photoControls={photoControls}
        reactionFields={reactionFields}
        onChangeAllergenField={onChangeAllergenField}
        onChangeAllergyHistory={onChangeAllergyHistory}
        onChangeAnaphylaxisHistory={onChangeAnaphylaxisHistory}
        onChangeAnaphylaxisDetail={(anaphylaxisHistoryDetail) =>
          patchRisk((prev) => ({ ...prev, anaphylaxisHistoryDetail }))
        }
        onToggleComorbidity={toggleComorbidity}
        onOpenClinics={() => setClinicsOpen(true)}
        onCloseClinics={() => setClinicsOpen(false)}
        onBack={handleBack}
        onNext={handleNext}
        onNavigateToBranch={navigateToBranch}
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
        subStep === 3 && riskEval.isHighRisk ? (
          <View className="gap-2.5">
            <Button
              title="Xem cơ sở y tế gần nhất"
              variant="danger"
              fullWidth
              onPress={() => setClinicsOpen(true)}
            />
            <Button
              title="Tiếp tục khai báo bệnh án"
              variant="ghost"
              fullWidth
              onPress={navigateToBranch}
            />
          </View>
        ) : (
          <Button
            title={subStep === 3 ? 'Tiếp tục khai báo bệnh án' : 'Tiếp tục'}
            fullWidth
            onPress={handleNext}
          />
        )
      }
    >
      {subStep === 1 && (
        <View className="gap-4 pb-6 pt-2">
          <View className="gap-1.5">
            <Text variant="h1" className="text-[23px] leading-[31px]">
              So sánh với ảnh lần trước của bạn
            </Text>
            <Text tone="muted" className="text-[15px] leading-[22px]">
              Đối chiếu tổn thương qua các mốc thời gian giúp nhận diện sớm diễn biến nặng lên nhanh.
            </Text>
          </View>

          {photoControls}
          <LesionPhotoCompareCard
            previousUri={previousPhoto?.file_url ?? null}
            previousDateLabel={
              previousPhoto?.created_at ? formatDate(previousPhoto.created_at) : null
            }
            currentUri={currentPhotoUri}
            trend={draft.risk.photoTrend}
            onChangeTrend={(photoTrend) => patchRisk((prev) => ({ ...prev, photoTrend }))}
          />
        </View>
      )}

      {subStep === 2 && (
        <View className="gap-4 pb-6 pt-2">
          <View className="gap-1.5">
            <Text variant="h1" className="text-[23px] leading-[31px]">
              Yếu tố nào bạn nghi ngờ gây ra đợt này?
            </Text>
            <Text tone="muted" className="text-[15px] leading-[22px]">
              Thông tin ở bước này sẽ được điền sẵn sang các mục sau để bạn không phải nhập lại.
            </Text>
          </View>

          <Card padding="lg" className="gap-3.5">
            <TextField
              label="Thức ăn"
              placeholder="VD: Tôm biển — nổi sau 30 phút"
              value={draft.risk.allergen.food}
              onChange={(value) => onChangeAllergenField('food', value)}
            />
            <TextField
              label="Thuốc"
              placeholder="Tên thuốc và thời gian từ lúc dùng…"
              value={draft.risk.allergen.medication}
              onChange={(value) => onChangeAllergenField('medication', value)}
            />
            <TextField
              label="Côn trùng đốt / chích"
              placeholder="Loại và thời gian từ lúc bị đốt…"
              value={draft.risk.allergen.insect}
              onChange={(value) => onChangeAllergenField('insect', value)}
            />
            <TextField
              label="Yếu tố khác"
              placeholder="Mỹ phẩm, hóa chất, phấn hoa…"
              value={draft.risk.allergen.other}
              onChange={(value) => onChangeAllergenField('other', value)}
            />

            {reactionFields}
          </Card>

          <Card padding="lg" className="gap-4">
            <YesNoSegmented
              label="Tiền sử dị ứng thuốc / thức ăn trước đây?"
              value={draft.risk.hasAllergyHistory}
              onChange={onChangeAllergyHistory}
            />
            {draft.risk.hasAllergyHistory === 'yes' && <AllergyDetails />}
            <YesNoSegmented
              label="Đã từng bị phản vệ / sốc phản vệ?"
              value={draft.risk.hasAnaphylaxisHistory}
              onChange={onChangeAnaphylaxisHistory}
            />
            {draft.risk.hasAnaphylaxisHistory === 'yes' && (
              <TextField
                label="Ghi rõ tác nhân gây phản vệ"
                placeholder="VD: Tôm biển, kháng sinh..."
                value={draft.risk.anaphylaxisHistoryDetail}
                onChange={(anaphylaxisHistoryDetail) =>
                  patchRisk((prev) => ({ ...prev, anaphylaxisHistoryDetail }))
                }
              />
            )}

            <View className="gap-2">
              <Text weight="semibold" className="text-[15px] leading-[22px]">
                Bệnh nền đang mắc (chọn tất cả nếu có)
              </Text>
              <View className="gap-2">
                {comorbidities.map((item) => (
                  <SelectableOptionCard
                    key={item.code}
                    mode="multi"
                    title={item.label}
                    selected={draft.risk.comorbidities.includes(item.code)}
                    onPress={() => toggleComorbidity(item.code)}
                  />
                ))}
              </View>
            </View>
          </Card>
        </View>
      )}

      {subStep === 3 && (
        <View className="gap-4 pb-6 pt-2">
          <RiskSummary evaluation={riskEval} />
        </View>
      )}

      <NearestClinicsSheet visible={clinicsOpen} onClose={() => setClinicsOpen(false)} />
    </Screen>
  );
}
