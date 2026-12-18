import { Pressable, View } from 'react-native';

import { Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import type { CompareVsUsual } from '../types';

const CHOICES: { value: CompareVsUsual; label: string }[] = [
  { value: 'new', label: 'Mới xuất hiện' },
  { value: 'worsened', label: 'Tăng nặng' },
  { value: 'unchanged', label: 'Không thay đổi' },
];

export type ThreeLevelComparePickerProps = {
  label?: string;
  value: CompareVsUsual | null;
  onChange: (next: CompareVsUsual) => void;
};

export function ThreeLevelComparePicker({
  label = 'So với thường ngày, biểu hiện hiện tại là?',
  value,
  onChange,
}: ThreeLevelComparePickerProps) {
  return (
    <View className="gap-2">
      <Text weight="semibold" className="text-[15px] leading-[22px]">
        {label}
      </Text>
      <View className="gap-2">
        {CHOICES.map((item) => {
          const active = value === item.value;
          return (
            <Pressable
              key={item.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onChange(item.value)}
              className={cn(
                'min-h-[48px] justify-center rounded-input border-[1.5px] px-4 py-2.5 active:opacity-80',
                active ? 'border-primary bg-primary-soft/60' : 'border-border bg-surface',
              )}
            >
              <Text weight={active ? 'bold' : 'medium'} tone={active ? 'primary' : 'default'} className="text-[15px]">
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
