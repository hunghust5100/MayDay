import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useSession } from '@/core/auth';
import { mediaApi } from '@/features/media';
import { useRecords } from '@/features/medical-records';
import { TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Screen, Text, toast } from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import { AlertBannerCard } from '../components/AlertBannerCard';
import { LesionPhotoCompareCard } from '../components/LesionPhotoCompareCard';
import { NearestClinicsSheet } from '../components/NearestClinicsSheet';
import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { RiskAndAllergenWebView } from '../components/web/RiskAndAllergenWebView';
import { evaluateRiskScreen } from '../rules/riskRules';
import { usePatientIntake } from '../store/PatientIntakeContext';
import type { YesNoUnknown } from '../types';

const YES_NO_UNKNOWN: { value: YesNoUnknown; label: string }[] = [
  { value: 'yes', label: 'Có' },
  { value: 'no', label: 'Không' },
  { value: 'unknown', label: 'Không rõ' },
];

export const COMORBIDITIES: { code: string; label: string }[] = [
  { code: 'asthma', label: 'Hen phế quản' },
  { code: 'copd', label: 'COPD' },
  { code: 'allergic_rhinitis', label: 'Viêm mũi dị ứng' },
  { code: 'cardiovascular', label: 'Bệnh tim mạch' },
  { code: 'recurrent_syncope', label: 'Ngất tái diễn' },
  { code: 'mastocytosis', label: 'Rối loạn tế bào mast' },
  { code: 'atopic_dermatitis', label: 'Viêm da cơ địa' },
];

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
  const { draft, lastSavedAt, patchRisk, patchChronic, setLastRoute } = usePatientIntake();
  const [subStep, setSubStep] = useState<1 | 2 | 3>(1);
  const [clinicsOpen, setClinicsOpen] = useState(false);

  // Tìm ảnh cũ gần nhất của bệnh nhân từ các bệnh án trước (fallback do BE chưa có API phẳng theo patient_id).
  const records = useRecords({}, userId, Boolean(userId));
  const latestRecordId = records.items[0]?.medical_record_id;
  const latestAttachmentQuery = useQuery({
    queryKey: ['patient-intake', 'latest-photo', userId ?? 0, latestRecordId ?? 0],
    queryFn: async ({ signal }) => {
      if (!userId || !latestRecordId) return null;
      const items = await mediaApi.list(userId, latestRecordId, signal);
      return items[0] ?? null;
    },
    enabled: Boolean(userId && latestRecordId),
  });

  const previousPhoto = latestAttachmentQuery.data;
  const currentPhotoUri = draft.classify.photos[0]?.uri ?? null;
  const riskEval = evaluateRiskScreen(draft);

  const navigateToBranch = () => {
    const branch = draft.classify.branch ?? (draft.classify.over6Weeks ? 'MAN' : 'CAP');
    // Prefill B.7 từ Bước 3 cho Nhánh B.
    if (branch === 'MAN') {
      patchChronic((prev) => ({
        ...prev,
        b7Allergy: draft.risk.hasAllergyHistory ?? prev.b7Allergy,
        b7AllergyDetail:
          draft.risk.allergyHistoryDetail.trim() ||
          [
            draft.risk.allergen.food,
            draft.risk.allergen.medication,
            draft.risk.allergen.insect,
            draft.risk.allergen.other,
          ]
            .filter((x) => x.trim())
            .join(', ') ||
          prev.b7AllergyDetail,
        b7Anaphylaxis: draft.risk.hasAnaphylaxisHistory ?? prev.b7Anaphylaxis,
        b7AnaphylaxisDetail: draft.risk.anaphylaxisHistoryDetail || prev.b7AnaphylaxisDetail,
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
      if (previousPhoto && !draft.risk.photoTrend) {
        toast.info('Vui lòng chọn mức độ thay đổi tổn thương so với ảnh cũ.');
        return;
      }
      setSubStep(2);
      return;
    }
    if (subStep === 2) {
      setSubStep(3);
      return;
    }
    navigateToBranch();
  };

  const stepMeta =
    subStep === 1
      ? { label: 'BƯỚC 3/4 · ĐỐI CHIẾU ẢNH', progress: 0.72, refTag: undefined }
      : subStep === 2
        ? { label: 'BƯỚC 3/4 · TIỀN SỬ DỊ NGUYÊN', progress: 0.85, refTag: 'BA CẤP 3.1' }
        : { label: 'BƯỚC 3/4 · TỰ ĐỘNG ĐÁNH GIÁ', progress: 0.95, refTag: 'AUTO' };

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
        branch={draft.classify.branch}
        over6Weeks={draft.classify.over6Weeks}
        previousPhotoUri={previousPhoto?.file_url ?? null}
        previousPhotoDateLabel={
          previousPhoto?.created_at ? formatDate(previousPhoto.created_at) : null
        }
        currentPhotoUri={currentPhotoUri}
        risk={draft.risk}
        comorbidities={COMORBIDITIES}
        riskEval={riskEval}
        clinicsOpen={clinicsOpen}
        lastSavedAt={lastSavedAt}
        onSelectSubStep={setSubStep}
        onChangePhotoTrend={(photoTrend) => patchRisk((prev) => ({ ...prev, photoTrend }))}
        onChangeAllergenField={(field, value) =>
          patchRisk((prev) => ({ ...prev, allergen: { ...prev.allergen, [field]: value } }))
        }
        onChangePreviousReaction={(previousSimilarReaction) =>
          patchRisk((prev) => ({
            ...prev,
            allergen: { ...prev.allergen, previousSimilarReaction },
          }))
        }
        onChangeAllergyHistory={(hasAllergyHistory) =>
          patchRisk((prev) => ({ ...prev, hasAllergyHistory }))
        }
        onChangeAllergyDetail={(allergyHistoryDetail) =>
          patchRisk((prev) => ({ ...prev, allergyHistoryDetail }))
        }
        onChangeAnaphylaxisHistory={(hasAnaphylaxisHistory) =>
          patchRisk((prev) => ({ ...prev, hasAnaphylaxisHistory }))
        }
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
          refTag={stepMeta.refTag}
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
              onChange={(food) =>
                patchRisk((prev) => ({ ...prev, allergen: { ...prev.allergen, food } }))
              }
            />
            <TextField
              label="Thuốc"
              placeholder="Tên thuốc và thời gian từ lúc dùng…"
              value={draft.risk.allergen.medication}
              onChange={(medication) =>
                patchRisk((prev) => ({ ...prev, allergen: { ...prev.allergen, medication } }))
              }
            />
            <TextField
              label="Côn trùng đốt / chích"
              placeholder="Loại và thời gian từ lúc bị đốt…"
              value={draft.risk.allergen.insect}
              onChange={(insect) =>
                patchRisk((prev) => ({ ...prev, allergen: { ...prev.allergen, insect } }))
              }
            />
            <TextField
              label="Yếu tố khác"
              placeholder="Mỹ phẩm, hóa chất, phấn hoa…"
              value={draft.risk.allergen.other}
              onChange={(other) =>
                patchRisk((prev) => ({ ...prev, allergen: { ...prev.allergen, other } }))
              }
            />

            <View className="rounded-input bg-surface-2 p-3">
              <YesNoSegmented
                label="Bạn đã từng phản ứng tương tự với yếu tố này chưa?"
                value={draft.risk.allergen.previousSimilarReaction}
                onChange={(previousSimilarReaction) =>
                  patchRisk((prev) => ({
                    ...prev,
                    allergen: { ...prev.allergen, previousSimilarReaction },
                  }))
                }
              />
            </View>
          </Card>

          <Card padding="lg" className="gap-4">
            <YesNoSegmented
              label="Tiền sử dị ứng thuốc / thức ăn trước đây?"
              value={draft.risk.hasAllergyHistory}
              onChange={(hasAllergyHistory) =>
                patchRisk((prev) => ({ ...prev, hasAllergyHistory }))
              }
            />
            {draft.risk.hasAllergyHistory === 'yes' && (
              <TextField
                label="Ghi rõ tác nhân dị ứng"
                placeholder="VD: Tôm biển, Aspirin..."
                value={draft.risk.allergyHistoryDetail}
                onChange={(allergyHistoryDetail) =>
                  patchRisk((prev) => ({ ...prev, allergyHistoryDetail }))
                }
              />
            )}

            <YesNoSegmented
              label="Đã từng bị phản vệ / sốc phản vệ?"
              value={draft.risk.hasAnaphylaxisHistory}
              onChange={(hasAnaphylaxisHistory) =>
                patchRisk((prev) => ({ ...prev, hasAnaphylaxisHistory }))
              }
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
                {COMORBIDITIES.map((item) => (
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
          {riskEval.isHighRisk ? (
            <>
              <AlertBannerCard
                variant="danger"
                eyebrow="HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ"
                title="Bạn có yếu tố nguy cơ cao"
                description="Nên đến cơ sở y tế / nhập viện để được đánh giá ngay, không tự theo dõi tại nhà."
                reasons={riskEval.reasons}
              />
              <Card padding="md" className="bg-surface-2">
                <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                  Các căn cứ trên được tổng hợp từ tiền sử phản vệ, bệnh nền hô hấp/tim mạch và diễn biến tổn thương bạn vừa khai báo.
                </Text>
              </Card>
            </>
          ) : (
            <AlertBannerCard
              variant="primary"
              eyebrow="HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ"
              title="Chưa ghi nhận yếu tố nguy cơ cao cần nhập viện ngay"
              description={
                draft.classify.branch === 'MAN'
                  ? 'Bạn thuộc nhóm mày đay mạn tính (≥ 6 tuần). Tiếp tục để xem phân nhóm và khai báo bệnh án mạn tính.'
                  : 'Bạn thuộc nhóm mày đay cấp (< 6 tuần). Tiếp tục để xem hướng dẫn theo dõi và khai báo chi tiết.'
              }
            />
          )}
        </View>
      )}

      <NearestClinicsSheet visible={clinicsOpen} onClose={() => setClinicsOpen(false)} />
    </Screen>
  );
}
