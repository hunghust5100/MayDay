import { useRouter } from 'expo-router';
import { AlertTriangle, CheckCircle2, PhoneCall, ShieldAlert } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useSession } from '@/core/auth';
import { SwitchField } from '@/shared/form';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  Screen,
  SectionHeader,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import {
  useRecordEmergencyCall,
  useSubmitTriage,
  useTriageConfig,
  useTriageHistory,
} from '../hooks/useTriage';
import type { TriageScreening } from '../types';

export function TriageScreen() {
  const router = useRouter();
  const auth = useSession();
  const patientId =
    auth.status === 'signedIn' ? (auth.user.person_id ?? auth.user.user_id) : undefined;

  const configQuery = useTriageConfig();
  const historyQuery = useTriageHistory(patientId);
  const submitMutation = useSubmitTriage();
  const callMutation = useRecordEmergencyCall();

  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [latestResult, setLatestResult] = useState<TriageScreening | null>(null);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/patient'));

  const handleSubmit = () => {
    const cfg = configQuery.data;
    const now = new Date().toISOString();
    submitMutation.mutate(
      {
        questionnaire_version: cfg?.questionnaire_version ?? 'APP_GD1_V1',
        has_breathing_difficulty: Boolean(answers.has_breathing_difficulty),
        has_dizziness_or_chest_tightness: Boolean(answers.has_dizziness_or_chest_tightness),
        has_lip_tongue_or_throat_swelling: Boolean(answers.has_lip_tongue_or_throat_swelling),
        has_abdominal_pain_or_persistent_vomiting: Boolean(
          answers.has_abdominal_pain_or_persistent_vomiting,
        ),
        started_at: now,
        completed_at: now,
      },
      {
        onSuccess: (res) => {
          setLatestResult(res);
          if (!res.has_anaphylaxis_risk) {
            toast.success('Đã hoàn tất sàng lọc: an toàn.');
          }
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const handleEmergencyCall = (screening: TriageScreening) => {
    const phone =
      screening.recommended_emergency_phone ||
      screening.emergency_phone_number ||
      configQuery.data?.default_emergency_phone ||
      '115';
    if (screening.application_session_id) {
      callMutation.mutate(screening.application_session_id);
    }
    void Linking.openURL(`tel:${phone}`);
  };

  const cfg = configQuery.data;

  return (
    <Screen header={<AppHeader title="Sàng lọc cấp cứu" onBack={onBack} />}>
      <View className="gap-4 pb-8">
        {latestResult && (
          latestResult.has_anaphylaxis_risk ? (
            <Card padding="lg" className="gap-3 border-danger bg-danger-soft">
              <View className="flex-row items-center gap-2">
                <Icon as={AlertTriangle} size={22} color="danger" />
                <Text variant="h3" tone="danger" className="flex-1">
                  Cảnh báo nguy cơ phản vệ!
                </Text>
              </View>
              <Text tone="danger">
                {cfg?.emergency_warning_message ??
                  'Có dấu hiệu cảnh báo đỏ. Vui lòng gọi cấp cứu 115 hoặc đến cơ sở y tế gần nhất ngay lập tức.'}
              </Text>
              <Button
                title={`Gọi cấp cứu (${latestResult.recommended_emergency_phone ?? cfg?.default_emergency_phone ?? '115'})`}
                variant="danger"
                leftIcon={PhoneCall}
                loading={callMutation.isPending}
                onPress={() => handleEmergencyCall(latestResult)}
              />
            </Card>
          ) : (
            <Card padding="lg" className="gap-2 border-success/40 bg-success-soft">
              <View className="flex-row items-center gap-2">
                <Icon as={CheckCircle2} size={20} color="success" />
                <Text variant="h3" tone="success">
                  Không ghi nhận dấu hiệu nguy hiểm
                </Text>
              </View>
              <Text variant="caption" tone="muted">
                Bạn có thể tiếp tục theo dõi tại nhà hoặc khai báo bệnh án định kỳ.
              </Text>
            </Card>
          )
        )}

        <Card padding="lg" className="gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={ShieldAlert} size={20} color="danger" />
            <Text variant="h3" className="flex-1">
              Kiểm tra 4 dấu hiệu cảnh báo đỏ
            </Text>
          </View>
          <Text variant="caption" tone="muted">
            Bật công tắc cho bất kỳ triệu chứng nào bạn đang gặp phải ngay lúc này.
          </Text>

          {configQuery.isLoading ? (
            <Spinner />
          ) : configQuery.isError || !cfg ? (
            <ErrorState
              description={configQuery.error ? getErrorMessage(configQuery.error) : 'Không tải được bộ câu hỏi.'}
              onRetry={() => void configQuery.refetch()}
            />
          ) : (
            <View className="gap-1">
              {cfg.questions.map((q, idx) => (
                <View key={q.field_key}>
                  {idx > 0 && <Divider />}
                  <SwitchField
                    label={q.label}
                    description={q.description}
                    value={Boolean(answers[q.field_key])}
                    onChange={(next) => setAnswers((prev) => ({ ...prev, [q.field_key]: next }))}
                  />
                </View>
              ))}
              <Button
                title="Đánh giá nguy cơ ngay"
                fullWidth
                className="mt-3"
                loading={submitMutation.isPending}
                onPress={handleSubmit}
              />
            </View>
          )}
        </Card>

        <SectionHeader title="Lịch sử sàng lọc" className="mb-0 mt-1" />
        {historyQuery.isLoading ? (
          <Spinner />
        ) : historyQuery.isError ? (
          <ErrorState
            description={getErrorMessage(historyQuery.error)}
            onRetry={() => void historyQuery.refetch()}
          />
        ) : (historyQuery.data?.length ?? 0) === 0 ? (
          <Card>
            <Text tone="muted" align="center">
              Chưa có lượt sàng lọc nào trước đây.
            </Text>
          </Card>
        ) : (
          <Card className="gap-2">
            {historyQuery.data!.map((item, idx) => (
              <View key={item.screening_id} className="gap-1">
                {idx > 0 && <Divider className="mb-2" />}
                <View className="flex-row items-center justify-between gap-2">
                  <Badge
                    label={item.has_anaphylaxis_risk ? 'Nguy cơ phản vệ' : 'An toàn'}
                    tone={item.has_anaphylaxis_risk ? 'danger' : 'success'}
                  />
                  {item.completed_at && (
                    <Text variant="caption" tone="muted">
                      {formatDateTime(item.completed_at)}
                    </Text>
                  )}
                </View>
                {item.routing_result && (
                  <Text variant="caption" tone="muted">
                    Điều hướng: {item.routing_result}
                  </Text>
                )}
              </View>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
