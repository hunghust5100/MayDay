import { TopTabs } from 'expo-router/js-top-tabs';
import { Bell, ClipboardList, LayoutGrid, UserRound, UsersRound } from 'lucide-react-native';
import { Platform } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import { AppTabsLayout, TabBar, TabScene } from '@/shared/ui';

/** Thanh tab dưới đáy — dùng vuốt native 1:1 qua PagerView (ẩn trên Desktop Web). */
export default function DoctorTabsLayout() {
  const { isDesktopWeb } = useLayoutMode();

  return (
    <TopTabs
      tabBarPosition="bottom"
      layout={AppTabsLayout}
      tabBar={isDesktopWeb ? () => null : (props) => <TabBar {...props} />}
      screenLayout={({ children }) => <TabScene>{children}</TabScene>}
      screenOptions={{
        swipeEnabled: Platform.OS !== 'web',
        animationEnabled: !isDesktopWeb,
        lazy: isDesktopWeb,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <TopTabs.Screen
        name="index"
        options={{ title: 'Tổng quan', tabBarIcon: ({ color }) => <LayoutGrid color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="records"
        options={{ title: 'Bệnh án', tabBarIcon: ({ color }) => <ClipboardList color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="patients"
        options={{ title: 'Bệnh nhân', tabBarIcon: ({ color }) => <UsersRound color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="notifications"
        options={{ title: 'Thông báo', tabBarIcon: ({ color }) => <Bell color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="account"
        options={{ title: 'Tài khoản', tabBarIcon: ({ color }) => <UserRound color={color} size={24} /> }}
      />
    </TopTabs>
  );
}
