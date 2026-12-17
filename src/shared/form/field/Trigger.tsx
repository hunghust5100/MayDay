import { ChevronDown, X, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

export type TriggerProps = {
  /** Nội dung đang chọn; rỗng thì hiện placeholder. */
  display?: string;
  placeholder?: string;
  leftIcon?: LucideIcon;
  rightIcon?: LucideIcon;
  invalid?: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** Hiện nút X xóa nhanh khi đã có giá trị chọn. */
  onClear?: () => void;
  accessibilityLabel?: string;
};

/** Ô "giả input" bấm để mở BottomSheet — dùng cho Select, Date. */
export function Trigger({
  display,
  placeholder = 'Chọn',
  leftIcon,
  rightIcon = ChevronDown,
  invalid,
  disabled,
  onPress,
  onClear,
  accessibilityLabel,
}: TriggerProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={display ? { text: display } : undefined}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'min-h-[48px] min-w-0 flex-row items-center gap-2 rounded-input border-[1.5px] border-border bg-surface px-3 py-2 roomy:min-h-[54px] roomy:gap-2.5 roomy:px-4 active:opacity-80',
        invalid && 'border-danger',
        disabled && 'bg-surface-2',
      )}>
      {leftIcon && <Icon as={leftIcon} size={20} color="muted" />}
      <View className="min-w-0 flex-1">
        <Text variant="body-lg" tone={display ? (disabled ? 'muted' : 'default') : 'subtle'} numberOfLines={2}>
          {display || placeholder}
        </Text>
      </View>
      {Boolean(display) && onClear && !disabled && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xóa ${accessibilityLabel ?? 'lựa chọn'}`}
          hitSlop={8}
          onPress={(event) => {
            event.stopPropagation?.();
            onClear();
          }}
          className="h-8 w-8 items-center justify-center rounded-btn active:bg-surface-2"
        >
          <Icon as={X} size={16} color="muted" />
        </Pressable>
      )}
      <Icon as={rightIcon} size={20} color="muted" />
    </Pressable>
  );
}
