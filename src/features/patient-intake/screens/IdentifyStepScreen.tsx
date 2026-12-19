import { useRouter } from 'expo-router';
import { UserCheck, UserPlus } from 'lucide-react-native';
import { View } from 'react-native';

import { TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Icon, Screen, Text, toast } from '@/shared/ui';

import { SelectableOptionCard } from '../components/SelectableOptionCard';
import { StepProgressHeader } from '../components/StepProgressHeader';
import { IdentifyStepWebView } from '../components/web/IdentifyStepWebView';
import { usePatientIntake } from '../store/PatientIntakeContext';

/**
 * Màn 1.1 (bên trái Slide 4): Chỉ hiển thị ở lần đầu dùng app trên máy.
 * - Chọn "Lần đầu — tạo hồ sơ mới" + nhập mã HIS (nếu có) -> sang Sign-up -> auto-login -> Màn 1.2.
 * - Chọn "Đã khám / Đã có tài khoản" -> sang Màn Login.
 */
export function IdentifyStepScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const { draft, patchIdentity } = usePatientIntake();
  const mode = draft.identity.visitMode;

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/triage');
  };

  const handleContinue = () => {
    if (!mode) {
      toast.info('Vui lòng chọn một trong hai hình thức để tiếp tục.');
      return;
    }
    if (mode === 'first_time') {
      router.push('/(auth)/signup');
      return;
    }
    router.push('/(auth)/login');
  };

  const handleLoginShortcut = () => {
    patchIdentity({ visitMode: 'returning' });
    router.push('/(auth)/login');
  };

  if (isDesktopWeb) {
    return (
      <IdentifyStepWebView
        mode={mode}
        hisPatientCode={draft.identity.hisPatientCode}
        onSelectMode={(visitMode) => patchIdentity({ visitMode })}
        onChangeHisCode={(hisPatientCode) => patchIdentity({ hisPatientCode })}
        onContinue={handleContinue}
        onLoginShortcut={handleLoginShortcut}
        onBack={handleBack}
      />
    );
  }

  return (
    <Screen
      header={
        <StepProgressHeader
          stepLabel="BƯỚC 1/4 · ĐỊNH DANH"
          progress={0.25}
          savedLabel={null}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/triage'))}
        />
      }
      footer={
        <View className="gap-2">
          <Button title="Tiếp tục" fullWidth onPress={handleContinue} />
          <Button
            title="Tôi đã có tài khoản — Đăng nhập"
            variant="ghost"
            fullWidth
            onPress={() => {
              patchIdentity({ visitMode: 'returning' });
              router.push('/(auth)/login');
            }}
          />
        </View>
      }
    >
      <View className="gap-4 pb-6 pt-2">
        <View className="gap-1.5">
          <Text variant="h1" className="text-[24px] leading-[32px]">
            Bạn đã từng khám tại viện chưa?
          </Text>
          <Text tone="muted" className="text-[15px] leading-[22px]">
            Nếu bạn mới dùng ứng dụng lần đầu và chưa có tài khoản, chọn “Lần đầu” để tạo tài khoản và hồ sơ định danh.
          </Text>
        </View>

        <View className="gap-3">
          <SelectableOptionCard
            mode="single"
            title="Đã khám — tôi có mã bệnh nhân HIS hoặc đã có tài khoản"
            description="Đối chiếu hồ sơ cũ và đăng nhập vào ứng dụng"
            selected={mode === 'returning'}
            leading={
              <View className="h-9 w-9 items-center justify-center rounded-input bg-primary-soft">
                <Icon as={UserCheck} size={18} color="primary" />
              </View>
            }
            onPress={() => patchIdentity({ visitMode: 'returning' })}
          />

          <SelectableOptionCard
            mode="single"
            title="Lần đầu — tạo tài khoản & hồ sơ mới"
            description="Nhập mã HIS (nếu vừa được cấp tại quầy) rồi đăng ký tài khoản"
            selected={mode === 'first_time'}
            leading={
              <View className="h-9 w-9 items-center justify-center rounded-input bg-primary-soft">
                <Icon as={UserPlus} size={18} color="primary" />
              </View>
            }
            onPress={() => patchIdentity({ visitMode: 'first_time' })}
          />
        </View>

        <Card padding="lg" className="gap-2">
          <TextField
            label="Mã bệnh nhân HIS (tùy chọn)"
            placeholder="VD: DL-2026-01234"
            autoCapitalize="characters"
            hint="Mã in trên sổ khám hoặc phiếu thu của bạn. Có thể bỏ trống nếu chưa có."
            value={draft.identity.hisPatientCode}
            onChange={(hisPatientCode) => patchIdentity({ hisPatientCode })}
          />
        </Card>
      </View>
    </Screen>
  );
}
