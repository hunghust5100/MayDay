import { Image } from 'expo-image';
import { Camera } from 'lucide-react-native';
import { View } from 'react-native';

import { Card, Icon, Text } from '@/shared/ui';

import type { PhotoCompareTrend } from '../types';
import { SelectableOptionCard } from './SelectableOptionCard';

export type LesionPhotoCompareCardProps = {
  previousUri?: string | null;
  previousDateLabel?: string | null;
  currentUri?: string | null;
  trend: PhotoCompareTrend | null;
  onChangeTrend: (next: PhotoCompareTrend) => void;
};

export function LesionPhotoCompareCard({
  previousUri,
  previousDateLabel,
  currentUri,
  trend,
  onChangeTrend,
}: LesionPhotoCompareCardProps) {
  return (
    <View className="gap-4">
      <View className="flex-row gap-3">
        <Card padding="sm" className="flex-1 gap-2">
          <Text variant="caption" weight="semibold" tone="muted">
            {previousDateLabel ? `Lần trước (${previousDateLabel})` : 'Ảnh lần trước'}
          </Text>
          {previousUri ? (
            <Image
              source={{ uri: previousUri }}
              style={{ width: '100%', height: 150, borderRadius: 12 }}
              contentFit="cover"
            />
          ) : (
            <View className="h-[150px] items-center justify-center gap-1.5 rounded-input bg-surface-2 px-2">
              <Icon as={Camera} size={24} color="muted" />
              <Text variant="caption" tone="muted" align="center">
                Chưa có ảnh lưu trước đây
              </Text>
            </View>
          )}
        </Card>

        <Card padding="sm" className="flex-1 gap-2 border-primary/50">
          <Text variant="caption" weight="semibold" tone="primary">
            Hôm nay
          </Text>
          {currentUri ? (
            <Image
              source={{ uri: currentUri }}
              style={{ width: '100%', height: 150, borderRadius: 12 }}
              contentFit="cover"
            />
          ) : (
            <View className="h-[150px] items-center justify-center gap-1.5 rounded-input bg-primary-soft/50 px-2">
              <Icon as={Camera} size={24} color="primary" />
              <Text variant="caption" tone="primary" align="center">
                Chưa chụp ảnh ở Bước 2
              </Text>
            </View>
          )}
        </Card>
      </View>

      <View className="gap-2">
        <Text weight="semibold" className="text-[16px] leading-[22px]">
          Bạn thấy tổn thương hôm nay so với trước thế nào?
        </Text>
        <SelectableOptionCard
          mode="single"
          title="Đỡ hơn"
          selected={trend === 'better'}
          onPress={() => onChangeTrend('better')}
        />
        <SelectableOptionCard
          mode="single"
          title="Không thay đổi"
          selected={trend === 'same'}
          onPress={() => onChangeTrend('same')}
        />
        <SelectableOptionCard
          mode="single"
          tone="danger"
          title="Lan rộng / nặng lên nhanh"
          description="Sẩn nhiều hơn, sưng lan nhanh hoặc đỏ rát tăng rõ rệt"
          selected={trend === 'worse'}
          onPress={() => onChangeTrend('worse')}
        />
      </View>
    </View>
  );
}
