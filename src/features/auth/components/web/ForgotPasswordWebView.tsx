import type { Control } from 'react-hook-form';
import { View } from 'react-native';
import type { z } from 'zod';

import { FormField, PhoneField } from '@/shared/form';
import { Button } from '@/shared/ui';

import type { forgotPasswordSchema } from '../../schemas';
import { LoginWebLayout } from '../LoginWebLayout';
import { TextLink } from '../TextLink';

export type ForgotPasswordWebViewProps = {
  control: Control<z.input<typeof forgotPasswordSchema>>;
  isPending: boolean;
  onSubmit: () => void;
  onBackToLogin: () => void;
};

/** Giao diện Quên mật khẩu Desktop Web (Split-Screen 2 cột đồng nhất với Login). */
export function ForgotPasswordWebView({
  control,
  isPending,
  onSubmit,
  onBackToLogin,
}: ForgotPasswordWebViewProps) {
  return (
    <LoginWebLayout
      size="default"
      badgeLabel="Khôi phục tài khoản"
      title="Quên mật khẩu"
      subtitle="Nhập số điện thoại đã đăng ký để nhận mã OTP."
      backAction={{ label: 'Đăng nhập', onPress: onBackToLogin }}
      footer={<TextLink prompt="Nhớ ra mật khẩu?" label="Đăng nhập" onPress={onBackToLogin} />}
    >
      <View className="gap-4">
        <FormField
          control={control}
          name="phone"
          render={(field) => (
            <PhoneField
              label="Số điện thoại"
              autoFocus
              returnKeyType="send"
              onSubmitEditing={onSubmit}
              {...field}
            />
          )}
        />
        <Button title="Gửi mã OTP" fullWidth loading={isPending} onPress={onSubmit} />
      </View>
    </LoginWebLayout>
  );
}
