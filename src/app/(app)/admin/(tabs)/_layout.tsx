import { TopTabs } from 'expo-router/js-top-tabs';
import { Building2, LayoutGrid, ShieldCheck, UserRound, UsersRound } from 'lucide-react-native';

import { useLayoutMode } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import { AppTabsLayout, TabBar, TabScene } from '@/shared/ui';

/** Thanh tab dưới đáy — vuốt chuyển tab có khóa góc nghiêng bằng RNGH + Reanimated (ẩn trên Desktop Web). */
export default function AdminTabsLayout() {
  const { isDesktopWeb } = useLayoutMode();

  return (
    <TopTabs
      tabBarPosition="bottom"
      layout={AppTabsLayout}
      tabBar={isDesktopWeb ? () => null : (props) => <TabBar {...props} />}
      screenLayout={({ children }) => <TabScene>{children}</TabScene>}
      screenOptions={{
        swipeEnabled: false,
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
        name="users"
        options={{ title: 'Người dùng', tabBarIcon: ({ color }) => <UsersRound color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="rbac"
        options={{ title: 'Phân quyền', tabBarIcon: ({ color }) => <ShieldCheck color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="facilities"
        options={{ title: 'Cơ sở', tabBarIcon: ({ color }) => <Building2 color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="account"
        options={{ title: 'Tài khoản', tabBarIcon: ({ color }) => <UserRound color={color} size={24} /> }}
      />
    </TopTabs>
  );
}
