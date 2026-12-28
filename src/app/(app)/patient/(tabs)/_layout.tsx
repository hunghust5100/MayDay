import { TopTabs } from 'expo-router/js-top-tabs';
import { Activity, Bell, ClipboardList, House, UserRound } from 'lucide-react-native';

import { useLayoutMode } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import { AppTabsLayout, TabBar, TabScene } from '@/shared/ui';

/** Thanh tab dưới đáy — vuốt chuyển tab có khóa góc nghiêng bằng RNGH + Reanimated (ẩn trên Desktop Web). */
export default function PatientTabsLayout() {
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
        options={{ title: 'Trang chủ', tabBarIcon: ({ color }) => <House color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="records"
        options={{ title: 'Bệnh án', tabBarIcon: ({ color }) => <ClipboardList color={color} size={24} /> }}
      />
      <TopTabs.Screen
        name="tracking"
        options={{ title: 'Theo dõi', tabBarIcon: ({ color }) => <Activity color={color} size={24} /> }}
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
