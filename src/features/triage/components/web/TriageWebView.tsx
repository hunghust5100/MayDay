import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  LogIn,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';

import { APP_NAME } from '@/shared/constants';
import { shadowStyle } from '@/shared/theme';
import {
  BrandLogo,
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  ProgressBar,
  Spinner,
  Text,
  useDesktopShell,
  WebModal,
  WebPageHeader,
  WebStatusPill,
  toast,
} from '@/shared/ui';
import { cn, formatDateTime } from '@/shared/utils';

import type { TriageQuestion, TriageScreening } from '../../types';
import { cleanQuestionDescription } from '../../utils/description';

export type TriageWebViewProps = {
  isSignedIn: boolean;
  questions: readonly TriageQuestion[];
  answers: Record<string, boolean>;
  selectedCount: number;
  configLoading: boolean;
  configError?: boolean;
  configErrorMessage?: string;
  submitting: boolean;
  emergencyPhone: string;
  warningMessage: string;
  popupOpen: boolean;
  emergencyViewOpen: boolean;
  supportAckOpen: boolean;
  history: readonly TriageScreening[];
  onRetryConfig?: () => void;
  onToggleAnswer: (fieldKey: string) => void;
  onSubmit: () => void;
  onSubmitSafe: () => void;
  onOpenEmergencyView: () => void;
  onAckSupport: () => void;
  onWebEmergencyCall: () => void;
  onSendLocationHint: () => void;
  onNavigateHome: () => void;
  onGoToLogin?: () => void;
};

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback bên dưới
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Sàng lọc Báo động đỏ (Bước 0) trên Desktop Web:
 * - Màn 0.1: Thẻ trung tâm max-w-[780px], 4 dấu hiệu chữ to, không icon phân tâm
 * - Popup 0.2: WebModal cảnh báo NGUY CƠ PHẢN VỆ chặn luồng
 * - Màn 0.3: Bố cục 2 cột (Hướng dẫn sơ cứu + Khối gọi 115 kèm hộp thoại số lớn & sao chép số).
 */
export function TriageWebView({
  isSignedIn,
  questions,
  answers,
  selectedCount,
  configLoading,
  configError = false,
  configErrorMessage,
  submitting,
  emergencyPhone,
  warningMessage,
  popupOpen,
  emergencyViewOpen,
  supportAckOpen,
  history,
  onRetryConfig,
  onToggleAnswer,
  onSubmit,
  onSubmitSafe,
  onOpenEmergencyView,
  onAckSupport,
  onWebEmergencyCall,
  onSendLocationHint,
  onNavigateHome,
  onGoToLogin,
}: TriageWebViewProps) {
  const { isInDesktopShell } = useDesktopShell();
  const [callDialogOpen, setCallDialogOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const selectedQuestions = questions.filter((q) => Boolean(answers[q.field_key]));

  const handleOpenCallDialog = () => {
    setCopiedPhone(false);
    onWebEmergencyCall();
    setCallDialogOpen(true);
  };

  const handleCopyPhone = async () => {
    const ok = await copyTextToClipboard(emergencyPhone);
    if (ok) {
      setCopiedPhone(true);
      toast.success(`Đã sao chép số khẩn cấp ${emergencyPhone}.`);
    } else {
      toast.info(`Vui lòng quay số ${emergencyPhone} trực tiếp trên điện thoại của bạn.`);
    }
  };

  const publicTopbar = !isInDesktopShell ? (
    <View
      accessibilityRole="header"
      className="h-[58px] shrink-0 flex-row items-center justify-between bg-primary px-6"
      style={shadowStyle.primary}
    >
      <View className="flex-row items-center gap-2.5">
        <BrandLogo size={32} variant="surface" />
        <Text className="font-sans-bold text-[16px] text-on-primary">{APP_NAME}</Text>
        <View className="h-1 w-1 rounded-full bg-white/45" />
        <Text className="font-sans-medium text-sm text-on-primary/90">
          Sàng lọc dấu hiệu khẩn cấp
        </Text>
      </View>

      {!isSignedIn && onGoToLogin ? (
        <Pressable
          accessibilityRole="button"
          onPress={onGoToLogin}
          className="h-9 flex-row items-center gap-1.5 rounded-btn border border-white/30 bg-white/10 px-3.5 hover:bg-white/20 active:opacity-80"
        >
          <Icon as={LogIn} size={15} color="on-primary" />
          <Text className="font-sans-semibold text-sm text-on-primary">Đăng nhập</Text>
        </Pressable>
      ) : null}
    </View>
  ) : null;

  return (
    <View className="flex-1 bg-bg">
      {publicTopbar}

      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        {emergencyViewOpen ? (
          /* Màn 0.3 — Hướng dẫn sơ cứu 2 cột & Khối số khẩn cấp 115 */
          <View className="mx-auto w-full max-w-[1120px] gap-6">
            {isInDesktopShell ? (
              <WebPageHeader
                breadcrumbs={[
                  { label: 'Trang chủ', onPress: onNavigateHome },
                  { label: 'Sàng lọc khẩn cấp' },
                ]}
                title="Hướng dẫn sơ cứu & Gọi cấp cứu"
              />
            ) : null}

            <View className="flex-row items-center justify-between gap-4 rounded-card bg-danger px-6 py-4">
              <View className="flex-row items-center gap-3">
                <Icon as={AlertTriangle} size={24} color="on-primary" />
                <View className="gap-0.5">
                  <Text weight="extrabold" tone="inverse" className="text-[18px]">
                    KHẨN CẤP · NGUY CƠ PHẢN VỆ
                  </Text>
                  <Text tone="inverse" className="text-[14.5px] opacity-95">
                    Giữ bình tĩnh, thực hiện sơ cứu ngay và liên hệ cấp cứu ngoại viện.
                  </Text>
                </View>
              </View>
              <View className="rounded-full bg-white/20 px-3.5 py-1">
                <Text variant="tiny" weight="bold" tone="inverse" className="uppercase tracking-[0.8px]">
                  Chặn luồng khai báo
                </Text>
              </View>
            </View>

            <View className="flex-row items-start gap-6">
              {/* Cột trái: Hướng dẫn sơ cứu & tiêm Adrenalin */}
              <View className="min-w-0 flex-1 gap-4">
                <Card padding="lg" className="gap-4 border-danger/30">
                  <Text variant="h2" className="text-[21px]">
                    Hướng dẫn sơ cứu trong lúc chờ cấp cứu
                  </Text>
                  <Divider />

                  <View className="gap-3.5">
                    <View className="flex-row items-start gap-3.5 rounded-input bg-bg p-4">
                      <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger">
                        <Text weight="extrabold" tone="inverse">
                          1
                        </Text>
                      </View>
                      <View className="min-w-0 flex-1 gap-1">
                        <Text weight="bold" className="text-[16px]">
                          Tư thế nằm an toàn
                        </Text>
                        <Text className="text-[15.5px] leading-[23px] text-text">
                          Nằm đầu thấp, kê cao chân, không đứng lên hoặc đi lại đột ngột. Nếu khó thở, có thể kê nhẹ phần đầu cao hơn một chút.
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-start gap-3.5 rounded-input bg-danger-soft/55 p-4">
                      <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger">
                        <Text weight="extrabold" tone="inverse">
                          2
                        </Text>
                      </View>
                      <View className="min-w-0 flex-1 gap-1">
                        <Text weight="bold" tone="danger" className="text-[16px]">
                          Tiêm Adrenalin (nếu có sẵn)
                        </Text>
                        <Text className="text-[15.5px] leading-[23px] text-text">
                          Nếu có bút tiêm Adrenalin, tiêm ngay vào mặt ngoài giữa đùi theo hướng dẫn và ghi nhớ thời điểm đã tiêm để báo nhân viên y tế.
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-start gap-3.5 rounded-input bg-bg p-4">
                      <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-danger">
                        <Text weight="extrabold" tone="inverse">
                          3
                        </Text>
                      </View>
                      <View className="min-w-0 flex-1 gap-1">
                        <Text weight="bold" className="text-[16px]">
                          Thông tin cần nói cho tổng đài {emergencyPhone}
                        </Text>
                        <Text className="text-[15.5px] leading-[23px] text-text">
                          Giữ điện thoại bên cạnh, đọc rõ địa chỉ hiện tại và mô tả triệu chứng sưng nề, khó thở, chóng mặt đang gặp.
                        </Text>
                      </View>
                    </View>
                  </View>
                </Card>

                {selectedQuestions.length > 0 ? (
                  <Card padding="md" className="gap-2 border-border bg-surface">
                    <Text weight="semibold" className="text-[15px] text-muted">
                      Dấu hiệu bạn vừa ghi nhận:
                    </Text>
                    {selectedQuestions.map((q) => (
                      <Text key={q.field_key} weight="semibold" className="text-[15px] text-danger-strong">
                        • {q.label}
                      </Text>
                    ))}
                  </Card>
                ) : null}

                <View className="flex-row flex-wrap gap-3">
                  <Button
                    title="Cách báo vị trí cho tổng đài"
                    variant="outline"
                    leftIcon={MapPin}
                    onPress={onSendLocationHint}
                  />
                  <Button
                    title="Tôi đã có người hỗ trợ"
                    variant="soft"
                    leftIcon={CheckCircle2}
                    onPress={onAckSupport}
                  />
                </View>
              </View>

              {/* Cột phải: Khối số khẩn cấp 115 */}
              <View className="w-[400px] shrink-0 gap-4">
                <View
                  className="gap-5 rounded-card bg-danger p-6"
                  style={shadowStyle.raised}
                >
                  <View className="items-center gap-2 pt-1">
                    <Text variant="tiny" weight="bold" tone="inverse" className="uppercase tracking-[1px] opacity-90">
                      Đường dây cấp cứu
                    </Text>
                    <Text
                      tone="inverse"
                      weight="extrabold"
                      className="text-[64px] leading-[70px] tracking-[2px]"
                    >
                      {emergencyPhone}
                    </Text>
                    <Text tone="inverse" align="center" className="text-[15.5px] leading-[23px] opacity-95">
                      Nhấn “Gọi 115” để mở trình gọi điện.
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Gọi ${emergencyPhone}`}
                    onPress={handleOpenCallDialog}
                    className="min-h-[58px] flex-row items-center justify-center gap-2.5 rounded-btn bg-surface px-5 py-3.5 hover:bg-white/90 active:opacity-85"
                  >
                    <Icon as={PhoneCall} size={22} color="danger" />
                    <Text weight="extrabold" tone="danger" className="text-[18px]">
                      {`Gọi ${emergencyPhone}`}
                    </Text>
                  </Pressable>

                  <Text tone="inverse" align="center" className="text-[13.5px] leading-[19px] opacity-85">
                    Nếu máy tính không hỗ trợ gọi, hãy dùng điện thoại quay số 115.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        ) : (
          /* Màn 0.1 — Thẻ trung tâm max-w-[780px], 4 dấu hiệu chữ to, không icon phân tâm */
          <View className="mx-auto w-full max-w-[780px] gap-6">
            {isInDesktopShell ? (
              <WebPageHeader
                breadcrumbs={[
                  { label: 'Trang chủ', onPress: onNavigateHome },
                  { label: 'Sàng lọc khẩn cấp' },
                ]}
                title="Sàng lọc dấu hiệu báo động đỏ"
              />
            ) : null}

            <Card padding="lg" className="gap-5" style={shadowStyle.card}>
              <View className="gap-2.5">
                <ProgressBar value={0.25} tone="primary" />
                <View className="flex-row flex-wrap items-center justify-between gap-2 pt-1">
                  <WebStatusPill label="KIỂM TRA NHANH" tone="danger" size="md" />
                  <WebStatusPill label="Mục tiêu < 30 giây" tone="neutral" size="md" dot={false} />
                </View>
              </View>

              <View className="gap-1.5">
                <Text variant="h1" className="text-[26px] leading-[34px]">
                  Bạn có đang gặp phải tình trạng nào sau đây không?
                </Text>
                <Text className="text-[15.5px] leading-[24px] text-muted">
                  Chọn tất cả nếu có. Nếu không có dấu hiệu nào, bấm “Tôi không có dấu hiệu nào”.
                </Text>
              </View>

              {supportAckOpen ? (
                <Card padding="md" className="gap-1.5 border-warning bg-warning-soft">
                  <Text weight="bold" tone="warning" className="text-[16px]">
                    Vui lòng đi khám hoặc cấp cứu ngay
                  </Text>
                  <Text className="text-[15px] leading-[22px] text-text">
                    Khi có dấu hiệu nghi ngờ phản vệ, không tiếp tục tự khai báo trong ứng dụng. Hãy nhờ người hỗ trợ đưa đến cơ sở y tế gần nhất.
                  </Text>
                </Card>
              ) : null}

              {configLoading && questions.length === 0 ? (
                <View className="items-center py-8">
                  <Spinner />
                </View>
              ) : configError || questions.length === 0 ? (
                <View className="gap-4 py-4">
                  <ErrorState
                    title="Chưa tải được danh sách sàng lọc"
                    description={configErrorMessage ?? 'Không thể kết nối máy chủ.'}
                    onRetry={onRetryConfig}
                  />
                  <Button
                    title={`Gọi cấp cứu ${emergencyPhone} ngay`}
                    variant="danger"
                    leftIcon={PhoneCall}
                    onPress={onOpenEmergencyView}
                    className="self-center"
                  />
                </View>
              ) : (
                /* 4 dấu hiệu chữ to, không icon trang trí phân tâm */
                <View className="gap-3.5">
                  {questions.map((q) => {
                    const selected = Boolean(answers[q.field_key]);
                    const cleanDesc = cleanQuestionDescription(q.label, q.description);
                    return (
                      <Pressable
                        key={q.field_key}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: selected }}
                        onPress={() => onToggleAnswer(q.field_key)}
                        className={cn(
                          'min-h-[68px] flex-row items-center gap-4 rounded-card border-[1.5px] px-5 py-4 active:opacity-85',
                          selected
                            ? 'border-danger bg-danger-soft'
                            : 'border-danger/35 bg-surface hover:border-danger/70 hover:bg-danger-soft/25',
                        )}
                      >
                        <View
                          className={cn(
                            'h-7 w-7 shrink-0 items-center justify-center rounded-md border-[1.5px]',
                            selected ? 'border-danger bg-danger' : 'border-border bg-surface',
                          )}
                        >
                          {selected ? <Icon as={Check} size={16} color="on-primary" /> : null}
                        </View>
                        <View className="min-w-0 flex-1 gap-1">
                          <Text
                            weight="semibold"
                            className="text-[17px] leading-[25px]"
                            tone={selected ? 'danger' : 'default'}
                          >
                            {q.label}
                          </Text>
                          {cleanDesc ? (
                            <Text className="text-[14.5px] leading-[21px] text-muted">
                              {cleanDesc}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <View className="flex-row flex-wrap items-center gap-3 pt-2">
                <Button
                  title={selectedCount > 0 ? `Xác nhận (${selectedCount} dấu hiệu)` : 'Xác nhận'}
                  variant={selectedCount > 0 ? 'danger' : 'primary'}
                  leftIcon={selectedCount > 0 ? AlertTriangle : undefined}
                  disabled={configLoading || questions.length === 0 || selectedCount === 0}
                  loading={submitting && selectedCount > 0}
                  onPress={onSubmit}
                  className="min-h-[50px] min-w-[200px] flex-1"
                />
                <Button
                  title="Tôi không có dấu hiệu nào"
                  variant="outline"
                  disabled={configLoading || questions.length === 0 || submitting}
                  loading={submitting && selectedCount === 0}
                  onPress={onSubmitSafe}
                  className="min-h-[50px] min-w-[220px] flex-1"
                />
              </View>
            </Card>

            {isSignedIn && history.length > 0 ? (
              <Card padding="lg" className="gap-3">
                <View className="flex-row items-center gap-2">
                  <Icon as={ShieldCheck} size={20} color="primary" />
                  <Text variant="h3">Lịch sử sàng lọc gần đây</Text>
                </View>
                <Divider />
                <View className="gap-2.5">
                  {history.slice(0, 5).map((item) => (
                    <View
                      key={item.screening_id}
                      className="flex-row items-center justify-between gap-2 rounded-input bg-bg px-3.5 py-2.5"
                    >
                      <WebStatusPill
                        label={item.has_anaphylaxis_risk ? 'Nguy cơ phản vệ' : 'An toàn'}
                        tone={item.has_anaphylaxis_risk ? 'danger' : 'success'}
                        size="md"
                      />
                      <Text className="text-[14.5px] text-muted">
                        {item.completed_at ? formatDateTime(item.completed_at) : '—'}
                      </Text>
                    </View>
                  ))}
                </View>
              </Card>
            ) : null}
          </View>
        )}
      </ScrollView>

      {/* Popup 0.2: WebModal cảnh báo NGUY CƠ PHẢN VỆ chặn luồng */}
      <WebModal
        visible={popupOpen}
        onClose={() => {}}
        closeOnEsc={false}
        closeOnBackdrop={false}
        showCloseButton={false}
        title="Cảnh báo nguy cơ phản vệ"
        size="md"
      >
        <View className="gap-4">
          <View className="items-center gap-3 rounded-card bg-danger-soft p-6">
            <View className="h-14 w-14 items-center justify-center rounded-full bg-danger">
              <Icon as={AlertTriangle} size={28} color="on-primary" />
            </View>
            <Text variant="h1" tone="danger" align="center" className="text-[24px]">
              NGUY CƠ PHẢN VỆ
            </Text>
            <Text align="center" className="text-[15.5px] leading-[23px] text-text">
              {warningMessage}
            </Text>
          </View>

          <View className="rounded-input bg-surface-2 px-4 py-3.5">
            <Text align="center" weight="semibold" className="text-[15.5px] leading-[22px]">
              Bạn có thể mở trình gọi điện ở bước tiếp theo.
            </Text>
          </View>

          <View className="gap-2.5">
            <Button
              title="Xem hướng dẫn cấp cứu"
              variant="danger"
              leftIcon={PhoneCall}
              fullWidth
              onPress={onOpenEmergencyView}
            />
            <Button
              title="Tôi đã có người hỗ trợ"
              variant="outline"
              leftIcon={CheckCircle2}
              fullWidth
              onPress={onAckSupport}
            />
          </View>
        </View>
      </WebModal>

      {/* Hộp thoại gọi 115 trên Web: hiển thị số lớn + nút Sao chép số */}
      <WebModal
        visible={callDialogOpen}
        onClose={() => setCallDialogOpen(false)}
        title="Gọi cấp cứu khẩn cấp"
        size="sm"
        footer={
          <>
            <Button
              title="Đóng"
              variant="ghost"
              size="sm"
              onPress={() => setCallDialogOpen(false)}
            />
            <Button
              title="Mở lại trình gọi"
              variant="outline"
              size="sm"
              onPress={() => {
                void Linking.openURL(`tel:${emergencyPhone}`).catch(() => {});
              }}
            />
            <Button
              title={copiedPhone ? `Đã sao chép ${emergencyPhone}` : `Sao chép số ${emergencyPhone}`}
              variant="danger"
              size="sm"
              leftIcon={copiedPhone ? Check : Copy}
              onPress={() => void handleCopyPhone()}
            />
          </>
        }
      >
        <View className="gap-4">
          <View className="items-center gap-1 rounded-card bg-danger-soft py-5">
            <Text variant="caption" weight="bold" tone="danger" className="uppercase tracking-[0.8px]">
              Số điện thoại cấp cứu
            </Text>
            <Text className="font-sans-extrabold text-[52px] leading-[58px] tracking-[2px] text-danger">
              {emergencyPhone}
            </Text>
          </View>

          <Text className="text-[15px] leading-[22px] text-muted">
            Trình duyệt máy tính không có trình quay số di động. Vui lòng dùng điện thoại của bạn quay ngay số{' '}
            <Text weight="bold" className="text-text">
              {emergencyPhone}
            </Text>{' '}
            hoặc bấm nút Sao chép số bên dưới.
          </Text>
        </View>
      </WebModal>
    </View>
  );
}
