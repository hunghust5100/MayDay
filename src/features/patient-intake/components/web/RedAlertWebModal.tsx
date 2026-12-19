import { AlertTriangle, PhoneCall } from 'lucide-react-native';
import { View } from 'react-native';

import { Button, Icon, Text, WebModal } from '@/shared/ui';

export type RedAlertWebModalProps = {
  visible: boolean;
  title: string;
  heading: string;
  description: string;
  continueLabel: string;
  onOpenTriage: () => void;
  onDismiss: () => void;
};

/** Modal cảnh báo đỏ trên Desktop Web khi bệnh nhân chọn dấu hiệu nguy cơ phản vệ ở A.3/A.4/A.5/B.4b. */
export function RedAlertWebModal({
  visible,
  title,
  heading,
  description,
  continueLabel,
  onOpenTriage,
  onDismiss,
}: RedAlertWebModalProps) {
  return (
    <WebModal visible={visible} onClose={onDismiss} title={title} size="md">
      <View className="gap-4">
        <View className="items-center gap-3 rounded-card bg-danger-soft p-5">
          <View className="h-12 w-12 items-center justify-center rounded-full bg-danger">
            <Icon as={AlertTriangle} size={24} color="on-primary" />
          </View>
          <Text variant="h2" tone="danger" align="center" className="text-[20px]">
            {heading}
          </Text>
          <Text align="center" className="text-[15.5px] leading-[23px] text-text">
            {description}
          </Text>
        </View>

        <View className="gap-2.5">
          <Button
            title="Mở màn Sàng lọc & Gọi 115"
            variant="danger"
            leftIcon={PhoneCall}
            fullWidth
            onPress={onOpenTriage}
          />
          <Button
            title={continueLabel}
            variant="outline"
            fullWidth
            onPress={onDismiss}
          />
        </View>
      </View>
    </WebModal>
  );
}
