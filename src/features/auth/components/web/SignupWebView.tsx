import { Lock, UserRound } from 'lucide-react-native';
import { useRef, type ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { View, type TextInputInstance } from 'react-native';
import type { z } from 'zod';

import { GENDER_OPTIONS } from '@/shared/constants';
import {
  FormField,
  NumberField,
  PasswordField,
  PhoneField,
  RadioGroup,
  TextField,
} from '@/shared/form';
import { Badge, Button, Text } from '@/shared/ui';

import type { signupSchema } from '../../schemas';
import { LoginWebLayout } from '../LoginWebLayout';
import { TextLink } from '../TextLink';

export type SignupWebViewProps = {
  control: Control<z.input<typeof signupSchema>>;
  hisPatientCode?: string | null;
  isSubmitting: boolean;
  onSubmit: () => void;
  onBack: () => void;
  onBackToLogin: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Đăng ký tài khoản Desktop Web (Split-Screen 2 cột, form lưới 2 cột). */
export function SignupWebView({
  control,
  hisPatientCode,
  isSubmitting,
  onSubmit,
  onBack,
  onBackToLogin,
  confirmDialog,
}: SignupWebViewProps) {
  const phoneRef = useRef<TextInputInstance>(null);
  const yearRef = useRef<TextInputInstance>(null);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  return (
    <>
      <LoginWebLayout
        size="wide"
        badgeLabel="Đăng ký bệnh nhân"
        title="Tạo tài khoản"
        subtitle={
          hisPatientCode
            ? `Liên kết mã HIS: ${hisPatientCode} · Hoàn tất thông tin để bắt đầu khai báo bệnh án.`
            : 'Điền thông tin cơ bản để tạo tài khoản và bắt đầu khai báo hồ sơ bệnh án.'
        }
        backAction={{ label: 'Quay lại', onPress: onBack }}
        footer={<TextLink prompt="Đã có tài khoản?" label="Đăng nhập" onPress={onBackToLogin} />}
      >
        <View className="gap-4">
          {hisPatientCode ? (
            <View className="flex-row items-center justify-between rounded-input bg-primary-soft px-3.5 py-2.5">
              <Text variant="caption" tone="primary" weight="semibold">
                Mã bệnh nhân HIS đã nhập
              </Text>
              <Badge label={hisPatientCode} tone="primary" dot={false} />
            </View>
          ) : null}

          <View className="flex-row items-start gap-4">
            <View className="min-w-0 flex-1">
              <FormField
                control={control}
                name="full_name"
                render={(field) => (
                  <TextField
                    label="Họ và tên"
                    required
                    leftIcon={UserRound}
                    placeholder="VD: Nguyễn Thị M."
                    autoFocus
                    autoCapitalize="words"
                    autoComplete="name"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => phoneRef.current?.focus()}
                    {...field}
                  />
                )}
              />
            </View>
            <View className="min-w-0 flex-1">
              <FormField
                control={control}
                name="phone_number"
                render={(field) => (
                  <PhoneField
                    ref={phoneRef}
                    label="Số điện thoại"
                    required
                    hint="Dùng để đăng nhập và nhận thông báo"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => yearRef.current?.focus()}
                    {...field}
                  />
                )}
              />
            </View>
          </View>

          <View className="flex-row items-start gap-4">
            <View className="min-w-0 flex-1">
              <FormField
                control={control}
                name="gender"
                render={({ value, onChange, error }) => (
                  <RadioGroup
                    label="Giới tính"
                    direction="row"
                    options={GENDER_OPTIONS}
                    value={value}
                    onChange={onChange}
                    error={error}
                  />
                )}
              />
            </View>
            <View className="min-w-0 flex-1">
              <FormField
                control={control}
                name="year_of_birth"
                render={(field) => (
                  <NumberField
                    ref={yearRef}
                    label="Năm sinh"
                    placeholder="VD: 1991"
                    maxLength={4}
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => usernameRef.current?.focus()}
                    {...field}
                  />
                )}
              />
            </View>
          </View>

          <FormField
            control={control}
            name="username"
            render={(field) => (
              <TextField
                ref={usernameRef}
                label="Tên đăng nhập (tùy chọn)"
                placeholder="Bỏ trống sẽ dùng số điện thoại"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
                {...field}
              />
            )}
          />

          <View className="flex-row items-start gap-4">
            <View className="min-w-0 flex-1">
              <FormField
                control={control}
                name="password"
                render={(field) => (
                  <PasswordField
                    ref={passwordRef}
                    label="Mật khẩu"
                    required
                    leftIcon={Lock}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete="new-password"
                    returnKeyType="next"
                    submitBehavior="submit"
                    onSubmitEditing={() => confirmRef.current?.focus()}
                    {...field}
                  />
                )}
              />
            </View>
            <View className="min-w-0 flex-1">
              <FormField
                control={control}
                name="confirm_password"
                render={(field) => (
                  <PasswordField
                    ref={confirmRef}
                    label="Nhập lại mật khẩu"
                    required
                    leftIcon={Lock}
                    autoComplete="new-password"
                    returnKeyType="go"
                    onSubmitEditing={onSubmit}
                    {...field}
                  />
                )}
              />
            </View>
          </View>

          <Button
            title="Đăng ký và tiếp tục"
            fullWidth
            loading={isSubmitting}
            onPress={onSubmit}
            className="mt-1"
          />
        </View>
      </LoginWebLayout>
      {confirmDialog}
    </>
  );
}
