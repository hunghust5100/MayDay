import { Image } from 'expo-image';
import { ArrowRight, Building2, Camera, Maximize2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { TextField } from '@/shared/form';
import { Button, Card, Divider, Icon, ImageViewer, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { AlertBannerCard } from '../AlertBannerCard';
import { SelectableOptionCard } from '../SelectableOptionCard';
import type { RiskEvaluation } from '../../rules/riskRules';
import type { IntakeBranch, IntakeRiskScreenData, PhotoCompareTrend, YesNoUnknown } from '../../types';
import { formatSavedStatus, IntakeWebWizardShell, type IntakeWizardStepItem } from './IntakeWebWizardShell';
import { NearestClinicsWebModal } from './NearestClinicsWebModal';

const YES_NO_UNKNOWN: { value: YesNoUnknown; label: string }[] = [
  { value: 'yes', label: 'Có' },
  { value: 'no', label: 'Không' },
  { value: 'unknown', label: 'Không rõ' },
];

const TREND_OPTIONS: {
  value: PhotoCompareTrend;
  title: string;
  description: string;
  tone?: 'primary' | 'danger';
}[] = [
  {
    value: 'better',
    title: 'Đỡ hơn',
    description: 'Nốt nhạt màu, bớt sưng hoặc ít ngứa hơn trước',
  },
  {
    value: 'same',
    title: 'Không thay đổi',
    description: 'Mức độ tổn thương tương đương lần chụp trước',
  },
  {
    value: 'worse',
    title: 'Lan rộng / nặng lên nhanh',
    description: 'Sẩn nhiều hơn, sưng lan nhanh hoặc đỏ rát tăng rõ rệt',
    tone: 'danger',
  },
];

function YesNoSegmentedWeb({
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
                'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px] px-3 py-2 active:opacity-80',
                active
                  ? 'border-primary bg-primary-soft'
                  : 'border-border bg-surface hover:border-primary/45',
              )}
            >
              <Text className="text-[14.5px]" weight="semibold" tone={active ? 'primary' : 'default'}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function pairItems<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export type RiskAndAllergenWebViewProps = {
  subStep: 1 | 2 | 3;
  branch: IntakeBranch | null;
  over6Weeks: boolean | null;
  previousPhotoUri: string | null;
  previousPhotoDateLabel: string | null;
  currentPhotoUri: string | null;
  risk: IntakeRiskScreenData;
  comorbidities: readonly { code: string; label: string }[];
  riskEval: RiskEvaluation;
  clinicsOpen: boolean;
  lastSavedAt: string | null;
  onSelectSubStep: (step: 1 | 2 | 3) => void;
  onChangePhotoTrend: (trend: PhotoCompareTrend) => void;
  onChangeAllergenField: (
    field: 'food' | 'medication' | 'insect' | 'other',
    value: string,
  ) => void;
  onChangePreviousReaction: (value: YesNoUnknown) => void;
  onChangeAllergyHistory: (value: YesNoUnknown) => void;
  onChangeAllergyDetail: (value: string) => void;
  onChangeAnaphylaxisHistory: (value: YesNoUnknown) => void;
  onChangeAnaphylaxisDetail: (value: string) => void;
  onToggleComorbidity: (code: string) => void;
  onOpenClinics: () => void;
  onCloseClinics: () => void;
  onBack: () => void;
  onNext: () => void;
  onNavigateToBranch: () => void;
  onNavigateHome: () => void;
};

/**
 * Bước 3/4 (Sàng lọc nguy cơ & Tiền sử dị nguyên — dùng chung 2 nhánh) trên Desktop Web:
 * - 3.1: So sánh ảnh cũ/mới 2 cột cạnh nhau + 3 lựa chọn diễn tiến
 * - 3.2: 4 nhóm dị nguyên lưới 2×2 + tiền sử dị ứng/phản vệ 2 cột + bệnh nền 2 cột
 * - 3.3: Cảnh báo nguy cơ cao + mở NearestClinicsWebModal kèm Google Maps.
 */
export function RiskAndAllergenWebView({
  subStep,
  branch,
  over6Weeks,
  previousPhotoUri,
  previousPhotoDateLabel,
  currentPhotoUri,
  risk,
  comorbidities,
  riskEval,
  clinicsOpen,
  lastSavedAt,
  onSelectSubStep,
  onChangePhotoTrend,
  onChangeAllergenField,
  onChangePreviousReaction,
  onChangeAllergyHistory,
  onChangeAllergyDetail,
  onChangeAnaphylaxisHistory,
  onChangeAnaphylaxisDetail,
  onToggleComorbidity,
  onOpenClinics,
  onCloseClinics,
  onBack,
  onNext,
  onNavigateToBranch,
  onNavigateHome,
}: RiskAndAllergenWebViewProps) {
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);

  const openPhotoViewer = (uri: string) => {
    const list = [previousPhotoUri, currentPhotoUri].filter((u): u is string => Boolean(u));
    const idx = Math.max(0, list.indexOf(uri));
    setViewerImages(list.length ? list : [uri]);
    setViewerIndex(idx);
  };

  const stepMeta =
    subStep === 1
      ? { label: 'BƯỚC 3/4 · ĐỐI CHIẾU ẢNH', progress: 0.72, refTag: undefined }
      : subStep === 2
        ? { label: 'BƯỚC 3/4 · TIỀN SỬ DỊ NGUYÊN', progress: 0.85, refTag: 'BA CẤP 3.1' }
        : { label: 'BƯỚC 3/4 · TỰ ĐỘNG ĐÁNH GIÁ', progress: 0.95, refTag: 'AUTO' };

  const wizardSteps: IntakeWizardStepItem[] = [
    {
      key: '3.1',
      label: '3.1 Đối chiếu ảnh',
      status: subStep === 1 ? 'active' : 'done',
      onPress: subStep > 1 ? () => onSelectSubStep(1) : undefined,
    },
    {
      key: '3.2',
      label: '3.2 Tiền sử dị nguyên',
      status: subStep === 2 ? 'active' : subStep > 2 ? 'done' : 'pending',
      onPress: subStep > 2 ? () => onSelectSubStep(2) : undefined,
    },
    {
      key: '3.3',
      label: '3.3 Đánh giá nguy cơ',
      status: subStep === 3 ? 'active' : 'pending',
    },
  ];

  const resolvedBranch = branch ?? (over6Weeks ? 'MAN' : 'CAP');
  const comorbidityRows = pairItems(comorbidities);

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Bước 3 · Nguy cơ & Dị nguyên' },
      ]}
      title={
        subStep === 1
          ? 'So sánh với ảnh lần trước của bạn'
          : subStep === 2
            ? 'Yếu tố nào bạn nghi ngờ gây ra đợt này?'
            : 'Kết quả đánh giá nguy cơ ban đầu'
      }
      subtitle={
        subStep === 1
          ? 'Đối chiếu tổn thương qua các mốc thời gian giúp nhận diện sớm diễn biến nặng lên nhanh.'
          : subStep === 2
            ? 'Thông tin ở bước này sẽ được điền sẵn sang mục Tiền sử bản thân ở Nhánh A/B để bạn không phải nhập lại.'
            : 'Hệ thống tổng hợp tự động từ ảnh tiến triển, tiền sử phản vệ và bệnh nền bạn vừa khai báo.'
      }
      stepLabel={stepMeta.label}
      refTag={stepMeta.refTag}
      progress={stepMeta.progress}
      steps={wizardSteps}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      secondaryActions={
        subStep === 3 && riskEval.isHighRisk ? (
          <Button
            title="Xem cơ sở y tế gần nhất"
            variant="danger"
            size="sm"
            leftIcon={Building2}
            onPress={onOpenClinics}
          />
        ) : undefined
      }
      primaryAction={
        subStep === 3 && riskEval.isHighRisk
          ? {
              title: 'Tiếp tục khai báo bệnh án',
              variant: 'outline',
              rightIcon: ArrowRight,
              onPress: onNavigateToBranch,
            }
          : {
              title: subStep === 3 ? 'Tiếp tục khai báo bệnh án' : 'Tiếp tục',
              rightIcon: ArrowRight,
              onPress: onNext,
            }
      }
    >
      {subStep === 1 && (
        <View className="gap-5">
          {/* 3.1: So sánh ảnh cũ & mới 2 cột cạnh nhau */}
          <View className="flex-row gap-5">
            <Card padding="md" className="min-w-0 flex-1 gap-2.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="label" tone="muted">
                  {previousPhotoDateLabel ? `Ảnh lần trước (${previousPhotoDateLabel})` : 'Ảnh lần trước'}
                </Text>
                {previousPhotoUri ? (
                  <Icon as={Maximize2} size={15} color="muted" />
                ) : null}
              </View>
              {previousPhotoUri ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Phóng to ảnh lần trước"
                  onPress={() => openPhotoViewer(previousPhotoUri)}
                  className="overflow-hidden rounded-input active:opacity-90"
                >
                  <Image
                    source={{ uri: previousPhotoUri }}
                    style={{ width: '100%', height: 240, borderRadius: 12 }}
                    contentFit="cover"
                  />
                </Pressable>
              ) : (
                <View className="h-[240px] items-center justify-center gap-2 rounded-input bg-surface-2 px-4">
                  <Icon as={Camera} size={28} color="muted" />
                  <Text className="text-[15px] leading-[22px] text-muted" align="center">
                    Lần đầu ghi nhận ảnh — ảnh hôm nay sẽ làm mốc đối chiếu cho lần khám sau.
                  </Text>
                </View>
              )}
            </Card>

            <Card padding="md" className="min-w-0 flex-1 gap-2.5 border-primary/50">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="label" tone="primary">
                  Ảnh hôm nay (từ Bước 2)
                </Text>
                {currentPhotoUri ? (
                  <Icon as={Maximize2} size={15} color="primary" />
                ) : null}
              </View>
              {currentPhotoUri ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Phóng to ảnh hôm nay"
                  onPress={() => openPhotoViewer(currentPhotoUri)}
                  className="overflow-hidden rounded-input active:opacity-90"
                >
                  <Image
                    source={{ uri: currentPhotoUri }}
                    style={{ width: '100%', height: 240, borderRadius: 12 }}
                    contentFit="cover"
                  />
                </Pressable>
              ) : (
                <View className="h-[240px] items-center justify-center gap-2 rounded-input bg-primary-soft/50 px-4">
                  <Icon as={Camera} size={28} color="primary" />
                  <Text className="text-[15px] leading-[22px] text-primary" align="center">
                    Chưa chụp ảnh ở Bước 2
                  </Text>
                </View>
              )}
            </Card>
          </View>

          <Card padding="lg" className="gap-3.5">
            <Text variant="h3" className="text-[18px]">
              Bạn thấy tổn thương hôm nay so với trước thế nào?
            </Text>
            <View className="flex-row items-stretch gap-3.5">
              {TREND_OPTIONS.map((opt) => {
                const selected = risk.photoTrend === opt.value;
                const isDanger = opt.tone === 'danger';
                return (
                  <Pressable
                    key={opt.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => onChangePhotoTrend(opt.value)}
                    className={cn(
                      'min-w-0 flex-1 gap-2 rounded-card border-[1.5px] p-4 active:opacity-85',
                      selected
                        ? isDanger
                          ? 'border-danger bg-danger-soft'
                          : 'border-primary bg-primary-soft/60'
                        : isDanger
                          ? 'border-danger/35 bg-surface hover:border-danger/70'
                          : 'border-border bg-surface hover:border-primary/45',
                    )}
                  >
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        weight="bold"
                        tone={selected ? (isDanger ? 'danger' : 'primary') : 'default'}
                        className="text-[16px]"
                      >
                        {opt.title}
                      </Text>
                      <View
                        className={cn(
                          'h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
                          selected
                            ? isDanger
                              ? 'border-danger bg-danger'
                              : 'border-primary bg-primary'
                            : 'border-border bg-surface',
                        )}
                      >
                        {selected ? <View className="h-2 w-2 rounded-full bg-on-primary" /> : null}
                      </View>
                    </View>
                    <Text className="text-[14.5px] leading-[20px] text-muted">
                      {opt.description}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        </View>
      )}

      {subStep === 2 && (
        <View className="gap-5">
          {/* 4 nhóm dị nguyên lưới 2×2 */}
          <Card padding="lg" className="gap-4">
            <View className="gap-0.5">
              <Text variant="h3">4 nhóm dị nguyên nghi ngờ đợt này</Text>
              <Text className="text-[14.5px] text-muted">
                Điền vào nhóm bạn nghi ngờ (có thể bỏ trống các nhóm không liên quan).
              </Text>
            </View>
            <Divider />

            <View className="gap-4">
              <View className="flex-row items-start gap-4">
                <View className="min-w-0 flex-1">
                  <TextField
                    label="Thức ăn"
                    placeholder="VD: Tôm biển — nổi sau 30 phút"
                    value={risk.allergen.food}
                    onChange={(v) => onChangeAllergenField('food', v)}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <TextField
                    label="Thuốc"
                    placeholder="Tên thuốc và thời gian từ lúc dùng…"
                    value={risk.allergen.medication}
                    onChange={(v) => onChangeAllergenField('medication', v)}
                  />
                </View>
              </View>

              <View className="flex-row items-start gap-4">
                <View className="min-w-0 flex-1">
                  <TextField
                    label="Côn trùng đốt / chích"
                    placeholder="Loại và thời gian từ lúc bị đốt…"
                    value={risk.allergen.insect}
                    onChange={(v) => onChangeAllergenField('insect', v)}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <TextField
                    label="Yếu tố khác"
                    placeholder="Mỹ phẩm, hóa chất, phấn hoa…"
                    value={risk.allergen.other}
                    onChange={(v) => onChangeAllergenField('other', v)}
                  />
                </View>
              </View>
            </View>

            <View className="rounded-input bg-surface-2 p-4">
              <YesNoSegmentedWeb
                label="Bạn đã từng phản ứng tương tự với yếu tố này chưa?"
                value={risk.allergen.previousSimilarReaction}
                onChange={onChangePreviousReaction}
              />
            </View>
          </Card>

          {/* Tiền sử dị ứng & phản vệ 2 cột */}
          <Card padding="lg" className="gap-4">
            <Text variant="h3">Tiền sử dị ứng &amp; Phản vệ</Text>
            <Divider />

            <View className="flex-row items-start gap-5">
              <View className="min-w-0 flex-1 gap-3">
                <YesNoSegmentedWeb
                  label="Tiền sử dị ứng thuốc / thức ăn trước đây?"
                  value={risk.hasAllergyHistory}
                  onChange={onChangeAllergyHistory}
                />
                {risk.hasAllergyHistory === 'yes' ? (
                  <TextField
                    label="Ghi rõ tác nhân dị ứng"
                    placeholder="VD: Tôm biển, Aspirin..."
                    value={risk.allergyHistoryDetail}
                    onChange={onChangeAllergyDetail}
                  />
                ) : null}
              </View>

              <View className="min-w-0 flex-1 gap-3">
                <YesNoSegmentedWeb
                  label="Đã từng bị phản vệ / sốc phản vệ?"
                  value={risk.hasAnaphylaxisHistory}
                  onChange={onChangeAnaphylaxisHistory}
                />
                {risk.hasAnaphylaxisHistory === 'yes' ? (
                  <TextField
                    label="Ghi rõ tác nhân gây phản vệ"
                    placeholder="VD: Tôm biển, kháng sinh..."
                    value={risk.anaphylaxisHistoryDetail}
                    onChange={onChangeAnaphylaxisDetail}
                  />
                ) : null}
              </View>
            </View>
          </Card>

          {/* Bệnh nền lưới 2 cột */}
          <Card padding="lg" className="gap-4">
            <View className="gap-0.5">
              <Text variant="h3">Bệnh nền đang mắc</Text>
              <Text className="text-[14.5px] text-muted">Chọn tất cả bệnh nền hiện có (nếu có).</Text>
            </View>

            <View className="gap-3">
              {comorbidityRows.map((row, idx) => (
                <View key={`c-row-${idx}`} className="flex-row gap-3">
                  {row.map((item) => (
                    <View key={item.code} className="min-w-0 flex-1">
                      <SelectableOptionCard
                        mode="multi"
                        title={item.label}
                        selected={risk.comorbidities.includes(item.code)}
                        onPress={() => onToggleComorbidity(item.code)}
                      />
                    </View>
                  ))}
                  {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
                </View>
              ))}
            </View>
          </Card>
        </View>
      )}

      {subStep === 3 && (
        <View className="gap-5">
          {riskEval.isHighRisk ? (
            <>
              <AlertBannerCard
                variant="danger"
                eyebrow="HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ"
                title="Bạn có yếu tố nguy cơ cao"
                description="Nên đến cơ sở y tế / nhập viện để được đánh giá ngay, không tự theo dõi tại nhà."
                reasons={riskEval.reasons}
              />

              <Card padding="lg" className="flex-row flex-wrap items-center justify-between gap-4 border-danger/30 bg-surface">
                <View className="min-w-0 flex-1 gap-1">
                  <Text variant="h3" tone="danger">
                    Khuyến cáo kiểm tra cơ sở y tế gần nhất
                  </Text>
                  <Text className="text-[15px] leading-[22px] text-muted">
                    Các căn cứ trên được tổng hợp từ tiền sử phản vệ, bệnh nền hô hấp/tim mạch và diễn biến tổn thương bạn vừa khai báo.
                  </Text>
                </View>
                <Button
                  title="Xem cơ sở y tế gần nhất"
                  variant="danger"
                  leftIcon={Building2}
                  onPress={onOpenClinics}
                />
              </Card>
            </>
          ) : (
            <AlertBannerCard
              variant="primary"
              eyebrow="HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ"
              title="Chưa ghi nhận yếu tố nguy cơ cao cần nhập viện ngay"
              description={
                resolvedBranch === 'MAN'
                  ? 'Bạn thuộc nhóm mày đay mạn tính (≥ 6 tuần). Tiếp tục để xem phân nhóm và khai báo bệnh án mạn tính.'
                  : 'Bạn thuộc nhóm mày đay cấp (< 6 tuần). Tiếp tục để xem hướng dẫn theo dõi và khai báo chi tiết.'
              }
            />
          )}
        </View>
      )}

      <NearestClinicsWebModal visible={clinicsOpen} onClose={onCloseClinics} />

      <ImageViewer
        visible={viewerImages.length > 0}
        onClose={() => setViewerImages([])}
        images={viewerImages}
        initialIndex={viewerIndex}
      />
    </IntakeWebWizardShell>
  );
}
