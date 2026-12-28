import { createContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

export type TabBarVisibilityContextValue = {
  hidden: SharedValue<number>;
  dragOffset: SharedValue<number>;
  tabBarHeight: number;
  setTabBarHeight: (height: number) => void;
  reportScroll: (offsetY: number, contentHeight: number, layoutHeight: number) => void;
  showTabBar: () => void;
};

export const TabBarVisibilityContext = createContext<TabBarVisibilityContextValue | null>(null);
