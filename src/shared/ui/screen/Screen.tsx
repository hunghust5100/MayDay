import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import {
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
  const notice = useContext(ScreenNoticeContext);
  const aboveTabBar = useContext(ScreenAboveTabBarContext);
  const tabBarVisibility = useContext(TabBarVisibilityContext);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollOffsetRef = useRef(0);

  const bottomInset = aboveTabBar ? 0 : insets.bottom;
  const tabBarPadding = Platform.OS !== 'web' && aboveTabBar && tabBarVisibility && !footer ? tabBarVisibility.tabBarHeight : 0;
  const padX = padded ? 'px-3 roomy:px-5' : '';
  const contentWidth = Platform.OS === 'web' ? 'w-full max-w-[1100px] self-center' : '';

  const scrollToNode = useCallback((node: MeasurableNode | null) => {
    if (!scroll || !node || !scrollRef.current || Platform.OS === 'web') return;
    setTimeout(() => {
      const sv = scrollRef.current;
      const svMeasurable = sv as unknown as MeasurableNode | null;
      if (!sv || typeof node.measureInWindow !== 'function' || typeof svMeasurable?.measureInWindow !== 'function') return;
      node.measureInWindow((_nx, nodeY, _nw, nodeH) => {
        svMeasurable.measureInWindow?.((_sx, scrollY, _sw, scrollH) => {
          if (!scrollH) return;
          const bottomLimit = scrollY + scrollH - 24;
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
    }, 120);
  }, [scroll]);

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
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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
