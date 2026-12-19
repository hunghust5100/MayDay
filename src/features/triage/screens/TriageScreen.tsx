import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { resolvePostTriageRoute, SelectableOptionCard } from '@/features/patient-intake';
import { useLayoutMode } from '@/shared/hooks';
import {
  Badge,
  Button,
  Card,
  ContentModal,
  Divider,
  Icon,
  ProgressBar,
  Screen,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { TriageWebView } from '../components/web/TriageWebView';
import {
  useRecordEmergencyCall,
  useSubmitTriage,
  useTriageConfig,
  useTriageHistory,
} from '../hooks/useTriage';
import type { TriageQuestion, TriageScreening } from '../types';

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

function createClientSessionId() {
  return `triage-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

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
  const emergencyPhone =
    riskResult?.recommended_emergency_phone ||
    riskResult?.emergency_phone_number ||
    cfg?.default_emergency_phone ||
    '115';

  const proceedAfterSafe = async () => {
    if (isSignedIn) {
      toast.success('Không ghi nhận dấu hiệu nguy hiểm.');
      router.push('/patient/intake/classify');
      return;
    }
    const nextRoute = await resolvePostTriageRoute();
    router.push(nextRoute);
  };

  const submitWithAnswers = (forcedSafe = false) => {
    if (submitMutation.isPending) return;
    const now = new Date().toISOString();
    const payload = {
      application_session_id: createClientSessionId(),
      questionnaire_version: cfg?.questionnaire_version ?? 'APP_GD1_V1',
      has_breathing_difficulty: forcedSafe ? false : Boolean(answers.has_breathing_difficulty),
      has_dizziness_or_chest_tightness: forcedSafe
        ? false
        : Boolean(answers.has_dizziness_or_chest_tightness),
      has_lip_tongue_or_throat_swelling: forcedSafe
        ? false
        : Boolean(answers.has_lip_tongue_or_throat_swelling),
      has_abdominal_pain_or_persistent_vomiting: forcedSafe
        ? false
        : Boolean(answers.has_abdominal_pain_or_persistent_vomiting),
      started_at: now,
      completed_at: now,
    };

    submitMutation.mutate(payload, {
      onSuccess: (res) => {
        if (res.has_anaphylaxis_risk) {
          setRiskResult(res);
          setPopupOpen(true);
          return;
        }
        void proceedAfterSafe();
      },
      onError: (e) => {
        // Nếu người dùng đã tick dấu hiệu nguy hiểm mà rớt mạng -> vẫn chặn luồng an toàn theo lâm sàng.
        const anyPositive =
          !forcedSafe &&
          (payload.has_breathing_difficulty ||
            payload.has_dizziness_or_chest_tightness ||
            payload.has_lip_tongue_or_throat_swelling ||
            payload.has_abdominal_pain_or_persistent_vomiting);
        if (anyPositive) {
          setRiskResult({
            screening_id: 0,
            application_session_id: payload.application_session_id,
            patient_id: patientId ?? 0,
            has_breathing_difficulty: payload.has_breathing_difficulty,
            has_dizziness_or_chest_tightness: payload.has_dizziness_or_chest_tightness,
            has_lip_tongue_or_throat_swelling: payload.has_lip_tongue_or_throat_swelling,
            has_abdominal_pain_or_persistent_vomiting:
              payload.has_abdominal_pain_or_persistent_vomiting,
            has_anaphylaxis_risk: true,
            recommended_emergency_phone: cfg?.default_emergency_phone || '115',
          });
          setPopupOpen(true);
          return;
        }
        toast.error(getErrorMessage(e));
      },
    });
  };

  /** Ghi log emergency-call khi người dùng chủ động nhấn "Gọi 115" trên Desktop Web. */
  const recordWebEmergencyCall = () => {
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
        submitting={submitMutation.isPending}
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
          setAnswers((prev) => ({
            ...prev,
            [fieldKey]: !prev[fieldKey],
          }))
        }
        onSubmit={() => submitWithAnswers(false)}
        onSubmitSafe={() => {
          setAnswers({});
          submitWithAnswers(true);
        }}
        onOpenEmergencyView={() => {
          setPopupOpen(false);
          setEmergencyViewOpen(true);
        }}
        onAckSupport={() => {
          setPopupOpen(false);
          setEmergencyViewOpen(false);
          setSupportAckOpen(true);
        }}
        onWebEmergencyCall={recordWebEmergencyCall}
        onSendLocationHint={() =>
          toast.info(
            `Vui lòng bật GPS trên điện thoại và đọc rõ địa chỉ hiện tại cho tổng đài ${emergencyPhone}.`,
          )
        }
        onNavigateSignIn={async () => {
          const target = await resolvePostTriageRoute();
          router.push(target === '/(auth)/identify' ? '/(auth)/identify' : '/(auth)/login');
        }}
        onNavigateHome={() => router.navigate('/patient')}
      />
    );
  }

  /** Màn 0.3: Chỉ khi người dùng chủ động nhấn "Gọi 115" mới bật dialer và ghi log. */
  const triggerPhoneDialer = () => {
    if (riskResult?.application_session_id && riskResult.screening_id > 0) {
      callMutation.mutate({
        sessionId: riskResult.application_session_id,
        phoneNumber: emergencyPhone,
      });
    }
    const telUrl = `tel:${emergencyPhone}`;
    if (Platform.OS === 'web') {
      toast.info(`Gọi khẩn cấp: ${emergencyPhone}. Mở trình quay số trên điện thoại để gọi ngay.`);
      void Linking.openURL(telUrl).catch(() => {});
      return;
    }
    void Linking.openURL(telUrl).catch(() => {
      toast.error(`Không mở được trình gọi điện. Vui lòng quay số ${emergencyPhone} trực tiếp.`);
    });
  };

  /** Màn 0.3 — Hướng dẫn sơ cứu + Nút Gọi 115 (chưa tự gọi khi vừa mở màn). */
  if (emergencyViewOpen) {
    return (
      <View className="flex-1 bg-danger">
        <SafeAreaView className="flex-1 justify-between px-5 py-6">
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
              onPress={triggerPhoneDialer}
              className="min-h-[56px] flex-row items-center justify-center gap-2.5 rounded-btn bg-surface px-5 py-3.5 active:opacity-85"
            >
              <Icon as={PhoneCall} size={22} color="danger" />
              <Text weight="extrabold" tone="danger" className="text-[17px]">
                {`Gọi ${emergencyPhone}`}
              </Text>
            </Pressable>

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
                Gửi vị trí cho tổng đài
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
        </SafeAreaView>
      </View>
    );
  }

  return (
    <Screen
      footer={
        <View className="gap-2.5">
          <Button
            title="Xác nhận"
            fullWidth
            variant={selectedCount > 0 ? 'danger' : 'primary'}
            loading={submitMutation.isPending}
            onPress={() => submitWithAnswers(false)}
          />
          <Button
            title="Tôi không có dấu hiệu nào"
            fullWidth
            variant="ghost"
            disabled={submitMutation.isPending}
            onPress={() => {
              setAnswers({});
              submitWithAnswers(true);
            }}
          />
          {!isSignedIn && (
            <Pressable
              accessibilityRole="button"
              onPress={async () => {
                const target = await resolvePostTriageRoute();
                router.push(target === '/(auth)/identify' ? '/(auth)/identify' : '/(auth)/login');
              }}
              className="items-center py-1 active:opacity-75"
            >
              <Text variant="caption" weight="semibold" tone="primary">
                Tôi đã có tài khoản
              </Text>
            </Pressable>
          )}
        </View>
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-2">
          <ProgressBar value={0.25} tone="primary" />
          <View className="flex-row items-center justify-between gap-2 pt-1">
            <Badge label="KIỂM TRA NHANH" tone="danger" dot={false} />
            <Badge label="Mục tiêu < 30 giây" tone="neutral" dot={false} />
          </View>
        </View>

        <View className="gap-1.5">
          <Text variant="h1" className="text-[24px] leading-[32px]">
            Bạn có đang gặp phải tình trạng nào sau đây không?
          </Text>
          <Text tone="muted" className="text-[15px] leading-[22px]">
            Chọn tất cả nếu có. Nếu không có dấu hiệu nào, bấm “Tôi không có dấu hiệu nào”.
          </Text>
        </View>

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

        {configQuery.isLoading && !cfg ? (
          <Spinner className="my-6" />
        ) : (
          <View className="gap-3">
            {questions.map((q) => (
              <SelectableOptionCard
                key={q.field_key}
                mode="multi"
                tone="danger"
                title={q.label}
                description={q.description}
                selected={Boolean(answers[q.field_key])}
                onPress={() =>
                  setAnswers((prev) => ({
                    ...prev,
                    [q.field_key]: !prev[q.field_key],
                  }))
                }
              />
            ))}
          </View>
        )}

        {isSignedIn && (historyQuery.data?.length ?? 0) > 0 && (
          <Card padding="md" className="mt-2 gap-2">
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
              Bạn có muốn xem hướng dẫn sơ cứu và gọi cấp cứu ngay bây giờ không?
            </Text>
          </View>

          <View className="gap-2.5">
            <Button
              title={`GỌI CẤP CỨU ${emergencyPhone}`}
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
