import { Redirect, useLocalSearchParams } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { View, type TextInputInstance } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { FormField, OtpInput, PasswordField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { Button, Text, toast } from '@/shared/ui';
import { formatPhone, isValidPhone } from '@/shared/utils';

import { AuthScaffold } from '../components/AuthScaffold';
import { TextLink } from '../components/TextLink';
import { ResetPasswordWebView } from '../components/web/ResetPasswordWebView';
import { useForgotPassword, useResetPassword } from '../hooks/useAuthMutations';
import { useBackToLogin } from '../hooks/useBackToLogin';
import { resetPasswordSchema } from '../schemas';

const RESEND_SECONDS = 60;

/** auth05 — nhập OTP + mật khẩu mới. */
export function ResetPasswordScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const backToLogin = useBackToLogin();
  const { phone = '' } = useLocalSearchParams<{ phone?: string }>();
  const reset = useResetPassword();
  const resend = useForgotPassword();
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const newPasswordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);
  const form = useZodForm(resetPasswordSchema, {
    defaultValues: { otp: '', new_password: '', confirm_password: '' },
  });
  const { isDirty } = useFormState({ control: form.control });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(isDirty);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const resendOtp = () =>
    !resend.isPending &&
    !reset.isPending &&
    resend.mutate(phone, {
      onSuccess: () => {
        setCooldown(RESEND_SECONDS);
        form.resetField('otp');
        toast.success('Đã gửi lại mã OTP.');
      },
      onError: (error) => applyFieldErrors(error, form.setError, {}),
    });

  const submit = form.handleSubmit((values) => {
    if (reset.isPending) return;
    reset.mutate(
      {
        phone_number: phone,
        reset_token: values.otp,
        new_password: values.new_password,
        confirm_password: values.confirm_password,
      },
      {
        onSuccess: () => {
          allowExit();
          toast.success('Đặt lại mật khẩu thành công. Mời bạn đăng nhập.');
          backToLogin(phone);
        },
        onError: (error) =>
          applyFieldErrors(
            error,
            form.setError,
            {
              '1001': ['confirm_password', 'Mật khẩu xác nhận không khớp'],
              '1008': ['otp', 'Mã xác thực không hợp lệ hoặc đã hết hạn'],
              '3004': ['otp', 'Mã OTP không đúng'],
              '3005': ['otp', 'Mã OTP đã hết hạn, vui lòng gửi lại mã'],
            },
            { reset_token: 'otp' },
          ),
      },
    );
  });

  if (!isValidPhone(phone)) return <Redirect href="/forgot-password" />;

  if (isDesktopWeb) {
    return (
      <ResetPasswordWebView
        control={form.control}
        phone={phone}
        cooldown={cooldown}
        isResetPending={reset.isPending}
        isResendPending={resend.isPending}
        onSubmit={() => submit()}
        onResendOtp={resendOtp}
        onBackToLogin={() => guardAction(() => backToLogin())}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <AuthScaffold
      title="Đặt lại mật khẩu"
      subtitle={`Nhập mã OTP gồm 6 chữ số vừa được gửi tới ${formatPhone(phone)}.`}
      onBack={() => backToLogin()}
      footer={<TextLink label="Quay lại đăng nhập" onPress={() => backToLogin()} />}
    >
      <View className="gap-3 roomy:gap-[18px]">
        <FormField
          control={form.control}
          name="otp"
          render={(field) => <OtpInput label="Mã OTP" {...field} />}
        />
        <View className="-mt-2 flex-row items-center justify-end">
          {cooldown > 0 ? (
            <Text variant="caption" tone="muted">
              Gửi lại mã sau {cooldown}s
            </Text>
          ) : (
            <TextLink label={resend.isPending ? 'Đang gửi…' : 'Gửi lại mã'} onPress={resendOtp} />
          )}
        </View>
        <FormField
          control={form.control}
          name="new_password"
          render={(field) => (
            <PasswordField
              ref={newPasswordRef}
              label="Mật khẩu mới"
              leftIcon={Lock}
              placeholder="Tối thiểu 8 ký tự"
              autoComplete="new-password"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => confirmPasswordRef.current?.focus()}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="confirm_password"
          render={(field) => (
            <PasswordField
              ref={confirmPasswordRef}
              label="Nhập lại mật khẩu mới"
              leftIcon={Lock}
              autoComplete="new-password"
              returnKeyType="go"
              onSubmitEditing={() => submit()}
              {...field}
            />
          )}
        />
        <Button
          title="Đặt lại mật khẩu"
          fullWidth
          loading={reset.isPending}
          disabled={resend.isPending}
          onPress={() => submit()}
        />
      </View>
      {confirmDialog}
    </AuthScaffold>
  );
}
