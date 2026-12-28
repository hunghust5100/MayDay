import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { APP_NAME } from '@/shared/constants';
import { colors, shadowStyle } from '@/shared/theme';

import { Text } from '../text/Text';
import { BrandLogo } from './BrandLogo';

export type AppLoadingScreenProps = {
  /** Thông điệp phụ gọn nhẹ bên dưới tên thương hiệu. */
  message?: string;
};

/**
 * Màn hình khởi động / tải dữ liệu thương hiệu MayDay (dùng trên Web khi khởi tạo font & phiên,
 * hoặc làm khung chờ toàn trang). Thiết kế đồng bộ 100% với màn pre-boot trong `public/index.html`.
 */
export function AppLoadingScreen({ message = 'Đang khởi động...' }: AppLoadingScreenProps) {
  const [spinAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(0));
  const [barAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';
    const spinLoop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1300,
        easing: Easing.linear,
        useNativeDriver,
      }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.out(Easing.ease),
          useNativeDriver,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.in(Easing.ease),
          useNativeDriver,
        }),
      ]),
    );
    const barLoop = Animated.loop(
      Animated.timing(barAnim, {
        toValue: 1,
        duration: 1350,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver,
      }),
    );

    spinLoop.start();
    pulseLoop.start();
    barLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
      barLoop.stop();
    };
  }, [barAnim, pulseAnim, spinAnim]);

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.18],
  });
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.06],
  });
  const barTranslate = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-72, 168],
  });

  return (
    <View className="flex-1 items-center justify-center bg-bg px-6">
      <View className="items-center gap-5">
        {/* Biểu tượng MayDay + vòng xoay nhịp mượt */}
        <View className="h-[112px] w-[112px] items-center justify-center">
          <Animated.View
            style={{
              position: 'absolute',
              width: 108,
              height: 108,
              borderRadius: 54,
              backgroundColor: colors.primary.soft,
              transform: [{ scale: pulseScale }],
              opacity: pulseOpacity,
            }}
          />
          <Animated.View
            style={{
              position: 'absolute',
              width: 104,
              height: 104,
              transform: [{ rotate }],
            }}
          >
            <Svg width={104} height={104} viewBox="0 0 104 104">
              <Circle
                cx={52}
                cy={52}
                r={48}
                stroke={colors.primary.soft}
                strokeWidth={3}
                fill="none"
              />
              <Circle
                cx={52}
                cy={52}
                r={48}
                stroke={colors.primary.DEFAULT}
                strokeWidth={3.2}
                strokeLinecap="round"
                strokeDasharray="88 220"
                fill="none"
              />
            </Svg>
          </Animated.View>
          <View style={shadowStyle.primary} className="rounded-[20px]">
            <BrandLogo size={72} variant="filled" />
          </View>
        </View>

        <View className="items-center gap-1.5">
          <Text className="font-sans-extrabold text-[22px] tracking-[-0.3px] text-primary-strong">
            {APP_NAME}
          </Text>
          {message ? (
            <Text variant="caption" tone="muted">
              {message}
            </Text>
          ) : null}
        </View>

        {/* Thanh tiến độ mượt */}
        <View className="h-1.5 w-[160px] overflow-hidden rounded-full bg-primary-soft">
          <Animated.View
            style={{
              width: 68,
              height: 6,
              borderRadius: 999,
              backgroundColor: colors.primary.DEFAULT,
              transform: [{ translateX: barTranslate }],
            }}
          />
        </View>
      </View>
    </View>
  );
}
