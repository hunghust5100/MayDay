import '@/global.css';

import { Stack } from 'expo-router';

import { AppProviders } from '@/core/providers';
import { PushNotifications } from '@/features/notifications';
import { PatientIntakeProvider } from '@/features/patient-intake';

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
