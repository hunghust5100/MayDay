import { Tabs } from 'expo-router/tabs';
import { Bell, ClipboardList, LayoutGrid, UserRound, UsersRound } from 'lucide-react-native';

import { useLayoutMode } from '@/shared/hooks';
import { AppTabsLayout, TabBar, TabScene } from '@/shared/ui';

/** Thanh tab dưới đáy — Nhân viên y tế. */
export default function DoctorTabsLayout() {
  const { isDesktopWeb } = useLayoutMode();
  return (
    <Tabs
      layout={AppTabsLayout}
      tabBar={isDesktopWeb ? () => null : (props) => <TabBar {...props} />}
      screenLayout={({ children }) => <TabScene>{children}</TabScene>}
      screenOptions={{ headerShown: false, animation: isDesktopWeb ? 'none' : 'shift' }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Tổng quan', tabBarIcon: ({ color }) => <LayoutGrid color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="records"
        options={{ title: 'Bệnh án', tabBarIcon: ({ color }) => <ClipboardList color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="patients"
        options={{ title: 'Bệnh nhân', tabBarIcon: ({ color }) => <UsersRound color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="notifications"
        options={{ title: 'Thông báo', tabBarIcon: ({ color }) => <Bell color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Tài khoản', tabBarIcon: ({ color }) => <UserRound color={color} size={24} /> }}
      />
    </Tabs>
  );
}
