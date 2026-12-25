import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useLayoutMode } from '@/shared/hooks';
import { AppHeader, Button, Screen, Text } from '@/shared/ui';

import { AccountOptions } from '../components/AccountOptions';
import { IdentifyStepWebView } from '../components/web/IdentifyStepWebView';
import { usePatientIntake } from '../store/PatientIntakeContext';
import { canRegisterPatient } from '../utils/registration';

export function IdentifyStepScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, hydrated, patchIdentity } = usePatientIntake();
  const mode = draft.identity.visitMode;

  const canContinue = hydrated && (mode === 'returning' || canRegisterPatient(draft.identity));

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/triage');
  };

  const handleContinue = () => {
    if (!canContinue) return;
    if (mode !== 'returning') {
      patchIdentity({ hisPatientCode: mode === 'with_his' ? draft.identity.hisPatientCode.trim() : '' });
      router.push('/(auth)/signup');
    } else {
      router.push('/(auth)/login');
    }
  };

  if (isDesktopWeb) {
    return (
      <IdentifyStepWebView
        onContinue={handleContinue}
        canContinue={canContinue}
        onBack={handleBack}
      />
    );
  }

  return (
    <Screen
      header={<AppHeader title="Tài khoản" onBack={handleBack} />}
      footer={
        <Button title="Tiếp tục" fullWidth disabled={!canContinue} onPress={handleContinue} />
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-1.5">
          <Text variant="h1" className="text-[24px] leading-[32px]">
            Bạn đã có tài khoản chưa?
          </Text>
        </View>
        <AccountOptions />
      </View>
    </Screen>
  );
}
