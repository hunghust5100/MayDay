import '@/global.css';

import { Stack } from 'expo-router';

import { AppProviders } from '@/core/providers';
import { PushNotifications } from '@/features/notifications';

export default function RootLayout() {
  return (
    <AppProviders>
      <PushNotifications>
        <Stack screenOptions={{ headerShown: false }} />
      </PushNotifications>
    </AppProviders>
  );
}
