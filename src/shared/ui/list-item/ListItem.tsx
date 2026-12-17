import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View, type PressableProps } from 'react-native';

import { cn } from '@/shared/utils';

import { Icon } from '../icon/Icon';
import { Text } from '../text/Text';

export type ListItemProps = Omit<PressableProps, 'children'> & {
  title: string;
  description?: string;
  /** Phần bên trái: Avatar, IconTile, Icon... */
  leading?: ReactNode;
  /** Phần bên phải: Badge, Switch, giá trị... */
  trailing?: ReactNode;
  /** Mũi tên ">" (mặc định có khi bấm được). */
  chevron?: boolean;
  className?: string;
};

/** Dòng danh sách: [leading] tiêu đề + mô tả [trailing] [>] */
export function ListItem({ title, description, leading, trailing, chevron, className, onPress, ...props }: ListItemProps) {
  const pressable = Boolean(onPress);
  const showChevron = chevron ?? pressable;
  const body = (
    <>
      {leading}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text weight="semibold" numberOfLines={2}>
          {title}
        </Text>
        {description && (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {description}
          </Text>
        )}
      </View>
    </>
  );

  return (
    <View className={cn('min-h-[48px] flex-row items-center gap-2 py-2 roomy:min-h-14 roomy:gap-3 roomy:py-3', className)}>
      {pressable ? (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          className="min-w-0 flex-1 flex-row items-center gap-2 active:opacity-70 roomy:gap-3"
          {...props}>
          {body}
          {!trailing && showChevron && <Icon as={ChevronRight} size={20} color="subtle" />}
        </Pressable>
      ) : (
        <View className="min-w-0 flex-1 flex-row items-center gap-2 roomy:gap-3">
          {body}
        </View>
      )}
      {trailing && <View className="max-w-[45%] shrink items-end">{trailing}</View>}
      {trailing && showChevron && pressable && (
        <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} className="active:opacity-70">
          <Icon as={ChevronRight} size={20} color="subtle" />
        </Pressable>
      )}
    </View>
  );
}
