import { CircleAlert, CircleCheck, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, FadeOutUp, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { shadowStyle } from '@/shared/theme';

import { Icon, type IconColor } from '../icon/Icon';
import { Text } from '../text/Text';
import { dismissToast, getToasts, subscribeToasts, type ToastItem, type ToastType } from './toast-store';

const STYLE: Record<ToastType, { icon: LucideIcon; color: IconColor; bar: string }> = {
  success: { icon: CircleCheck, color: 'success', bar: 'bg-success' },
  error: { icon: CircleAlert, color: 'danger', bar: 'bg-danger' },
  warning: { icon: TriangleAlert, color: 'warning', bar: 'bg-warning' },
  info: { icon: Info, color: 'info', bar: 'bg-info' },
};

function ToastView({ item }: { item: ToastItem }) {
  const { icon, color, bar } = STYLE[item.type];

  useEffect(() => {
    const timer = setTimeout(() => dismissToast(item.id), item.duration);
    return () => clearTimeout(timer);
  }, [item.id, item.duration, item.updatedAt]);

  return (
    <Animated.View
      entering={
        item.motion === 'fade'
          ? FadeIn.duration(160).reduceMotion(ReduceMotion.System)
          : FadeInUp.duration(200).reduceMotion(ReduceMotion.System)
      }
      exiting={
        item.motion === 'fade'
          ? FadeOut.duration(120).reduceMotion(ReduceMotion.System)
          : FadeOutUp.duration(150).reduceMotion(ReduceMotion.System)
      }
      className="w-full max-w-[380px]">
      <Pressable
        accessibilityRole="alert"
        onPress={() => dismissToast(item.id)}
        className="flex-row items-center gap-2.5 overflow-hidden rounded-card border border-border bg-surface py-2.5 pl-3.5 pr-3"
        style={shadowStyle.overlay}>
        <View className={`absolute bottom-0 left-0 top-0 w-1 ${bar}`} />
        <Icon as={icon} size={19} color={color} />
        <Text variant="caption" weight="medium" className="flex-1 text-text">
          {item.message}
        </Text>
        <Icon as={X} size={15} color="subtle" />
      </Pressable>
    </Animated.View>
  );
}

/**
 * Vùng hiển thị toast — đặt cố định ở đỉnh màn hình ngay dưới thanh trạng thái
 * để không bị bàn phím ảo hay TabBar ẩn/hiện làm nhảy vị trí trên Android/iOS.
 */
export function ToastHost() {
  const items = useSyncExternalStore(subscribeToasts, getToasts, getToasts);
  const insets = useSafeAreaInsets();
  const topOffset = Platform.OS === 'web' ? 16 : Math.max(insets.top, 12) + 8;

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-4 right-4 z-50 items-center gap-2"
      style={{ top: topOffset }}>
      {items.map((item) => (
        <ToastView key={item.id} item={item} />
      ))}
    </View>
  );
}
