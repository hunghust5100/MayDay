import { Lock } from 'lucide-react-native';
import { useRef, type ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { View, type TextInputInstance } from 'react-native';
import type { z } from 'zod';

import { FormField, OtpInput, PasswordField } from '@/shared/form';
import { Button, Text } from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

import type { resetPasswordSchema } from '../../schemas';
import { LoginWebLayout } from '../LoginWebLayout';
import { TextLink } from '../TextLink';

export type ResetPasswordWebViewProps = {
  control: Control<z.input<typeof resetPasswordSchema>>;
  phone: string;
  cooldown: number;
  isResetPending: boolean;
  isResendPending: boolean;
  onSubmit: () => void;
  onResendOtp: () => void;
  onBackToLogin: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Đặt lại mật khẩu Desktop Web (Split-Screen 2 cột nhập OTP & mật khẩu mới). */
export function ResetPasswordWebView({
  control,
  phone,
  cooldown,
  isResetPending,
  isResendPending,
  onSubmit,
  onResendOtp,
  onBackToLogin,
  confirmDialog,
}: ResetPasswordWebViewProps) {
  const newPasswordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);

  return (
    <>
      <LoginWebLayout
        size="default"
        badgeLabel="Đặt lại mật khẩu"
        title="Đặt lại mật khẩu"
        subtitle={`Nhập mã OTP gồm 6 chữ số vừa được gửi tới ${formatPhone(phone)}.`}
        backAction={{ label: 'Quay lại', onPress: onBackToLogin }}
        footer={<TextLink label="Quay lại đăng nhập" onPress={onBackToLogin} />}
      >
        <View className="gap-4">
          <FormField
            control={control}
            name="otp"
            render={(field) => (
              <OtpInput
                label="Mã OTP"
                autoFocus
                onComplete={() => newPasswordRef.current?.focus()}
                {...field}
              />
            )}
          />

          <View className="-mt-1 flex-row items-center justify-between gap-2">
            <Text variant="caption" tone="muted">
              Chưa nhận được mã?
            </Text>
            {cooldown > 0 ? (
              <Text variant="caption" tone="muted">
                Gửi lại mã sau {cooldown}s
              </Text>
            ) : (
              <TextLink
                label={isResendPending ? 'Đang gửi…' : 'Gửi lại mã'}
                onPress={onResendOtp}
              />
            )}
          </View>

          <FormField
            control={control}
            name="new_password"
            render={(field) => (
              <PasswordField
                ref={newPasswordRef}
                label="Mật khẩu mới"
                leftIcon={Lock}
                placeholder="Tối thiểu 6 ký tự"
                autoComplete="new-password"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => confirmPasswordRef.current?.focus()}
                {...field}
              />
            )}
          />

          <FormField
            control={control}
            name="confirm_password"
            render={(field) => (
              <PasswordField
                ref={confirmPasswordRef}
                label="Nhập lại mật khẩu mới"
                leftIcon={Lock}
                autoComplete="new-password"
                returnKeyType="go"
                onSubmitEditing={onSubmit}
                {...field}
              />
            )}
          />

          <Button
            title="Đặt lại mật khẩu"
            fullWidth
            loading={isResetPending}
            disabled={isResendPending}
            onPress={onSubmit}
          />
        </View>
      </LoginWebLayout>
      {confirmDialog}
    </>
  );
}
