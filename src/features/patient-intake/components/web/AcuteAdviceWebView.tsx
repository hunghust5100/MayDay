import { AlertCircle, ArrowRight, Info } from 'lucide-react-native';
import { View } from 'react-native';

import { Button, Card, Icon, Text } from '@/shared/ui';

import { AlertBannerCard } from '../AlertBannerCard';
import { formatSavedStatus, IntakeWebWizardShell } from './IntakeWebWizardShell';

export type AcuteAdviceWebViewProps = {
  signs: readonly string[];
  lastSavedAt: string | null;
  onStartDetails: () => void;
  onDefer: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
};

/**
 * Màn A.0 (Tư vấn mức độ mày đay cấp) trên Desktop Web:
 * - Thẻ kết luận xanh ngọc + 3 mốc quay lại viện xếp 3 cột ngang + ghi chú OTC.
 */
export function AcuteAdviceWebView({
  signs,
  lastSavedAt,
  onStartDetails,
  onDefer,
  onBack,
  onNavigateHome,
}: AcuteAdviceWebViewProps) {
  return (
    <IntakeWebWizardShell
      breadcrumbs={[
        { label: 'Trang chủ', onPress: onNavigateHome },
        { label: 'Khai báo bệnh án' },
        { label: 'Nhánh A · Tư vấn ban đầu' },
      ]}
      title="Hướng dẫn theo dõi mày đay cấp"
      subtitle="Bạn đang ở nhánh mày đay cấp (< 6 tuần) và chưa có yếu tố nguy cơ cao cần nhập viện ngay."
      stepLabel="NHÁNH A · MÀY ĐAY CẤP"
      refTag="A.0"
      progress={0.1}
      contentMaxWidth={840}
      savedStatusText={formatSavedStatus(lastSavedAt)}
      onBack={onBack}
      secondaryActions={
        <Button title="Để sau" variant="outline" size="sm" onPress={onDefer} />
      }
      primaryAction={{
        title: 'Khai báo chi tiết bệnh án',
        rightIcon: ArrowRight,
        onPress: onStartDetails,
      }}
    >
      <AlertBannerCard
        variant="primary"
        eyebrow="KẾT QUẢ SÀNG LỌC"
        title="Mày đay cấp thông thường"
        description="Bạn có thể theo dõi tại nhà và dùng thuốc theo hướng dẫn nếu đã có đơn trước đó."
      />

      <Card padding="lg" className="gap-4">
        <View className="gap-1">
          <Text variant="tiny" weight="bold" tone="muted" className="uppercase tracking-[0.6px]">
            3 mốc bắt buộc đến cơ sở y tế ngay
          </Text>
          <Text className="text-[15px] text-muted">
            Trong quá trình theo dõi tại nhà, hãy đến khám ngay nếu xuất hiện một trong các dấu hiệu sau:
          </Text>
        </View>

        <View className="flex-row items-stretch gap-4">
          {signs.map((item, idx) => (
            <Card
              key={item}
              padding="md"
              className="min-w-0 flex-1 gap-3 border-warning/35 bg-warning-soft/35"
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="h-9 w-9 items-center justify-center rounded-full bg-warning-soft">
                  <Icon as={AlertCircle} size={18} color="warning" />
                </View>
                <View className="rounded-full bg-surface px-2.5 py-0.5">
                  <Text variant="tiny" weight="bold" tone="warning">
                    Mốc {idx + 1}
                  </Text>
                </View>
              </View>
              <Text weight="semibold" className="text-[15.5px] leading-[22px] text-text">
                {item}
              </Text>
            </Card>
          ))}
        </View>
      </Card>

      <Card padding="md" className="flex-row items-start gap-3 bg-surface-2">
        <View className="mt-0.5 shrink-0">
          <Icon as={Info} size={17} color="primary" />
        </View>
        <Text className="min-w-0 flex-1 text-[15px] leading-[22px] text-muted">
          Nội dung tư vấn thuốc không kê đơn (OTC) chi tiết sẽ được bác sĩ xác nhận thêm sau khi tiếp nhận hồ sơ của bạn.
        </Text>
      </Card>
    </IntakeWebWizardShell>
  );
}
