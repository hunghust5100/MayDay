import type { JSTopTabsProps, MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { useIsFocused } from 'expo-router';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { colors } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { useKeyboardHeight } from '../../hooks/useKeyboardHeight';
import { ScreenAboveTabBarContext } from '../screen/Screen';
import { Text } from '../text/Text';
import { TabBarVisibilityContext } from './tab-bar-context';

type TabsLayoutProps = Parameters<NonNullable<JSTopTabsProps['layout']>>[0];

const SWIPE_ACTIVATE_X = 36;
const SWIPE_FAIL_Y = 14;
const SWIPE_DISTANCE_THRESHOLD = 68;
const SWIPE_VELOCITY_THRESHOLD = 700;
const SWIPE_MIN_VELOCITY_DISTANCE = 28;
const SWIPE_HORIZONTAL_RATIO = 1.4;

export function TabScene({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  const visibility = useContext(TabBarVisibilityContext);
  const dragStyle = useAnimatedStyle(() => {
    if (!visibility || Platform.OS === 'web') return {};
    return { transform: [{ translateX: visibility.dragOffset.value }] };
  }, [visibility]);

  return (
    <ScreenAboveTabBarContext.Provider value>
      {Platform.OS === 'web'
        // Retain tab state while keeping inactive controls out of keyboard navigation.
        ? <View style={{ flex: 1, display: focused ? 'flex' : 'none' }}>{children}</View>
        : <Animated.View style={[{ flex: 1 }, dragStyle]}>{children}</Animated.View>}
    </ScreenAboveTabBarContext.Provider>
  );
}

/**
 * Bọc navigator `<TopTabs tabBarPosition="bottom" layout={AppTabsLayout}>`:
 * - Vuốt chuyển tab qua RNGH v3 + Reanimated (`activeOffsetX: ±36`, `failOffsetY: ±14`)
 *   để cuộn dọc hơi chéo tay không bị nhảy tab nhầm, đồng thời vẫn chuyển tab mượt qua `TopTabs`.
 * - Cung cấp `TabBarVisibilityContext` để cuộn xuống tự ẩn TabBar, cuộn lên / đổi tab hiện lại.
 */
export function AppTabsLayout({ state, descriptors, navigation, children }: TabsLayoutProps) {
  const insets = useSafeAreaInsets();
  const { keyboardVisible } = useKeyboardHeight();
  const [tabBarHeight, setTabBarHeight] = useState(() => 64 + Math.max(insets.bottom, 8));
  const hidden = useSharedValue(0);
  const dragOffset = useSharedValue(0);
  const isHiddenRef = useRef(false);
  const lastYRef = useRef(0);
  const accumRef = useRef(0);

  const visibleRoutes = useMemo(
    () =>
      state.routes.filter((route) => {
        const opts = descriptors[route.key]?.options;
        return !opts?.hidden && StyleSheet.flatten(opts?.tabBarItemStyle)?.display !== 'none';
      }),
    [state.routes, descriptors],
  );
  const currentKey = state.routes[state.index]?.key;
  const visibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((route) => route.key === currentKey),
  );

  const activeIndexValue = useSharedValue(visibleIndex);
  const routeCountValue = useSharedValue(visibleRoutes.length);
  useEffect(() => {
    activeIndexValue.set(visibleIndex);
    routeCountValue.set(visibleRoutes.length);
  }, [visibleIndex, visibleRoutes.length, activeIndexValue, routeCountValue]);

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

  const navigateByIndex = useCallback(
    (nextIndex: number) => {
      const target = visibleRoutes[nextIndex];
      if (!target || target.key === currentKey) return;
      Keyboard.dismiss();
      showTabBar();
      navigation.navigate(target.name, target.params);
    },
    [visibleRoutes, currentKey, showTabBar, navigation],
  );

  const swipeGesture = usePanGesture({
    enabled: Platform.OS !== 'web' && !keyboardVisible && visibleRoutes.length > 1,
    activeOffsetX: [-SWIPE_ACTIVATE_X, SWIPE_ACTIVATE_X],
    failOffsetY: [-SWIPE_FAIL_Y, SWIPE_FAIL_Y],
    onUpdate: (event) => {
      'worklet';
      const tx = event.translationX;
      const atStart = activeIndexValue.value <= 0 && tx > 0;
      const atEnd = activeIndexValue.value >= routeCountValue.value - 1 && tx < 0;
      const damping = atStart || atEnd ? 0.14 : 0.28;
      const maxShift = atStart || atEnd ? 14 : 36;
      const next = tx * damping;
      dragOffset.value = Math.max(-maxShift, Math.min(maxShift, next));
    },
    onDeactivate: (event) => {
      'worklet';
      const tx = event.translationX;
      const ty = event.translationY;
      const vx = event.velocityX;
      const isHorizontal = Math.abs(tx) > Math.abs(ty) * SWIPE_HORIZONTAL_RATIO;
      const passedThreshold =
        Math.abs(tx) >= SWIPE_DISTANCE_THRESHOLD ||
        (Math.abs(vx) >= SWIPE_VELOCITY_THRESHOLD && Math.abs(tx) >= SWIPE_MIN_VELOCITY_DISTANCE);
      if (isHorizontal && passedThreshold) {
        const direction = tx < 0 ? 1 : -1;
        const nextIndex = activeIndexValue.value + direction;
        if (nextIndex >= 0 && nextIndex < routeCountValue.value) {
          scheduleOnRN(navigateByIndex, nextIndex);
        }
      }
      dragOffset.value = withTiming(0, { duration: 150 });
    },
    onFinalize: () => {
      'worklet';
      dragOffset.value = withTiming(0, { duration: 150 });
    },
  });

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

  const contextValue = useMemo(
    () => ({
      hidden,
      dragOffset,
      tabBarHeight,
      setTabBarHeight,
      reportScroll,
      showTabBar,
    }),
    [hidden, dragOffset, tabBarHeight, reportScroll, showTabBar],
  );

  return (
    <TabBarVisibilityContext.Provider value={contextValue}>
      {Platform.OS === 'web' ? (
        <View style={{ flex: 1 }}>{children}</View>
      ) : (
        <GestureDetector gesture={swipeGesture}>
          <View collapsable={false} style={{ flex: 1 }}>
            {children}
          </View>
        </GestureDetector>
      )}
    </TabBarVisibilityContext.Provider>
  );
}

/**
 * Thanh tab dưới đáy theo thiết kế: nền trắng, viền trên, tab đang chọn màu primary, hỗ trợ huy hiệu.
 * Dùng: `<TopTabs tabBarPosition="bottom" tabBar={(props) => <TabBar {...props} />}>`.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: MaterialTopTabBarProps) {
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
          const descriptor = descriptors[route.key];
          if (!descriptor) return null;
          const { options } = descriptor;
          if (options.hidden || StyleSheet.flatten(options.tabBarItemStyle)?.display === 'none') {
            return null;
          }

          const focused = state.index === index;
          const color = focused ? colors.primary.DEFAULT : colors.subtle;
          const label =
            typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? route.name);
          const badgeNode =
            typeof options.tabBarBadge === 'function' ? options.tabBarBadge() : null;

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
                {options.tabBarIcon?.({ focused, color })}
                {badgeNode}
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
