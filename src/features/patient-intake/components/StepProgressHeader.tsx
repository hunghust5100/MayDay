import { ChevronLeft, Check } from 'lucide-react-native';
import { View } from 'react-native';

import { Badge, Icon, IconButton, ProgressBar, Text } from '@/shared/ui';

export type StepProgressHeaderProps = {
  stepLabel: string;
  progress: number;
  refTag?: string;
  savedLabel?: string | null;
  onBack?: () => void;
};

export function StepProgressHeader({
  stepLabel,
  progress,
  refTag,
  savedLabel = 'Đã tự lưu',
  onBack,
}: StepProgressHeaderProps) {
  return (
    <View className="gap-2 bg-surface px-4 pb-3 pt-2 border-b border-border">
      <View className="flex-row items-center gap-2">
        {onBack ? (
          <IconButton icon={ChevronLeft} accessibilityLabel="Quay lại" onPress={onBack} />
        ) : (
          <View className="h-11 w-1" />
        )}
        <View className="min-w-0 flex-1 gap-1.5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text variant="tiny" weight="bold" tone="primary" className="uppercase tracking-[0.5px]">
              {stepLabel}
            </Text>
            <View className="flex-row items-center gap-1.5">
              {refTag ? <Badge label={refTag} tone="neutral" dot={false} /> : null}
              {savedLabel ? (
                <View className="flex-row items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5">
                  <Icon as={Check} size={11} color="primary" />
                  <Text variant="tiny" weight="semibold" tone="primary">
                    {savedLabel}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          <ProgressBar value={progress} tone="primary" />
        </View>
      </View>
    </View>
  );
}
