import { useRouter } from 'expo-router';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  HeartPulse,
  MapPin,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Wind,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { initialTriage } from '@/core/storage';
import { resolvePostTriageRoute } from '@/features/patient-intake';
import { APP_NAME } from '@/shared/constants';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ContentModal,
  Divider,
  Icon,
  Screen,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { cn, formatDateTime } from '@/shared/utils';

import { TriageWebView } from '../components/web/TriageWebView';
import {
  useRecordEmergencyCall,
  useSubmitTriage,
  useTriageConfig,
  useTriageHistory,
} from '../hooks/useTriage';
import type { TriageQuestion, TriageScreening } from '../types';
import { cleanQuestionDescription } from '../utils/description';

const FALLBACK_QUESTIONS: readonly TriageQuestion[] = [
  {
    field_key: 'has_breathing_difficulty',
    label: 'Khó thở, thở khò khè hoặc cảm giác nghẹn họng',
  },
  {
    field_key: 'has_dizziness_or_chest_tightness',
    label: 'Chóng mặt, xây xẩm mặt mày, tức ngực hoặc cảm thấy sắp ngất',
  },
  {
    field_key: 'has_lip_tongue_or_throat_swelling',
    label: 'Sưng nề nhanh ở môi, lưỡi hoặc cổ họng',
  },
  {
    field_key: 'has_abdominal_pain_or_persistent_vomiting',
    label: 'Đau bụng quặn hoặc nôn mửa liên tục',
  },
];

const QUESTION_META: Record<string, { icon: LucideIcon; tag: string }> = {
  has_breathing_difficulty: { icon: Wind, tag: 'Hô hấp' },
  has_dizziness_or_chest_tightness: { icon: Activity, tag: 'Tuần hoàn' },
  has_lip_tongue_or_throat_swelling: { icon: AlertCircle, tag: 'Phù nề đường thở' },
  has_abdominal_pain_or_persistent_vomiting: { icon: Stethoscope, tag: 'Tiêu hóa' },
};

export function TriageScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const auth = useSession();
  const isSignedIn = auth.status === 'signedIn';
  const patientId = isSignedIn ? (auth.user.person_id ?? auth.user.user_id) : undefined;

  const configQuery = useTriageConfig();
  const historyQuery = useTriageHistory(patientId);
  const submitMutation = useSubmitTriage();
  const callMutation = useRecordEmergencyCall();

  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [riskResult, setRiskResult] = useState<TriageScreening | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [emergencyViewOpen, setEmergencyViewOpen] = useState(false);
  const [supportAckOpen, setSupportAckOpen] = useState(false);

  const cfg = configQuery.data;
  const questions = cfg?.questions?.length ? cfg.questions : FALLBACK_QUESTIONS;
  const selectedCount = questions.filter((q) => Boolean(answers[q.field_key])).length;
  const emergencyPhone = cfg?.default_emergency_phone?.trim() || '115';

  const proceedAfterSafe = async () => {
    await initialTriage.markSeen();
    if (isSignedIn) {
      toast.success('Không ghi nhận dấu hiệu nguy hiểm.');
    }
    const nextRoute = await resolvePostTriageRoute();
    router.push(nextRoute);
  };

  const skipToLogin = async () => {
    await initialTriage.markSeen();
    router.replace('/login');
  };

  const submitWithAnswers = () => {
    if (submitMutation.isPending) return;
    const now = new Date().toISOString();
    const payload = {
      // Server cấp UUID. Khi không có nguy cơ, API yêu cầu bỏ hẳn trường xác nhận.
      ...(selectedCount > 0 ? { confirmed_emergency_call: false } : {}),
      questionnaire_version: cfg?.questionnaire_version ?? 'APP_GD1_V1',
      has_breathing_difficulty: Boolean(answers.has_breathing_difficulty),
      has_dizziness_or_chest_tightness: Boolean(answers.has_dizziness_or_chest_tightness),
      has_lip_tongue_or_throat_swelling: Boolean(answers.has_lip_tongue_or_throat_swelling),
      has_abdominal_pain_or_persistent_vomiting: Boolean(answers.has_abdominal_pain_or_persistent_vomiting),
      started_at: now,
      completed_at: now,
    };

    submitMutation.mutate(payload, {
      onSuccess: (res) => {
        if (selectedCount > 0 || res.has_anaphylaxis_risk) {
          setRiskResult(res);
          setPopupOpen(true);
          return;
        }
        void proceedAfterSafe();
      },
      onError: (e) => {
        // Nếu người dùng đã tick dấu hiệu nguy hiểm mà rớt mạng -> vẫn chặn luồng an toàn theo lâm sàng.
        if (selectedCount > 0) {
          setRiskResult(null);
          setPopupOpen(true);
          return;
        }
        toast.error(getErrorMessage(e));
      },
    });
  };

  const triggerPhoneDialer = () => {
    void Linking.openURL(`tel:${emergencyPhone}`).catch(() => {
      toast.error('Không mở được trình gọi điện. Vui lòng quay số 115 trực tiếp.');
    });
    if (riskResult?.application_session_id && riskResult.screening_id > 0) {
      callMutation.mutate({
        sessionId: riskResult.application_session_id,
        phoneNumber: emergencyPhone,
      });
    }
  };

  if (isDesktopWeb) {
    return (
      <TriageWebView
        isSignedIn={isSignedIn}
        questions={questions}
        answers={answers}
        selectedCount={selectedCount}
        configLoading={configQuery.isLoading}
        submitting={submitMutation.isPending || configQuery.isLoading}
        emergencyPhone={emergencyPhone}
        warningMessage={
          cfg?.emergency_warning_message ??
          'Đến ngay cơ sở y tế gần nhất hoặc dùng Adrenalin nếu có sẵn. Không tiếp tục khai báo trong app.'
        }
        popupOpen={popupOpen}
        emergencyViewOpen={emergencyViewOpen}
        supportAckOpen={supportAckOpen}
        history={historyQuery.data ?? []}
        onToggleAnswer={(fieldKey) =>
          !submitMutation.isPending && setAnswers((prev) => ({
            ...prev,
            [fieldKey]: !prev[fieldKey],
          }))
        }
        onSubmit={submitWithAnswers}
        onOpenEmergencyView={() => {
          setPopupOpen(false);
          setEmergencyViewOpen(true);
        }}
        onAckSupport={() => {
          setPopupOpen(false);
          setEmergencyViewOpen(false);
          setSupportAckOpen(true);
        }}
        onWebEmergencyCall={triggerPhoneDialer}
        onSendLocationHint={() =>
          toast.info(
            `Vui lòng bật GPS trên điện thoại và đọc rõ địa chỉ hiện tại cho tổng đài ${emergencyPhone}.`,
          )
        }
        onNavigateHome={() => router.navigate('/patient')}
      />
    );
  }

  /** Màn 0.3 — Hướng dẫn sơ cứu + Nút Gọi 115 (chưa tự gọi khi vừa mở màn). */
  if (emergencyViewOpen) {
    return (
      <View className="flex-1 bg-danger">
        <SafeAreaView className="flex-1">
          <ScrollView contentContainerClassName="grow justify-between gap-4 px-5 py-4">
            <View className="gap-4 pt-4">
              <View className="self-center rounded-full bg-white/15 px-4 py-1.5">
                <Text variant="tiny" weight="bold" tone="inverse" className="uppercase tracking-[1px]">
                  Khẩn cấp · Phản vệ
                </Text>
              </View>
              <View className="items-center gap-2 pt-2">
                <Text variant="tiny" weight="bold" tone="inverse" className="uppercase opacity-85">
                  Đường dây cấp cứu
                </Text>
                <Text
                  tone="inverse"
                  weight="extrabold"
                  className="text-[52px] leading-[58px] tracking-[2px]"
                >
                  {emergencyPhone}
                </Text>
                <Text tone="inverse" align="center" className="mt-1 text-[16px] leading-[24px] opacity-95">
                  Cấp cứu ngoại viện. Giữ điện thoại và nói rõ triệu chứng sưng nề, khó thở.
                </Text>
              </View>
            </View>

            <View className="gap-3">
              <View className="gap-2 rounded-card border border-white/25 bg-white/15 p-4">
                <Text variant="label" tone="inverse">
                  Hướng dẫn sơ cứu trong lúc chờ:
                </Text>
                <Text tone="inverse" className="text-[15px] leading-[22px]">
                  • Nằm đầu thấp, kê cao chân, không đứng lên đột ngột.
                </Text>
                <Text tone="inverse" className="text-[15px] leading-[22px]">
                  • Nếu có bút tiêm Adrenalin, tiêm ngay vào mặt ngoài giữa đùi.
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  toast.info(
                    `Vui lòng bật GPS trên máy và đọc rõ địa chỉ hiện tại cho tổng đài ${emergencyPhone}.`,
                  )
                }
                className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-btn border border-white/40 bg-white/10 px-4 py-3 active:opacity-80"
              >
                <Icon as={MapPin} size={18} color="on-primary" />
                <Text weight="semibold" tone="inverse" className="text-[15px]">
                  Cách báo vị trí cho tổng đài
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setEmergencyViewOpen(false);
                  setSupportAckOpen(true);
                }}
                className="min-h-[44px] items-center justify-center py-2 active:opacity-75"
              >
                <Text weight="semibold" tone="inverse" className="text-[15px] opacity-90">
                  Tôi đã có người hỗ trợ
                </Text>
              </Pressable>
            </View>
          </ScrollView>
          <View className="px-5 pb-4">
            <Pressable
              accessibilityRole="button"
              onPress={triggerPhoneDialer}
              className="min-h-[56px] flex-row items-center justify-center gap-2.5 rounded-btn bg-surface px-5 py-3.5 active:opacity-85"
            >
              <Icon as={PhoneCall} size={22} color="danger" />
              <Text weight="extrabold" tone="danger" className="text-[17px]">
                {`Gọi ${emergencyPhone}`}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <Screen
      header={
        isSignedIn ? (
          <AppHeader
            title="Sàng lọc Báo động đỏ"
            onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient'))}
          />
        ) : (
          <View className="flex-row items-center justify-between py-2.5">
            <View className="flex-row items-center gap-2">
              <View className="h-9 w-9 items-center justify-center rounded-input bg-primary">
                <Icon as={HeartPulse} size={20} color="on-primary" />
              </View>
              <Text variant="h3" tone="primary">
                {APP_NAME}
              </Text>
            </View>
            <View className="rounded-full bg-surface-2 px-3 py-1">
              <Text variant="tiny" weight="semibold" tone="muted">
                Kiểm tra nhanh · &lt; 30 giây
              </Text>
            </View>
          </View>
        )
      }
      footer={
        <View className="gap-2">
          {selectedCount > 0 && (
            <View className="flex-row items-center justify-center gap-1.5 rounded-input bg-danger-soft px-3 py-1.5">
              <Icon as={AlertTriangle} size={14} color="danger" />
              <Text variant="caption" weight="semibold" tone="danger">
                Đã chọn {selectedCount} dấu hiệu cần lưu ý khẩn cấp
              </Text>
            </View>
          )}
          <Button
            title={
              selectedCount > 0
                ? `Xác nhận ${selectedCount} dấu hiệu nguy hiểm`
                : 'Tôi không có dấu hiệu nào · Tiếp tục'
            }
            fullWidth
            variant={selectedCount > 0 ? 'danger' : 'primary'}
            leftIcon={selectedCount > 0 ? AlertTriangle : CheckCircle2}
            disabled={configQuery.isLoading}
            loading={submitMutation.isPending}
            onPress={submitWithAnswers}
          />
          {!isSignedIn && (
            <Pressable
              accessibilityRole="button"
              disabled={submitMutation.isPending}
              onPress={() => void skipToLogin()}
              className="min-h-[36px] items-center justify-center py-1 active:opacity-70"
            >
              <Text variant="caption" tone="muted">
                Đã có tài khoản?{' '}
                <Text variant="caption" weight="bold" tone="primary">
                  Đăng nhập ngay
                </Text>
              </Text>
            </Pressable>
          )}
        </View>
      }
    >
      <View className="gap-4 pb-6 pt-1">
        {/* Hero hướng dẫn chuẩn y khoa */}
        <Card padding="md" className="gap-3 border-border bg-surface">
          <View className="flex-row items-start gap-3">
            <View className="h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-danger-soft">
              <Icon as={ShieldAlert} size={22} color="danger" />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <Text variant="h2" className="text-[20px] leading-[27px]">
                Kiểm tra nhanh dấu hiệu khẩn cấp
              </Text>
              <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                Chọn nếu bạn đang gặp bất kỳ triệu chứng nào dưới đây. Nếu không có, nhấn tiếp tục ở bên dưới.
              </Text>
            </View>
          </View>
        </Card>

        {supportAckOpen && (
          <Card padding="md" className="gap-1.5 border-warning bg-warning-soft">
            <Text weight="bold" tone="warning">
              Vui lòng đi khám hoặc cấp cứu ngay
            </Text>
            <Text variant="caption" tone="muted">
              Khi có dấu hiệu nghi ngờ phản vệ, không tiếp tục tự khai báo trong ứng dụng. Hãy nhờ người hỗ trợ đưa đến cơ sở y tế gần nhất.
            </Text>
          </Card>
        )}

        {/* Danh sách 4 dấu hiệu — thẻ trắng sạch, chỉ đổi sang đỏ khi người dùng chọn */}
        {configQuery.isLoading && !cfg ? (
          <Spinner className="my-8" />
        ) : (
          <View className="gap-2.5">
            {questions.map((q) => {
              const selected = Boolean(answers[q.field_key]);
              const meta = QUESTION_META[q.field_key] ?? { icon: AlertTriangle, tag: 'Dấu hiệu đỏ' };
              const cleanDesc = cleanQuestionDescription(q.label, q.description);

              return (
                <Pressable
                  key={q.field_key}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  onPress={() =>
                    !submitMutation.isPending &&
                    setAnswers((prev) => ({
                      ...prev,
                      [q.field_key]: !prev[q.field_key],
                    }))
                  }
                  className={cn(
                    'flex-row items-center gap-3 rounded-card border px-3.5 py-3.5 active:opacity-85',
                    selected
                      ? 'border-danger bg-danger-soft'
                      : 'border-border bg-surface',
                  )}
                >
                  <View
                    className={cn(
                      'h-10 w-10 shrink-0 items-center justify-center rounded-tile',
                      selected ? 'bg-danger' : 'bg-surface-2',
                    )}
                  >
                    <Icon
                      as={meta.icon}
                      size={19}
                      color={selected ? 'on-primary' : 'muted'}
                    />
                  </View>

                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text
                      variant="tiny"
                      weight="semibold"
                      tone={selected ? 'danger' : 'subtle'}
                      className="uppercase tracking-[0.4px]"
                    >
                      {meta.tag}
                    </Text>
                    <Text
                      weight="semibold"
                      tone={selected ? 'danger' : 'default'}
                      className="text-[15px] leading-[21px]"
                    >
                      {q.label}
                    </Text>
                    {cleanDesc ? (
                      <Text variant="caption" tone="muted" className="mt-0.5 text-[13px] leading-[18px]">
                        {cleanDesc}
                      </Text>
                    ) : null}
                  </View>

                  <View
                    className={cn(
                      'h-6 w-6 shrink-0 items-center justify-center rounded-md border-[1.5px]',
                      selected
                        ? 'border-danger bg-danger'
                        : 'border-border bg-surface',
                    )}
                  >
                    {selected && <Icon as={Check} size={14} color="on-primary" />}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {isSignedIn && (historyQuery.data?.length ?? 0) > 0 && (
          <Card padding="md" className="mt-1 gap-2">
            <View className="flex-row items-center gap-2">
              <Icon as={ShieldCheck} size={18} color="primary" />
              <Text variant="h3">Lịch sử sàng lọc gần đây</Text>
            </View>
            {historyQuery.data!.slice(0, 3).map((item, idx) => (
              <View key={item.screening_id} className="gap-1">
                {idx > 0 && <Divider className="my-1" />}
                <View className="flex-row items-center justify-between gap-2">
                  <Badge
                    label={item.has_anaphylaxis_risk ? 'Nguy cơ phản vệ' : 'An toàn'}
                    tone={item.has_anaphylaxis_risk ? 'danger' : 'success'}
                  />
                  {item.completed_at ? (
                    <Text variant="caption" tone="muted">
                      {formatDateTime(item.completed_at)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        )}
      </View>

      {/* Màn 0.2: Popup chặn luồng khi có >= 1 dấu hiệu dương tính */}
      <ContentModal
        visible={popupOpen}
        title="Cảnh báo nguy cơ phản vệ"
        onClose={() => {}}
      >
        <View className="gap-4 pb-2">
          <View className="items-center gap-2 rounded-card bg-danger-soft p-4">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-danger">
              <Icon as={AlertTriangle} size={24} color="on-primary" />
            </View>
            <Text variant="h2" tone="danger" align="center">
              NGUY CƠ PHẢN VỆ
            </Text>
            <Text align="center" className="text-[15px] leading-[22px]">
              {cfg?.emergency_warning_message ??
                'Đến ngay cơ sở y tế gần nhất hoặc dùng Adrenalin nếu có sẵn. Không tiếp tục khai báo trong app.'}
            </Text>
          </View>

          <View className="rounded-input bg-surface-2 px-4 py-3">
            <Text align="center" weight="semibold" className="text-[15px]">
              Bạn có thể mở trình gọi điện ở bước tiếp theo.
            </Text>
          </View>

          <View className="gap-2.5">
            <Button
              title="Xem hướng dẫn cấp cứu"
              variant="danger"
              leftIcon={PhoneCall}
              fullWidth
              onPress={() => {
                setPopupOpen(false);
                setEmergencyViewOpen(true);
              }}
            />
            <Button
              title="Tôi đã có người hỗ trợ"
              variant="outline"
              fullWidth
              leftIcon={CheckCircle2}
              onPress={() => {
                setPopupOpen(false);
                setSupportAckOpen(true);
              }}
            />
          </View>
        </View>
      </ContentModal>
    </Screen>
  );
}
