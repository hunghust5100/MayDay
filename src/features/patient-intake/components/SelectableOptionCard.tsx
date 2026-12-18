import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

export type SelectableOptionCardProps = {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  /** 'single' hoặc 'multi' — hiển thị checkbox tròn/vuông tương ứng. */
  mode?: 'single' | 'multi';
  /** Tone 'danger' cho các dấu hiệu đỏ (Hô hấp A.3, Họng-thanh quản B.4b). */
  tone?: 'primary' | 'danger';
  /** Minh họa hoặc badge bên trái (ẩn ở Bước 0.1 để không gây phân tâm). */
  leading?: ReactNode;
  trailingText?: string;
  hideIndicator?: boolean;
  className?: string;
};

export function SelectableOptionCard({
  title,
  description,
  selected,
  onPress,
  mode = 'multi',
  tone = 'primary',
  leading,
  trailingText,
  hideIndicator = false,
  className,
}: SelectableOptionCardProps) {
  const isDanger = tone === 'danger';
  const borderClass = selected
    ? isDanger
      ? 'border-danger bg-danger-soft'
      : 'border-primary bg-primary-soft/60'
    : isDanger
      ? 'border-danger/35 bg-surface'
      : 'border-border bg-surface';

  return (
    <Pressable
      accessibilityRole={mode === 'single' ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={cn(
        'min-h-[54px] flex-row items-center gap-3 rounded-card border-[1.5px] px-4 py-3 active:opacity-85',
        borderClass,
        className,
      )}
    >
      {!hideIndicator && (
        <View
          className={cn(
            'h-6 w-6 shrink-0 items-center justify-center border-[1.5px]',
            mode === 'single' ? 'rounded-full' : 'rounded-md',
            selected
              ? isDanger
                ? 'border-danger bg-danger'
                : 'border-primary bg-primary'
              : 'border-border bg-surface',
          )}
        >
          {selected &&
            (mode === 'single' ? (
              <View className="h-2.5 w-2.5 rounded-full bg-on-primary" />
            ) : (
              <Icon as={Check} size={14} color="on-primary" />
            ))}
        </View>
      )}
      {leading && <View className="shrink-0">{leading}</View>}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text
          weight="semibold"
          className="text-[16px] leading-[22px]"
          tone={selected && isDanger ? 'danger' : 'default'}
        >
          {title}
        </Text>
        {description ? (
          <Text variant="caption" tone="muted" className="text-[14px] leading-[20px]">
            {description}
          </Text>
        ) : null}
      </View>
      {trailingText ? (
        <View className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1">
          <Text variant="caption" weight="bold" tone={selected ? 'primary' : 'muted'}>
            {trailingText}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
