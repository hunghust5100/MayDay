import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { BrandLogo } from '../brand/BrandLogo';
import { Text } from '../text/Text';

export type SpinnerProps = {
  size?: 'small' | 'large';
  /** Dòng chữ dưới vòng xoay. */
  label?: string;
  /** Chiếm toàn bộ vùng cha, căn giữa (hiển thị vòng xoay kèm biểu tượng MayDay). */
  fill?: boolean;
  className?: string;
};

export function Spinner({ size = 'large', label, fill = false, className }: SpinnerProps) {
  const [spinAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(0));
  const isBranded = fill && size === 'large';

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';
    const spinLoop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: isBranded ? 1150 : 850,
        easing: Easing.linear,
        useNativeDriver,
      }),
    );
    spinLoop.start();

    let pulseLoop: Animated.CompositeAnimation | null = null;
    if (isBranded) {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1050,
            easing: Easing.out(Easing.ease),
            useNativeDriver,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0,
            duration: 1050,
            easing: Easing.in(Easing.ease),
            useNativeDriver,
          }),
        ]),
      );
      pulseLoop.start();
    }

    return () => {
      spinLoop.stop();
      pulseLoop?.stop();
    };
  }, [isBranded, pulseAnim, spinAnim]);

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  if (isBranded) {
    const pulseScale = pulseAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.94, 1.15],
    });
    const pulseOpacity = pulseAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.32, 0.06],
    });

    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={label ?? 'Đang tải'}
        className={cn('flex-1 items-center justify-center gap-3.5 py-6', className)}
      >
        <View className="h-[72px] w-[72px] items-center justify-center">
          <Animated.View
            style={{
              position: 'absolute',
              width: 72,
              height: 72,
              borderRadius: 36,
              backgroundColor: colors.primary.soft,
              transform: [{ scale: pulseScale }],
              opacity: pulseOpacity,
            }}
          />
          <Animated.View
            style={{
              position: 'absolute',
              width: 68,
              height: 68,
              transform: [{ rotate }],
            }}
          >
            <Svg width={68} height={68} viewBox="0 0 68 68">
              <Circle
                cx={34}
                cy={34}
                r={30}
                stroke={colors.primary.soft}
                strokeWidth={2.8}
                fill="none"
              />
              <Circle
                cx={34}
                cy={34}
                r={30}
                stroke={colors.primary.DEFAULT}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray="56 140"
                fill="none"
              />
            </Svg>
          </Animated.View>
          <BrandLogo size={42} variant="filled" />
        </View>
        {label ? (
          <Text variant="caption" tone="muted">
            {label}
          </Text>
        ) : null}
      </View>
    );
  }

  const ringSize = size === 'small' ? 20 : 32;
  const strokeWidth = size === 'small' ? 2.4 : 3;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Đang tải'}
      className={cn('items-center justify-center gap-2.5', fill && 'flex-1', className)}
    >
      <Animated.View style={{ width: ringSize, height: ringSize, transform: [{ rotate }] }}>
        <Svg width={ringSize} height={ringSize} viewBox={`0 0 ${ringSize} ${ringSize}`}>
          <Circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            stroke={colors.primary.soft}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={ringSize / 2}
            cy={ringSize / 2}
            r={radius}
            stroke={colors.primary.DEFAULT}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${Math.round(circumference * 0.34)} ${Math.round(circumference)}`}
            fill="none"
          />
        </Svg>
      </Animated.View>
      {label ? (
        <Text variant="caption" tone="muted">
          {label}
        </Text>
      ) : null}
    </View>
  );
}
