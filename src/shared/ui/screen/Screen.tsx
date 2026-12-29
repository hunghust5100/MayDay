import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardHeight } from '@/shared/hooks/useKeyboardHeight';
import { cn } from '@/shared/utils';

import { TabBarVisibilityContext } from '../tab-bar/tab-bar-context';

export type MeasurableNode = {
  measureInWindow?: (callback: (x: number, y: number, width: number, height: number) => void) => void;
};

export const ScreenNoticeContext = createContext<ReactNode>(null);
export const ScreenAboveTabBarContext = createContext(false);
export const ScreenScrollContext = createContext<{ scrollToNode: (node: MeasurableNode | null) => void } | null>(null);

export type ScreenProps = {
  children: ReactNode;
  /** Nội dung cuộn được (mặc định có). Danh sách dùng FlatList thì đặt `false`. */
  scroll?: boolean;
  /** Lề ngang theo chiều rộng màn hình (mặc định có). */
  padded?: boolean;
  /** Phần cố định phía trên vùng cuộn (VD AppHeader). */
  header?: ReactNode;
  /** Phần cố định dưới đáy (VD nút hành động chính). */
  footer?: ReactNode;
  /** Bỏ vùng an toàn phía trên khi màn hình đã có header của navigator. */
  safeTop?: boolean;
  className?: string;
  contentClassName?: string;
  refreshControl?: ScrollViewProps['refreshControl'];
  onScroll?: ScrollViewProps['onScroll'];
};

/** Khung màn hình chuẩn: nền, vùng an toàn, cuộn, tránh bàn phím che ô nhập. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  header,
  footer,
  safeTop = true,
  className,
  contentClassName,
  refreshControl,
  onScroll,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const { keyboardVisible, keyboardScreenY } = useKeyboardHeight();
  const notice = useContext(ScreenNoticeContext);
  const aboveTabBar = useContext(ScreenAboveTabBarContext);
  const tabBarVisibility = useContext(TabBarVisibilityContext);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollOffsetRef = useRef(0);
  const focusedNodeRef = useRef<MeasurableNode | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyboardScreenYRef = useRef(keyboardScreenY);
  useEffect(() => {
    keyboardScreenYRef.current = keyboardScreenY;
  }, [keyboardScreenY]);

  const bottomInset = aboveTabBar || keyboardVisible ? 0 : insets.bottom;
  const tabBarPadding =
    Platform.OS !== 'web' && aboveTabBar && tabBarVisibility && !footer && !keyboardVisible
      ? tabBarVisibility.tabBarHeight
      : 0;
  const padX = padded ? 'px-3 roomy:px-5' : '';
  const contentWidth = Platform.OS === 'web' ? 'w-full max-w-[1100px] self-center' : '';

  const performScrollToNode = useCallback(
    (node: MeasurableNode | null, delayMs = 120) => {
      if (!scroll || !node || !scrollRef.current || Platform.OS === 'web') return;
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = setTimeout(() => {
        scrollTimerRef.current = null;
        const sv = scrollRef.current;
        const svMeasurable = sv as unknown as MeasurableNode | null;
        if (!sv || typeof node.measureInWindow !== 'function' || typeof svMeasurable?.measureInWindow !== 'function') return;
        node.measureInWindow((_nx, nodeY, _nw, nodeH) => {
          svMeasurable.measureInWindow?.((_sx, scrollY, _sw, scrollH) => {
            if (!scrollH) return;
            const visibleBottom =
              keyboardScreenYRef.current > 0
                ? Math.min(scrollY + scrollH, keyboardScreenYRef.current)
                : scrollY + scrollH;
            const bottomLimit = visibleBottom - 24;
            const topLimit = scrollY + 12;
            if (nodeY + nodeH > bottomLimit) {
              const delta = nodeY + nodeH - bottomLimit;
              sv.scrollTo({ y: Math.max(0, scrollOffsetRef.current + delta), animated: true });
            } else if (nodeY < topLimit) {
              const delta = topLimit - nodeY;
              sv.scrollTo({ y: Math.max(0, scrollOffsetRef.current - delta), animated: true });
            }
          });
        });
      }, delayMs);
    },
    [scroll],
  );

  const scrollToNode = useCallback(
    (node: MeasurableNode | null) => {
      focusedNodeRef.current = node;
      performScrollToNode(node, 140);
    },
    [performScrollToNode],
  );

  useEffect(() => {
    if (!scroll || Platform.OS === 'web') return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      if (event.endCoordinates?.screenY) {
        keyboardScreenYRef.current = event.endCoordinates.screenY;
      }
      if (focusedNodeRef.current) {
        performScrollToNode(focusedNodeRef.current, 90);
      }
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardScreenYRef.current = 0;
      focusedNodeRef.current = null;
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [scroll, performScrollToNode]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    scrollOffsetRef.current = contentOffset.y;
    if (aboveTabBar && tabBarVisibility) {
      tabBarVisibility.reportScroll(contentOffset.y, contentSize.height, layoutMeasurement.height);
    }
    onScroll?.(event);
  };

  return (
    <ScreenScrollContext.Provider value={scroll ? { scrollToNode } : null}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        className={cn('flex-1 bg-bg', className)}
        style={{ paddingTop: safeTop ? insets.top : 0, paddingLeft: insets.left, paddingRight: insets.right }}>
        {notice}
        {header && <View className={cn(padX, contentWidth)}>{header}</View>}
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerClassName={cn('grow pb-4 roomy:pb-6', padX, contentWidth, contentClassName)}
            contentContainerStyle={tabBarPadding > 0 ? { paddingBottom: tabBarPadding + 16 } : undefined}
            keyboardShouldPersistTaps="handled"
            directionalLockEnabled
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={handleScroll}
            refreshControl={refreshControl}>
            <View className="flex-1">{children}</View>
            {footer ? (
              <View className="pt-4" style={bottomInset > 0 ? { paddingBottom: bottomInset } : undefined}>
                {footer}
              </View>
            ) : null}
          </ScrollView>
        ) : (
          <View className={cn('flex-1', padX, contentWidth, contentClassName)}>{children}</View>
        )}
        {!scroll && footer ? (
          <View
            className={cn('border-t border-border bg-surface pt-2 roomy:pt-3', padX)}
            style={{ paddingBottom: Math.max(bottomInset, 12) }}>
            <View className={contentWidth}>{footer}</View>
          </View>
        ) : (!scroll || !footer) && bottomInset > 0 ? (
          <View style={{ height: bottomInset }} />
        ) : null}
      </KeyboardAvoidingView>
    </ScreenScrollContext.Provider>
  );
}
