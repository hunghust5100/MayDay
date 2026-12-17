import type { BottomTabBarProps, JSTabsProps } from 'expo-router/tabs';
import { useIsFocused } from 'expo-router';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { ScreenAboveTabBarContext } from '../screen/Screen';
import { Text } from '../text/Text';
import { TabBarVisibilityContext } from './tab-bar-context';

type TabsLayoutProps = Parameters<NonNullable<JSTabsProps['layout']>>[0];

export function TabScene({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  return (
    <ScreenAboveTabBarContext.Provider value>
      {Platform.OS === 'web'
        // Retain tab state while keeping inactive controls out of keyboard navigation.
        ? <View style={{ flex: 1, display: focused ? 'flex' : 'none' }}>{children}</View>
        : children}
    </ScreenAboveTabBarContext.Provider>
  );
}

/**
 * Bọc navigator `<Tabs layout={AppTabsLayout}>`:
 * - Vuốt trái/phải để chuyển giữa các tab đang hiển thị (native).
 * - Cung cấp `TabBarVisibilityContext` để cuộn xuống tự ẩn TabBar, cuộn lên / đổi tab hiện lại.
 */
export function AppTabsLayout({ state, descriptors, navigation, children }: TabsLayoutProps) {
  const insets = useSafeAreaInsets();
  const { keyboardVisible } = useKeyboardHeight();
  const [tabBarHeight, setTabBarHeight] = useState(() => 64 + Math.max(insets.bottom, 8));
  const hidden = useSharedValue(0);
  const isHiddenRef = useRef(false);
  const lastYRef = useRef(0);
  const accumRef = useRef(0);

  const showTabBar = useCallback(() => {
    accumRef.current = 0;
    if (!isHiddenRef.current) return;
    isHiddenRef.current = false;
    hidden.set(withTiming(0, { duration: 180 }));
  }, [hidden]);

  const hideTabBar = useCallback(() => {
    accumRef.current = 0;
    if (isHiddenRef.current) return;
    isHiddenRef.current = true;
    hidden.set(withTiming(1, { duration: 200 }));
  }, [hidden]);

  useEffect(() => {
    if (keyboardVisible) {
      hideTabBar();
    } else {
      showTabBar();
    }
  }, [keyboardVisible, hideTabBar, showTabBar]);

  useEffect(() => {
    lastYRef.current = 0;
    if (!keyboardVisible) showTabBar();
  }, [state.index, keyboardVisible, showTabBar]);

  const reportScroll = useCallback(
    (offsetY: number, contentHeight: number, layoutHeight: number) => {
      if (keyboardVisible) return;
      if (offsetY <= 4) {
        lastYRef.current = offsetY;
        showTabBar();
        return;
      }
      if (contentHeight > 0 && layoutHeight > 0 && offsetY + layoutHeight >= contentHeight - 20) {
        lastYRef.current = offsetY;
        return;
      }
      const dy = offsetY - lastYRef.current;
      lastYRef.current = offsetY;
      if ((dy > 0 && accumRef.current < 0) || (dy < 0 && accumRef.current > 0)) {
        accumRef.current = 0;
      }
      accumRef.current += dy;
      if (accumRef.current > 24 && !isHiddenRef.current) {
        hideTabBar();
      } else if (accumRef.current < -12 && isHiddenRef.current) {
        showTabBar();
      }
    },
    [keyboardVisible, hideTabBar, showTabBar],
  );

  const visibleRoutes = useMemo(
    () =>
      state.routes.filter(
        (route) => StyleSheet.flatten(descriptors[route.key]?.options.tabBarItemStyle)?.display !== 'none',
      ),
    [state.routes, descriptors],
  );

  const currentRouteKey = state.routes[state.index]?.key;

  const stepTab = useCallback(
    (delta: -1 | 1) => {
      const currentPos = visibleRoutes.findIndex((route) => route.key === currentRouteKey);
      if (currentPos < 0) return;
      const target = visibleRoutes[currentPos + delta];
      if (target) navigation.navigate(target.name);
    },
    [visibleRoutes, currentRouteKey, navigation],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(Platform.OS !== 'web' && visibleRoutes.length > 1)
        .activeOffsetX([-24, 24])
        .failOffsetY([-14, 14])
        .onEnd((event) => {
          if (event.translationX < -60 || event.velocityX < -500) {
            runOnJS(stepTab)(1);
          } else if (event.translationX > 60 || event.velocityX > 500) {
            runOnJS(stepTab)(-1);
          }
        }),
    [visibleRoutes.length, stepTab],
  );

  const contextValue = useMemo(
    () => ({
      hidden,
      tabBarHeight,
      setTabBarHeight,
      reportScroll,
      showTabBar,
    }),
    [hidden, tabBarHeight, reportScroll, showTabBar],
  );

  return (
    <TabBarVisibilityContext.Provider value={contextValue}>
      <GestureDetector gesture={panGesture}>
        <View style={{ flex: 1 }}>{children}</View>
      </GestureDetector>
    </TabBarVisibilityContext.Provider>
  );
}

/**
 * Thanh tab dưới đáy theo thiết kế: nền trắng, viền trên, tab đang chọn màu primary, có huy hiệu số.
 * Dùng: `<Tabs tabBar={(props) => <TabBar {...props} />}>`; icon khai báo qua `options.tabBarIcon`,
 * số đếm qua `options.tabBarBadge`; ẩn tab bằng `href: null`.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const visibility = useContext(TabBarVisibilityContext);
  const measuredRef = useRef(64 + Math.max(insets.bottom, 8));

  const animatedStyle = useAnimatedStyle(() => {
    if (!visibility || Platform.OS === 'web') return {};
    return {
      transform: [{ translateY: visibility.hidden.value * (visibility.tabBarHeight + 12) }],
    };
  }, [visibility]);

  return (
    <Animated.View
      onLayout={(event) => {
        const nextHeight = Math.round(event.nativeEvent.layout.height);
        if (nextHeight > 0 && Math.abs(nextHeight - measuredRef.current) > 1) {
          measuredRef.current = nextHeight;
          visibility?.setTabBarHeight(nextHeight);
        }
      }}
      className="border-t border-border bg-surface pt-1 roomy:pt-2"
      style={[
        Platform.OS !== 'web' && visibility ? styles.floating : undefined,
        {
          backgroundColor: colors.surface,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
        animatedStyle,
      ]}
    >
      <View className="w-full max-w-[720px] flex-row self-center">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          if (StyleSheet.flatten(options.tabBarItemStyle)?.display === 'none') return null;

          const focused = state.index === index;
          const color = focused ? colors.primary.DEFAULT : colors.subtle;
          const label =
            typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
          const badge = options.tabBarBadge;

          const onPress = () => {
            visibility?.showTabBar();
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              className="min-h-[48px] min-w-0 flex-1 items-center gap-0.5 py-1 roomy:gap-1"
            >
              <View
                className={cn(
                  'h-7 w-11 items-center justify-center rounded-full',
                  focused && 'bg-primary-soft',
                )}
              >
                {options.tabBarIcon?.({ focused, color, size: 21 })}
                {badge !== undefined && badge !== null && badge !== 0 && (
                  <View className="absolute -right-2.5 -top-1.5 h-4 min-w-4 items-center justify-center rounded-full border-2 border-surface bg-danger px-1">
                    <Text className="font-sans-bold text-[9px] leading-3 text-on-primary">{badge}</Text>
                  </View>
                )}
              </View>
              <Text
                variant="tiny"
                align="center"
                numberOfLines={2}
                weight={focused ? 'bold' : 'medium'}
                style={{ color }}
                className="w-full px-0.5 text-[11px]"
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  floating: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
  },
});
