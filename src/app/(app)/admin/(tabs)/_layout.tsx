import { Tabs } from 'expo-router/tabs';
import { Building2, LayoutGrid, ShieldCheck, UserRound, UsersRound } from 'lucide-react-native';

import { useLayoutMode } from '@/shared/hooks';
import { AppTabsLayout, TabBar, TabScene } from '@/shared/ui';

/** Thanh tab dưới đáy — Admin (ẩn trên Desktop Web vì đã có Sidebar trái). */
export default function AdminTabsLayout() {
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
        name="users"
        options={{ title: 'Người dùng', tabBarIcon: ({ color }) => <UsersRound color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="rbac"
        options={{ title: 'Phân quyền', tabBarIcon: ({ color }) => <ShieldCheck color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="facilities"
        options={{ title: 'Cơ sở', tabBarIcon: ({ color }) => <Building2 color={color} size={24} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Tài khoản', tabBarIcon: ({ color }) => <UserRound color={color} size={24} /> }}
      />
    </Tabs>
  );
}
