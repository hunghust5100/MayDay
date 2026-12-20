import { View } from 'react-native';

import { Text } from '@/shared/ui';

import type { RiskEvaluation } from '../rules/riskRules';
import { AlertBannerCard } from './AlertBannerCard';

export function RiskSummary({ evaluation }: { evaluation: RiskEvaluation }) {
  return (
    <View className="gap-3">
      {evaluation.isHighRisk ? (
        <AlertBannerCard
          variant="danger"
          eyebrow="Kết quả sàng lọc"
          title="Có yếu tố nguy cơ cần lưu ý"
          description="Nên đến cơ sở y tế để được đánh giá ngay, không tự theo dõi tại nhà."
          reasons={evaluation.reasons}
        />
      ) : (
        <AlertBannerCard
          variant="primary"
          eyebrow="Kết quả sàng lọc"
          title="Chưa ghi nhận cảnh báo từ câu trả lời"
          description="Tiếp tục khai báo để bác sĩ có thêm thông tin đánh giá."
        />
      )}
      <Text tone="muted" className="text-[15px] leading-[22px]">
        Kết quả dựa trên thông tin bạn tự khai. Ngưỡng cảnh báo đang chờ bác sĩ xác nhận.
      </Text>
    </View>
  );
}
