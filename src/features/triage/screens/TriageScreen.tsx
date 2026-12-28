import { useRouter } from 'expo-router';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  MapPin,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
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
  BottomSheet,
  BrandLogo,
  Button,
  Card,
  Divider,
  ErrorState,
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
import type { TriageScreening } from '../types';
import { cleanQuestionDescription } from '../utils/description';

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

  // Slide 1 (Màn chào) chỉ hiển thị khi chưa đăng nhập trên Mobile; khi đã đăng nhập vào thẳng 0.1.
  const [showWelcome, setShowWelcome] = useState(!isSignedIn);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [riskResult, setRiskResult] = useState<TriageScreening | null>(null);
  const [popupOpen, setPopupOpen] = useState(false);
  const [emergencyViewOpen, setEmergencyViewOpen] = useState(false);
  const [supportAckOpen, setSupportAckOpen] = useState(false);

  const cfg = configQuery.data;
  const questions = cfg?.questions ?? [];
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

  const handleAlreadyHaveAccount = async () => {
    const nextRoute = await resolvePostTriageRoute();
    router.push(nextRoute);
  };

  const submitAnswers = (forceAllFalse = false) => {
    if (submitMutation.isPending) return;
    const effective = forceAllFalse ? {} : answers;
    const effectiveCount = forceAllFalse
      ? 0
      : questions.filter((q) => Boolean(effective[q.field_key])).length;

    const now = new Date().toISOString();
    const payload = {
      ...(effectiveCount > 0 ? { confirmed_emergency_call: false } : {}),
      questionnaire_version: cfg?.questionnaire_version ?? 'APP_GD1_V1',
      has_breathing_difficulty: Boolean(effective.has_breathing_difficulty),
      has_dizziness_or_chest_tightness: Boolean(effective.has_dizziness_or_chest_tightness),
      has_lip_tongue_or_throat_swelling: Boolean(effective.has_lip_tongue_or_throat_swelling),
      has_abdominal_pain_or_persistent_vomiting: Boolean(effective.has_abdominal_pain_or_persistent_vomiting),
      started_at: now,
      completed_at: now,
    };

    submitMutation.mutate(payload, {
      onSuccess: (res) => {
        if (effectiveCount > 0 || res.has_anaphylaxis_risk) {
          setRiskResult(res);
          setPopupOpen(true);
          return;
        }
        void proceedAfterSafe();
      },
      onError: (e) => {
        if (effectiveCount > 0) {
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
      toast.error(`Không mở được trình gọi điện. Vui lòng quay số ${emergencyPhone} trực tiếp.`);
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
        configError={configQuery.isError}
        configErrorMessage={configQuery.error ? getErrorMessage(configQuery.error) : undefined}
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
        onRetryConfig={() => void configQuery.refetch()}
        onToggleAnswer={(fieldKey) =>
          !submitMutation.isPending &&
          setAnswers((prev) => ({
            ...prev,
            [fieldKey]: !prev[fieldKey],
          }))
        }
        onSubmit={() => submitAnswers(false)}
        onSubmitSafe={() => submitAnswers(true)}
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
        onGoToLogin={() => router.replace('/login')}
      />
    );
  }

  /** Màn 0.3 (Slide 3 phải) — Hướng dẫn sơ cứu + Nút Gọi 115 (chỉ bật trình gọi khi người dùng bấm nút). */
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
                  Trong lúc chờ cấp cứu:
                </Text>
                <Text tone="inverse" className="text-[15px] leading-[22px]">
                  • Nằm đầu thấp, kê cao chân, không đứng lên đột ngột.
                </Text>
                <Text tone="inverse" className="text-[15px] leading-[22px]">
                  • Nếu có bút Adrenalin, tiêm mặt ngoài giữa đùi.
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  toast.info(
                    `Bật GPS trên máy và đọc rõ địa chỉ hiện tại cho tổng đài ${emergencyPhone}.`,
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

  /** Màn Chào (Slide 1) — chỉ hiển thị khi chưa đăng nhập trên Mobile. */
  if (!isSignedIn && showWelcome) {
    return (
      <Screen
        footer={
          <View className="gap-2.5">
            <Button
              title="Kiểm tra dấu hiệu nguy hiểm"
              variant="danger"
              leftIcon={ShieldAlert}
              fullWidth
              onPress={() => setShowWelcome(false)}
            />
            <Button
              title="Tôi đã có tài khoản"
              variant="outline"
              fullWidth
              onPress={() => void handleAlreadyHaveAccount()}
            />
          </View>
        }
      >
        <View className="grow items-center justify-center gap-5 py-10">
          <BrandLogo size={82} variant="filled" />
          <View className="items-center gap-2 px-2">
            <Text variant="tiny" weight="bold" tone="primary" className="uppercase tracking-[1px]">
              {APP_NAME}
            </Text>
            <Text variant="h1" align="center" className="text-[26px] leading-[34px]">
              Mày đay & Phù mạch
            </Text>
            <Text tone="muted" align="center" className="max-w-[320px] text-[15px] leading-[23px]">
              Trước khi bắt đầu, hãy kiểm tra nhanh các dấu hiệu nguy hiểm. Mất khoảng 30 giây.
            </Text>
          </View>
        </View>
      </Screen>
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
            <View className="flex-row items-center gap-2.5">
              <BrandLogo size={36} variant="filled" />
              <Text variant="h3" tone="primary">
                {APP_NAME}
              </Text>
            </View>
            <View className="rounded-full bg-danger-soft px-3 py-1">
              <Text variant="tiny" weight="bold" tone="danger">
                Kiểm tra nhanh · 30s
              </Text>
            </View>
          </View>
        )
      }
      footer={
        <View className="gap-2">
          <Button
            title={selectedCount > 0 ? `Xác nhận (${selectedCount} dấu hiệu)` : 'Xác nhận'}
            fullWidth
            variant={selectedCount > 0 ? 'danger' : 'primary'}
            leftIcon={selectedCount > 0 ? AlertTriangle : undefined}
            disabled={configQuery.isLoading || questions.length === 0 || selectedCount === 0}
            loading={submitMutation.isPending && selectedCount > 0}
            onPress={() => submitAnswers(false)}
          />
          <Button
            title="Tôi không có dấu hiệu nào"
            fullWidth
            variant="ghost"
            disabled={configQuery.isLoading || questions.length === 0 || submitMutation.isPending}
            loading={submitMutation.isPending && selectedCount === 0}
            onPress={() => submitAnswers(true)}
          />
        </View>
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-1.5">
          <Text variant="h1" className="text-[23px] leading-[31px]">
            Bạn có đang gặp phải tình trạng nào sau đây không?
          </Text>
          <Text tone="muted" className="text-[15px] leading-[22px]">
            Chọn tất cả nếu có. Nếu không có dấu hiệu nào, bấm “Tôi không có dấu hiệu nào”.
          </Text>
        </View>

        {supportAckOpen && (
          <Card padding="md" className="gap-1.5 border-warning bg-warning-soft">
            <Text weight="bold" tone="warning">
              Không tiếp tục khai báo khi có dấu hiệu phản vệ
            </Text>
            <Text variant="caption" tone="muted">
              Hãy nhờ người hỗ trợ đưa đến cơ sở y tế gần nhất hoặc gọi {emergencyPhone}.
            </Text>
          </Card>
        )}

        {/* Màn 0.1 (Slide 3): 4 checkbox lớn, chữ to, không icon gây phân tâm — 100% tải động từ BE */}
        {configQuery.isLoading && !cfg ? (
          <Spinner className="my-8" />
        ) : configQuery.isError || questions.length === 0 ? (
          <View className="gap-3 py-4">
            <ErrorState
              title="Chưa tải được danh sách sàng lọc"
              description={
                configQuery.error
                  ? getErrorMessage(configQuery.error)
                  : 'Không thể kết nối máy chủ.'
              }
              onRetry={() => void configQuery.refetch()}
            />
            <Button
              title={`Gọi cấp cứu ${emergencyPhone} ngay`}
              variant="danger"
              leftIcon={PhoneCall}
              fullWidth
              onPress={() => setEmergencyViewOpen(true)}
            />
          </View>
        ) : (
          <View className="gap-3">
            {questions.map((q) => {
              const selected = Boolean(answers[q.field_key]);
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
                    'min-h-[60px] flex-row items-center gap-3.5 rounded-card border-[1.5px] px-4 py-4 active:opacity-85',
                    selected
                      ? 'border-danger bg-danger-soft'
                      : 'border-border bg-surface',
                  )}
                >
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

                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text
                      weight="semibold"
                      tone={selected ? 'danger' : 'default'}
                      className="text-[16px] leading-[23px]"
                    >
                      {q.label}
                    </Text>
                    {cleanDesc ? (
                      <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
                        {cleanDesc}
                      </Text>
                    ) : null}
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

      {/* Màn 0.2 (Slide 3 giữa): BottomSheet chặn luồng khi có >= 1 dấu hiệu dương tính */}
      <BottomSheet
        visible={popupOpen}
        title="Cảnh báo khẩn cấp"
        onClose={() => {}}
        footer={
          <View className="gap-2.5">
            <Button
              title={`Gọi cấp cứu ${emergencyPhone}`}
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
        }
      >
        <View className="gap-4 pb-2">
          <View className="items-center gap-2.5 rounded-card bg-danger-soft p-4">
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
              Bạn có muốn mở hướng dẫn sơ cứu và gọi cấp cứu ngay bây giờ không?
            </Text>
          </View>
        </View>
      </BottomSheet>
    </Screen>
  );
}
