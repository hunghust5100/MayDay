import { Image } from 'expo-image';
import { ArrowRight, Camera, Check, Maximize2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { MediaAttachment } from '@/features/media';
import { RecordSelector } from '@/features/medical-records';
import { ImagePickerField, TextField, type PickedImage } from '@/shared/form';
import { Card, Divider, Icon, ImageViewer, Text, WebStatusPill } from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import { SelectableOptionCard } from '../SelectableOptionCard';
import { IntakeWebWizardShell, type IntakeWizardStepItem } from './IntakeWebWizardShell';

function pairItems<T>(items: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

function groupAttachmentsByVisit(photos: readonly MediaAttachment[]) {
  const groups: { key: string; dateLabel: string; items: MediaAttachment[] }[] = [];
  const map = new Map<string, { key: string; dateLabel: string; items: MediaAttachment[] }>();

  for (const att of photos) {
    const dateLabel = att.created_at ? formatDate(att.created_at) : 'Đã lưu trước đây';
    const key = att.created_at ? att.created_at.slice(0, 10) : 'undated';
    let group = map.get(key);
    if (!group) {
      group = { key, dateLabel, items: [] };
      map.set(key, group);
      groups.push(group);
    }
    group.items.push(att);
  }
  return groups;
}

export type PreVisitFollowUpWebViewProps = {
  recordId: number | null;
  onChangeRecordId: (id: number) => void;
  step: 1 | 2 | 3;
  onSelectStep: (step: 1 | 2 | 3) => void;
  adherenceOptions: readonly string[];
  irregularReasonsOptions: readonly string[];
  sideEffectChips: readonly string[];
  responseLevels: readonly string[];
  adherence: string | null;
  onSelectAdherence: (val: string) => void;
  irregularReasons: readonly string[];
  onToggleIrregularReason: (reason: string) => void;
  hasSideEffect: 'yes' | 'no' | null;
  onSelectHasSideEffect: (val: 'yes' | 'no') => void;
  sideEffects: readonly string[];
  onToggleSideEffect: (chip: string) => void;
  sideEffectOther: string;
  onChangeSideEffectOther: (val: string) => void;
  responseLevel: string | null;
  onSelectResponseLevel: (val: string) => void;
  doctorQuestion: string;
  onChangeDoctorQuestion: (val: string) => void;
  previousPhotos: readonly MediaAttachment[];
  visitLesionType: 'Sẩn phù' | 'Phù mạch' | 'Khác';
  onSelectVisitLesionType: (val: 'Sẩn phù' | 'Phù mạch' | 'Khác') => void;
  todayPhotos: readonly PickedImage[];
  onChangeTodayPhotos: (photos: PickedImage[]) => void;
  submitting: boolean;
  onBack: () => void;
  onNextOrFinish: () => void;
  onNavigateHome: () => void;
  onNavigateFollowUp: () => void;
};

/**
 * Màn B.9 – B.10 (Khai báo trước tái khám & Thư viện ảnh tiến triển) trên Desktop Web.
 */
export function PreVisitFollowUpWebView({
  recordId,
  onChangeRecordId,
  step,
  onSelectStep,
  adherenceOptions,
  irregularReasonsOptions,
  sideEffectChips,
  responseLevels,
  adherence,
  onSelectAdherence,
  irregularReasons,
  onToggleIrregularReason,
  hasSideEffect,
  onSelectHasSideEffect,
  sideEffects,
  onToggleSideEffect,
  sideEffectOther,
  onChangeSideEffectOther,
  responseLevel,
  onSelectResponseLevel,
  doctorQuestion,
  onChangeDoctorQuestion,
  previousPhotos,
  visitLesionType,
  onSelectVisitLesionType,
  todayPhotos,
  onChangeTodayPhotos,
  submitting,
  onBack,
  onNextOrFinish,
  onNavigateHome,
  onNavigateFollowUp,
}: PreVisitFollowUpWebViewProps) {
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);

  const stepMeta =
    step === 1
      ? { label: 'B.9a · TUÂN THỦ ĐIỀU TRỊ', progress: 0.33 }
      : step === 2
        ? { label: 'B.9b · TÁC DỤNG PHỤ & ĐÁP ỨNG', progress: 0.66 }
        : { label: 'B.10 · THƯ VIỆN ẢNH THEO DÕI', progress: 1 };

  const wizardSteps: IntakeWizardStepItem[] = [
    {
      key: 'b9a',
      label: 'B.9a Tuân thủ điều trị',
      status: step === 1 ? 'active' : 'done',
      onPress: () => onSelectStep(1),
    },
    {
      key: 'b9b',
      label: 'B.9b Tác dụng phụ & Câu hỏi',
      status: step === 2 ? 'active' : step > 2 ? 'done' : 'pending',
      onPress: () => onSelectStep(2),
    },
    {
      key: 'b10',
      label: 'B.10 Thư viện ảnh tái khám',
      status: step === 3 ? 'active' : 'pending',
      onPress: () => onSelectStep(3),
    },
  ];

  const adherenceRows = pairItems(adherenceOptions);
  const responseRows = pairItems(responseLevels);
  const visitGroups = groupAttachmentsByVisit(previousPhotos);

  const openPhotoViewer = (targetUrl: string) => {
    const allUrls = previousPhotos.map((p) => p.file_url).filter(Boolean);
    const idx = Math.max(0, allUrls.indexOf(targetUrl));
    setViewerImages(allUrls.length ? allUrls : [targetUrl]);
    setViewerIndex(idx);
  };

  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Dặn dò & Tái khám', onPress: onNavigateFollowUp },
        { label: 'Chuẩn bị trước tái khám' },
      ]}
      title={
        step === 1
          ? 'Từ lần khám trước, bạn dùng thuốc thế nào?'
          : step === 2
            ? 'Tác dụng phụ, mức đáp ứng & Câu hỏi gửi bác sĩ'
            : 'Thư viện ảnh tổn thương qua từng lần khám'
      }
      subtitle={
        step === 1
          ? 'Thông tin tuân thủ giúp bác sĩ đánh giá đúng hiệu quả đơn thuốc trước.'
          : step === 2
            ? 'Ghi nhận tác dụng phụ bạn gặp phải và chuẩn bị sẵn câu hỏi cho buổi khám.'
            : 'Xếp ảnh theo mốc khám giúp bác sĩ thấy rõ tiến triển điều trị qua từng đợt.'
      }
      stepLabel={stepMeta.label}
      refTag="Trước tái khám"
      progress={stepMeta.progress}
      steps={wizardSteps}
      contentMaxWidth={840}
      savedStatusText={`Trước tái khám · Bước ${step}/3`}
      savedStatusTone="neutral"
      onBack={onBack}
      backDisabled={submitting}
      primaryAction={{
        title: step === 3 ? 'Gửi cho bác sĩ' : 'Tiếp tục',
        rightIcon: step === 3 ? Check : ArrowRight,
        loading: submitting,
        onPress: onNextOrFinish,
      }}
    >
      <Card padding="md">
        <RecordSelector
          presentation="dialog"
          value={recordId}
          onChange={onChangeRecordId}
          preferActive
        />
      </Card>

      {step === 1 && (
        <Card padding="lg" className="gap-5">
          <View className="gap-3">
            {adherenceRows.map((row, idx) => (
              <View key={`adh-${idx}`} className="flex-row gap-3">
                {row.map((opt) => (
                  <View key={opt} className="min-w-0 flex-1">
                    <SelectableOptionCard
                      mode="single"
                      title={opt}
                      selected={adherence === opt}
                      onPress={() => onSelectAdherence(opt)}
                    />
                  </View>
                ))}
                {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
              </View>
            ))}
          </View>

          {(adherence === 'Có dùng nhưng không đều đặn' ||
            adherence === 'Đã tự dừng thuốc giữa chừng') ? (
            <View className="gap-2.5 rounded-input bg-surface-2 p-4">
              <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.5px]">
                Vì sao không đều? (Chọn nhiều)
              </Text>
              <View className="flex-row flex-wrap gap-2.5">
                {irregularReasonsOptions.map((reason) => {
                  const active = irregularReasons.includes(reason);
                  return (
                    <Pressable
                      key={reason}
                      onPress={() => onToggleIrregularReason(reason)}
                      className={cn(
                        'min-h-[42px] items-center justify-center rounded-input border-[1.5px] px-3.5 py-2',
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
                        {reason}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <Card padding="md" className="bg-surface-2">
            <Text className="text-[14.5px] leading-[21px] text-muted">
              Trả lời thật giúp bác sĩ điều chỉnh phác đồ đúng — không ai đánh giá bạn.
            </Text>
          </Card>
        </Card>
      )}

      {step === 2 && (
        <View className="gap-5">
          <Card padding="lg" className="gap-4">
            <Text variant="h3">Bạn có gặp tác dụng phụ nào không?</Text>

            <View className="flex-row gap-3">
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
                    onPress={() => onSelectHasSideEffect(item.v)}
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
                      {item.l}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {hasSideEffect === 'yes' ? (
              <View className="gap-3">
                <View className="flex-row flex-wrap gap-2.5">
                  {sideEffectChips.map((chip) => {
                    const active = sideEffects.includes(chip);
                    return (
                      <Pressable
                        key={chip}
                        onPress={() => onToggleSideEffect(chip)}
                        className={cn(
                          'min-h-[42px] items-center justify-center rounded-input border-[1.5px] px-3.5',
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
                          {chip}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {sideEffects.includes('Khác (ghi rõ)') ? (
                  <TextField
                    label="Tác dụng phụ khác"
                    placeholder="Ghi rõ biểu hiện bạn gặp phải..."
                    value={sideEffectOther}
                    onChange={onChangeSideEffectOther}
                  />
                ) : null}
              </View>
            ) : null}
          </Card>

          <Card padding="lg" className="gap-4">
            <Text variant="h3">Bạn tự đánh giá mức đáp ứng với phác đồ hiện tại?</Text>
            <View className="gap-3">
              {responseRows.map((row, idx) => (
                <View key={`res-${idx}`} className="flex-row gap-3">
                  {row.map((lvl) => (
                    <View key={lvl} className="min-w-0 flex-1">
                      <SelectableOptionCard
                        mode="single"
                        title={lvl}
                        selected={responseLevel === lvl}
                        onPress={() => onSelectResponseLevel(lvl)}
                      />
                    </View>
                  ))}
                  {row.length === 1 ? <View className="min-w-0 flex-1" /> : null}
                </View>
              ))}
            </View>
          </Card>

          <Card padding="lg" className="gap-3">
            <TextField
              label="Bạn muốn hỏi bác sĩ điều gì trước buổi khám này? (không bắt buộc)"
              placeholder="Ghi câu hỏi để bác sĩ trả lời trực tiếp khi khám..."
              multiline
              value={doctorQuestion}
              onChange={onChangeDoctorQuestion}
            />
          </Card>
        </View>
      )}

      {step === 3 && (
        <View className="gap-5">
          {visitGroups.length > 0 ? (
            <Card padding="lg" className="gap-4">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="h3">Ảnh các lần khám trước ({previousPhotos.length} ảnh)</Text>
                <WebStatusPill label={`${visitGroups.length} mốc khám`} tone="neutral" />
              </View>
              <Divider />

              <View className="gap-4">
                {visitGroups.map((group, groupIdx) => (
                  <View key={group.key} className="gap-2.5">
                    <View className="flex-row items-center gap-2">
                      <Icon as={Camera} size={15} color="primary" />
                      <Text weight="bold" className="text-[15px]">
                        Lần khám {groupIdx + 1} · {group.dateLabel}
                      </Text>
                    </View>
                    <View className="flex-row flex-wrap gap-3">
                      {group.items.map((att) => (
                        <Pressable
                          key={att.id}
                          accessibilityRole="button"
                          onPress={() => openPhotoViewer(att.file_url)}
                          className="w-[180px] overflow-hidden rounded-card border border-border bg-bg/50 active:opacity-85"
                        >
                          <View className="relative">
                            <Image
                              source={{ uri: att.file_url }}
                              style={{ width: 180, height: 132 }}
                              contentFit="cover"
                            />
                            <View className="absolute right-2 top-2 rounded-full bg-text/55 p-1">
                              <Icon as={Maximize2} size={12} color="on-primary" />
                            </View>
                          </View>
                          <View className="gap-1 p-2.5">
                            <WebStatusPill
                              label={att.category || 'Tổn thương'}
                              tone="neutral"
                            />
                            {att.description ? (
                              <Text numberOfLines={2} className="text-[12.5px] text-muted">
                                {att.description}
                              </Text>
                            ) : null}
                          </View>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            </Card>
          ) : (
            <Card padding="md" className="bg-surface-2">
              <Text className="text-[14.5px] text-muted">
                Chưa có ảnh từ các lần khám trước cho hồ sơ này. Ảnh bạn tải hôm nay sẽ bắt đầu tạo mốc theo dõi.
              </Text>
            </Card>
          )}

          <Card padding="lg" className="gap-4 border-primary/50">
            <View className="flex-row items-center justify-between gap-2">
              <Text variant="h3" tone="primary">
                Lần tái khám sắp tới · Hôm nay
              </Text>
              <WebStatusPill label="Mốc mới" tone="primary" />
            </View>

            <View className="gap-2">
              <Text weight="semibold" className="text-[15px]">
                Loại tổn thương ghi nhận hôm nay
              </Text>
              <View className="flex-row gap-3">
                {(['Sẩn phù', 'Phù mạch', 'Khác'] as const).map((t) => {
                  const active = visitLesionType === t;
                  return (
                    <Pressable
                      key={t}
                      onPress={() => onSelectVisitLesionType(t)}
                      className={cn(
                        'min-h-[44px] flex-1 items-center justify-center rounded-input border-[1.5px]',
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
                        {t}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <ImagePickerField
              label="+ Thêm ảnh cho lần khám này (tối đa 5 ảnh)"
              value={todayPhotos}
              columns={4}
              max={5}
              onChange={onChangeTodayPhotos}
            />
          </Card>
        </View>
      )}

      <ImageViewer
        visible={viewerImages.length > 0}
        onClose={() => setViewerImages([])}
        images={viewerImages}
        initialIndex={viewerIndex}
      />
    </IntakeWebWizardShell>
  );
}
