import { ArrowRight, Camera, CheckCircle2 } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { ImagePickerField, type PickedImage } from '@/shared/form';
import { Card, Icon, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { LesionTypeIllustration } from '../LesionTypeIllustration';
import type { IntakeBranch, LesionKind, WhealDurationChoice } from '../../types';
import { formatSavedStatus, IntakeWebWizardShell, type IntakeWizardStepItem } from './IntakeWebWizardShell';

export type ClassifyStepWebViewProps = {
  subStep: 1 | 2 | 3;
  lesionChoices: readonly { value: LesionKind; title: string; description: string }[];
  durationChoices: readonly { value: WhealDurationChoice; label: string }[];
  lesionKind: LesionKind | null;
  photos: readonly PickedImage[];
  over6Weeks: boolean | null;
  whealDuration: WhealDurationChoice | null;
  branch: IntakeBranch | null;
  lastSavedAt: string | null;
  onSelectSubStep: (step: 1 | 2 | 3) => void;
  onSelectLesionKind: (kind: LesionKind) => void;
  onChangePhotos: (photos: PickedImage[]) => void;
  onSelectOver6Weeks: (over6Weeks: boolean) => void;
  onSelectWhealDuration: (duration: WhealDurationChoice) => void;
  onBack: () => void;
  onNext: () => void;
  onNavigateHome: () => void;
};

/**
 * Bước 2/4 (Phân loại tổn thương & Ngưỡng 6 tuần) trên Desktop Web:
 * - 2.1: 3 thẻ loại tổn thương xếp 3 cột ngang kèm ảnh minh họa
 * - 2.2: Vùng chọn/tải ảnh từ máy tính + hướng dẫn chụp
 * - 2.3: Câu ngưỡng 6 tuần & thời gian biến mất nốt sẩn + callout kết luận nhánh.
 */
export function ClassifyStepWebView({
  subStep,
  lesionChoices,
  durationChoices,
  lesionKind,
  photos,
  over6Weeks,
  whealDuration,
  branch,
  lastSavedAt,
  onSelectSubStep,
  onSelectLesionKind,
  onChangePhotos,
  onSelectOver6Weeks,
  onSelectWhealDuration,
  onBack,
  onNext,
  onNavigateHome,
}: ClassifyStepWebViewProps) {
  const stepMeta =
    subStep === 1
      ? { label: 'BƯỚC 2/4 · LOẠI TỔN THƯƠNG', progress: 0.45, refTag: undefined }
      : subStep === 2
        ? { label: 'BƯỚC 2/4 · ẢNH TỔN THƯƠNG', progress: 0.55, refTag: 'Dùng lại Bước 3' }
        : { label: 'BƯỚC 2/4 · PHÂN NHÁNH 6 TUẦN', progress: 0.65, refTag: 'APP' };

  const wizardSteps: IntakeWizardStepItem[] = [
    {
      key: '2.1',
      label: '2.1 Loại tổn thương',
      status: subStep === 1 ? 'active' : 'done',
      onPress: subStep > 1 ? () => onSelectSubStep(1) : undefined,
    },
    {
      key: '2.2',
      label: '2.2 Ảnh tổn thương',
      status: subStep === 2 ? 'active' : subStep > 2 ? 'done' : 'pending',
      onPress: subStep > 2 ? () => onSelectSubStep(2) : undefined,
    },
    {
      key: '2.3',
      label: '2.3 Ngưỡng 6 tuần',
      status: subStep === 3 ? 'active' : 'pending',
    },
  ];

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Bước 2 · Phân loại tổn thương' },
      ]}
      title={
        subStep === 1
          ? 'Bạn bị nổi sẩn đỏ ngứa, hay sưng nề da không ngứa, hay cả hai?'
          : subStep === 2
            ? 'Chụp hoặc tải ảnh tổn thương của bạn lên'
            : 'Thời gian diễn biến & Phân nhánh bệnh án'
      }
      subtitle={
        subStep === 1
          ? 'Chọn hình ảnh gần giống nhất với biểu hiện bạn gặp phải.'
          : subStep === 2
            ? 'Ảnh này sẽ được dùng lại để đối chiếu tiến triển ở Bước 3 và trong bệnh án chi tiết.'
            : 'Trả lời 2 câu ngắn để hệ thống tự động đưa bạn vào nhánh Cấp (< 6 tuần) hoặc Mạn (≥ 6 tuần).'
      }
      stepLabel={stepMeta.label}
      refTag={stepMeta.refTag}
      progress={stepMeta.progress}
      steps={wizardSteps}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      primaryAction={{
        title: subStep === 3 ? 'Tiếp tục sang Bước 3' : 'Tiếp tục',
        rightIcon: ArrowRight,
        onPress: onNext,
      }}
    >
      {subStep === 1 && (
        <Card padding="lg" className="gap-4">
          <View className="flex-row items-stretch gap-4">
            {lesionChoices.map((item) => {
              const selected = lesionKind === item.value;
              return (
                <Pressable
                  key={item.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => onSelectLesionKind(item.value)}
                  className={cn(
                    'min-w-0 flex-1 justify-between gap-4 rounded-card border-[1.5px] p-5 active:opacity-85',
                    selected
                      ? 'border-primary bg-primary-soft/60'
                      : 'border-border bg-surface hover:border-primary/45 hover:bg-surface-2/40',
                  )}
                >
                  <View className="flex-row items-start justify-between gap-3">
                    <LesionTypeIllustration kind={item.value} />
                    <View
                      className={cn(
                        'h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.5px]',
                        selected ? 'border-primary bg-primary' : 'border-border bg-surface',
                      )}
                    >
                      {selected ? <View className="h-2.5 w-2.5 rounded-full bg-on-primary" /> : null}
                    </View>
                  </View>

                  <View className="gap-1.5">
                    <Text
                      weight="bold"
                      tone={selected ? 'primary' : 'default'}
                      className="text-[18px] leading-[24px]"
                    >
                      {item.title}
                    </Text>
                    <Text className="text-[15px] leading-[22px] text-muted">
                      {item.description}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}

      {subStep === 2 && (
        <View className="gap-5">
          <Card padding="lg" className="gap-3 border-dashed border-primary/50 bg-primary-soft/25">
            <View className="flex-row items-start gap-3.5">
              <View className="h-11 w-11 shrink-0 items-center justify-center rounded-input bg-primary">
                <Icon as={Camera} size={22} color="on-primary" />
              </View>
              <View className="min-w-0 flex-1 gap-1">
                <Text weight="bold" tone="primary" className="text-[16px]">
                  Hướng dẫn chụp &amp; tải ảnh rõ nét
                </Text>
                <Text className="text-[15px] leading-[22px] text-muted">
                  Chụp vuông góc, đủ sáng, lấy cả vùng da lành xung quanh để bác sĩ dễ so sánh kích thước. Trên máy tính, bạn có thể chọn sẵn ảnh chụp từ điện thoại hoặc thư mục máy.
                </Text>
              </View>
            </View>
          </Card>

          <Card padding="lg" className="gap-3">
            <ImagePickerField
              label="Ảnh vùng da tổn thương (tối đa 5 ảnh)"
              hint="Nếu lúc này nốt đã lặn hết, bạn có thể nhấn Tiếp tục để bỏ qua."
              value={photos}
              columns={4}
              max={5}
              onChange={onChangePhotos}
            />
          </Card>
        </View>
      )}

      {subStep === 3 && (
        <View className="gap-5">
          <Card padding="lg" className="gap-4">
            <Text variant="h3" className="text-[19px]">
              1. Tình trạng của bạn đã kéo dài trên 6 tuần chưa?
            </Text>
            <View className="flex-row gap-4">
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: over6Weeks === true }}
                onPress={() => onSelectOver6Weeks(true)}
                className={cn(
                  'min-h-[92px] flex-1 items-center justify-center gap-1 rounded-card border-[1.5px] p-4 active:opacity-85',
                  over6Weeks === true
                    ? 'border-primary bg-primary-soft/65'
                    : 'border-border bg-surface hover:border-primary/45',
                )}
              >
                <Text variant="h2" tone={over6Weeks === true ? 'primary' : 'default'}>
                  Rồi
                </Text>
                <Text className="text-[15px]" tone={over6Weeks === true ? 'primary' : 'muted'}>
                  Từ 6 tuần trở lên (≥ 6 tuần)
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: over6Weeks === false }}
                onPress={() => onSelectOver6Weeks(false)}
                className={cn(
                  'min-h-[92px] flex-1 items-center justify-center gap-1 rounded-card border-[1.5px] p-4 active:opacity-85',
                  over6Weeks === false
                    ? 'border-primary bg-primary-soft/65'
                    : 'border-border bg-surface hover:border-primary/45',
                )}
              >
                <Text variant="h2" tone={over6Weeks === false ? 'primary' : 'default'}>
                  Chưa
                </Text>
                <Text className="text-[15px]" tone={over6Weeks === false ? 'primary' : 'muted'}>
                  Dưới 6 tuần ({'< 6 tuần'})
                </Text>
              </Pressable>
            </View>
          </Card>

          <Card padding="lg" className="gap-4">
            <Text variant="h3" className="text-[19px]">
              2. Mỗi nốt sẩn phù đơn lẻ thường biến mất trong bao lâu?
            </Text>
            <View className="flex-row gap-3.5">
              {durationChoices.map((d) => {
                const selected = whealDuration === d.value;
                return (
                  <Pressable
                    key={d.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => onSelectWhealDuration(d.value)}
                    className={cn(
                      'min-h-[64px] flex-1 flex-row items-center gap-3 rounded-card border-[1.5px] px-4 py-3 active:opacity-85',
                      selected
                        ? 'border-primary bg-primary-soft/60'
                        : 'border-border bg-surface hover:border-primary/45',
                    )}
                  >
                    <View
                      className={cn(
                        'h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
                        selected ? 'border-primary bg-primary' : 'border-border bg-surface',
                      )}
                    >
                      {selected ? <View className="h-2 w-2 rounded-full bg-on-primary" /> : null}
                    </View>
                    <Text
                      weight="semibold"
                      tone={selected ? 'primary' : 'default'}
                      className="text-[15.5px]"
                    >
                      {d.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {branch !== null ? (
            <Card padding="md" className="flex-row items-center gap-3 border-primary/45 bg-primary-soft/55">
              <Icon as={CheckCircle2} size={20} color="primary" />
              <Text weight="semibold" tone="primary" className="flex-1 text-[15.5px] leading-[22px]">
                {branch === 'CAP'
                  ? 'Hệ thống ghi nhận: Nhánh MÀY ĐAY CẤP (< 6 tuần) → tiếp tục sang Bước 3.'
                  : 'Hệ thống ghi nhận: Nhánh MÀY ĐAY MẠN TÍNH (≥ 6 tuần) → tiếp tục sang Bước 3.'}
              </Text>
            </Card>
          ) : null}
        </View>
      )}
    </IntakeWebWizardShell>
  );
}
