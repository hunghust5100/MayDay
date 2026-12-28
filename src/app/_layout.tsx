import '@/global.css';

import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { AlertTriangle, RotateCcw } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { AppProviders } from '@/core/providers';
import { PushNotifications } from '@/features/notifications';
import { PatientIntakeProvider } from '@/features/patient-intake';
import { colors } from '@/shared/theme';
import { Text } from '@/shared/ui';

/**
 * Bắt lỗi render ngoài ý muốn trên toàn ứng dụng để hiện màn khôi phục gọn gàng
 * thay vì văng đóng app đột ngột trên thiết bị thật.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 items-center justify-center bg-bg px-6">
        <View className="w-full max-w-[380px] items-center gap-4 rounded-card border border-border bg-surface p-6">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
            <AlertTriangle size={28} color={colors.danger.DEFAULT} />
          </View>
          <View className="items-center gap-1.5">
            <Text variant="h2" align="center">
              Đã xảy ra lỗi hiển thị
            </Text>
            <Text variant="caption" tone="muted" align="center">
              Một thành phần gặp sự cố ngoài dự kiến. Bạn hãy thử tải lại màn hình.
            </Text>
            {__DEV__ && Boolean(error?.message) && (
              <Text variant="tiny" tone="danger" align="center" className="mt-1">
                {error.message}
              </Text>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => void retry()}
            className="min-h-[46px] w-full flex-row items-center justify-center gap-2 rounded-btn bg-primary px-4 py-2.5 active:opacity-85"
          >
            <RotateCcw size={17} color={colors['on-primary']} />
            <Text weight="semibold" tone="inverse">
              Thử lại
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return (
    <AppProviders>
      <PatientIntakeProvider>
        <PushNotifications>
          <Stack screenOptions={{ headerShown: false }} />
        </PushNotifications>
      </PatientIntakeProvider>
    </AppProviders>
  );
}
