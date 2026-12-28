import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { FormField, PhoneField, useZodForm } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button } from '@/shared/ui';
import { isValidPhone } from '@/shared/utils';

import { AuthScaffold } from '../components/AuthScaffold';
import { TextLink } from '../components/TextLink';
import { ForgotPasswordWebView } from '../components/web/ForgotPasswordWebView';
import { useForgotPassword } from '../hooks/useAuthMutations';
import { useBackToLogin } from '../hooks/useBackToLogin';
import { forgotPasswordSchema } from '../schemas';

/** auth04 — nhập SĐT để nhận OTP, rồi sang màn đặt lại mật khẩu. */
export function ForgotPasswordScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const backToLogin = useBackToLogin();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const forgot = useForgotPassword();
  const form = useZodForm(forgotPasswordSchema, {
    defaultValues: { phone: phone && isValidPhone(phone) ? phone : '' },
  });

  const submit = form.handleSubmit((values) => {
    if (forgot.isPending) return;
    forgot.mutate(values.phone, {
      onSuccess: () => router.push({ pathname: '/reset-password', params: { phone: values.phone } }),
      onError: (error) =>
        applyFieldErrors(
          error,
          form.setError,
          {
            '1001': ['phone', 'Số điện thoại không hợp lệ'],
            '1006': ['phone', 'Bạn gửi yêu cầu quá nhiều lần. Vui lòng thử lại sau'],
            '2004': ['phone', 'Số điện thoại không hợp lệ'],
            '3007': ['phone', 'Số điện thoại chưa được đăng ký'],
          },
          { phone_number: 'phone' },
        ),
    });
  });

  if (isDesktopWeb) {
    return (
      <ForgotPasswordWebView
        control={form.control}
        isPending={forgot.isPending}
        onSubmit={() => submit()}
        onBackToLogin={() => backToLogin()}
      />
    );
  }

  return (
    <AuthScaffold
      title="Quên mật khẩu"
      subtitle="Nhập số điện thoại đã đăng ký để nhận mã OTP."
      onBack={() => backToLogin()}
      footer={<TextLink prompt="Nhớ ra mật khẩu?" label="Đăng nhập" onPress={() => backToLogin()} />}>
      <View className="gap-3 roomy:gap-[18px]">
        <FormField
          control={form.control}
          name="phone"
          render={(field) => (
            <PhoneField label="Số điện thoại" returnKeyType="send" onSubmitEditing={() => submit()} {...field} />
          )}
        />
        <Button title="Gửi mã OTP" fullWidth loading={forgot.isPending} onPress={() => submit()} />
      </View>
    </AuthScaffold>
  );
}
