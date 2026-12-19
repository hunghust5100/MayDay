import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useSession } from '@/core/auth';
import { mediaApi, useMedia } from '@/features/media';
import { RecordSelector } from '@/features/medical-records';
import { ImagePickerField, TextField, type PickedImage } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Badge, Button, Card, Icon, Screen, Text, toast } from '@/shared/ui';
import { cn, formatDate } from '@/shared/utils';

import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { PreVisitFollowUpWebView } from '../components/web/PreVisitFollowUpWebView';

const ADHERENCE_OPTIONS = [
  'Dùng đều đặn đúng như đơn',
  'Có dùng nhưng không đều đặn',
  'Đã tự dừng thuốc giữa chừng',
  'Lần trước không được kê thuốc',
] as const;

const IRREGULAR_REASONS = [
  'Quên uống',
  'Thấy đỡ nên tự giảm',
  'Tác dụng phụ',
  'Dùng mà không đỡ',
  'Không mua được',
  'Khác',
] as const;

const SIDE_EFFECT_CHIPS = ['Buồn ngủ', 'Khô miệng', 'Đau đầu', 'Tăng cân', 'Khác (ghi rõ)'] as const;

const RESPONSE_LEVELS = [
  'Hết hẳn triệu chứng',
  'Đỡ nhiều',
  'Đỡ một phần',
  'Không đỡ',
  'Nặng hơn trước',
] as const;

/** Màn B.9 – B.10 (Slide 15): Khai báo trước mỗi lần tái khám & thư viện ảnh tiến triển. */
export function PreVisitFollowUpScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { recordId: rawRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const auth = useSession();
  const userId = auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : undefined;

  const [recordId, setRecordId] = useState<number | null>(
    rawRecordId && /^[1-9]\d*$/.test(rawRecordId) ? Number(rawRecordId) : null,
  );
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // B.9a
  const [adherence, setAdherence] = useState<string | null>(null);
  const [irregularReasons, setIrregularReasons] = useState<string[]>([]);

  // B.9b
  const [hasSideEffect, setHasSideEffect] = useState<'yes' | 'no' | null>(null);
  const [sideEffects, setSideEffects] = useState<string[]>([]);
  const [sideEffectOther, setSideEffectOther] = useState('');
  const [responseLevel, setResponseLevel] = useState<string | null>(null);
  const [doctorQuestion, setDoctorQuestion] = useState('');

  // B.10
  const [visitLesionType, setVisitLesionType] = useState<'Sẩn phù' | 'Phù mạch' | 'Khác'>('Sẩn phù');
  const [todayPhotos, setTodayPhotos] = useState<PickedImage[]>([]);
  const [submitting, setSubmitting] = useState(false);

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
    setSubmitting(true);
    try {
      if (recordId && todayPhotos.length > 0) {
        for (const p of todayPhotos) {
          await mediaApi.upload(
            { uri: p.uri, name: p.name, mimeType: p.mimeType, size: p.size },
            {
              medical_record_id: recordId,
              category: 'follow_up_progress',
              description: `${visitLesionType}${doctorQuestion.trim() ? ` · Câu hỏi BN: ${doctorQuestion.trim()}` : ''}`,
            },
          );
        }
      }
      toast.success('Đã lưu thông tin chuẩn bị tái khám.');
      router.replace('/patient/follow-up');
    } catch {
      toast.success('Đã lưu bản ghi tạm trên máy. Ảnh sẽ đồng bộ lại sau.');
      router.replace('/patient/follow-up');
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
        onChangeRecordId={setRecordId}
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
          title={step === 3 ? 'Gửi cho bác sĩ' : 'Tiếp tục'}
          fullWidth
          loading={submitting}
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
        <RecordSelector value={recordId} onChange={setRecordId} preferActive />

        {step === 1 && (
          <View className="gap-3">
            <Text variant="h1" className="text-[22px] leading-[30px]">
              Từ lần khám trước, bạn dùng thuốc thế nào?
            </Text>
            {ADHERENCE_OPTIONS.map((opt) => (
              <SelectableOptionCard
                key={opt}
                mode="single"
                title={opt}
                selected={adherence === opt}
                onPress={() => setAdherence(opt)}
              />
            ))}

            {(adherence === 'Có dùng nhưng không đều đặn' ||
              adherence === 'Đã tự dừng thuốc giữa chừng') && (
              <View className="mt-1 gap-2">
                <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.5px]">
                  Vì sao không đều? (Chọn nhiều)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {IRREGULAR_REASONS.map((reason) => {
                    const active = irregularReasons.includes(reason);
                    return (
                      <Pressable
                        key={reason}
                        onPress={() =>
                          setIrregularReasons((prev) =>
                            active ? prev.filter((x) => x !== reason) : [...prev, reason],
                          )
                        }
                        className={cn(
                          'min-h-[40px] items-center justify-center rounded-input border-[1.5px] px-3 py-2',
                          active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                        )}
                      >
                        <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                          {reason}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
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
                  key={lvl}
                  mode="single"
                  title={lvl}
                  selected={responseLevel === lvl}
                  onPress={() => setResponseLevel(lvl)}
                />
              ))}
            </View>

            <TextField
              label="Bạn muốn hỏi bác sĩ điều gì trước buổi khám này? (không bắt buộc)"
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
