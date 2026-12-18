import { useLocalSearchParams, useRouter } from 'expo-router';
import { Lock, UserRound } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { Pressable, View, type TextInputInstance } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { secureStorage, STORAGE_KEYS } from '@/core/storage';
import { Checkbox, FormField, PasswordField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Text } from '@/shared/ui';

import { AuthScaffold } from '../components/AuthScaffold';
import { LoginWebLayout } from '../components/LoginWebLayout';
import { useLogin } from '../hooks/useAuthMutations';
import { loginSchema } from '../schemas';

export function LoginScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const passwordRef = useRef<TextInputInstance>(null);
  // Quay về từ đăng ký / đặt lại mật khẩu: điền sẵn SĐT.
  const { phone: presetPhone } = useLocalSearchParams<{ phone?: string }>();
  const login = useLogin();
  const form = useZodForm(loginSchema, {
    defaultValues: { login_identifier: presetPhone ?? '', password: '', remember: true },
  });

  useEffect(() => {
    if (presetPhone) {
      form.reset({ login_identifier: presetPhone, password: '', remember: form.getValues('remember') });
    }
  }, [presetPhone, form]);

  const submit = form.handleSubmit((values) =>
    !login.isPending &&
    login.mutate(values, {
      onError: (error) =>
        applyFieldErrors(error, form.setError, {
          '1006': ['login_identifier', 'Thông tin đăng nhập không hợp lệ'],
          '1007': ['password', 'Tài khoản hoặc mật khẩu không đúng'],
          '2004': ['login_identifier', 'Số điện thoại không hợp lệ'],
          '3007': ['login_identifier', 'Tài khoản chưa được đăng ký'],
          '3008': ['password', 'Mật khẩu không đúng'],
          '3101': ['login_identifier', 'Tài khoản đã bị khóa. Vui lòng liên hệ cơ sở khám.'],
        }),
    }),
  );

  const footerContent = (
    <>
      <Text variant="caption" tone="muted" align="center">
        Chưa có tài khoản?
      </Text>
      <Button
        title="Đăng ký tài khoản bệnh nhân"
        variant="outline"
        fullWidth
        onPress={async () => {
          if (!isDesktopWeb) {
            const hasLogged = await secureStorage.get(STORAGE_KEYS.deviceHasLoggedIn);
            router.push(hasLogged === '1' ? '/(auth)/signup' : '/(auth)/identify');
            return;
          }
          router.push('/signup');
        }}
      />
    </>
  );

  const formContent = (
    <View className="gap-3 roomy:gap-[18px]">
      <FormField
        control={form.control}
        name="login_identifier"
        render={(field) => (
          <TextField
            label="Số điện thoại hoặc tên đăng nhập"
            leftIcon={UserRound}
            placeholder="VD: 0912345678"
            autoFocus={isDesktopWeb}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            {...field}
          />
        )}
      />
      <FormField
        control={form.control}
        name="password"
        render={(field) => (
          <PasswordField
            ref={passwordRef}
            label="Mật khẩu"
            leftIcon={Lock}
            placeholder="Nhập mật khẩu"
            returnKeyType="go"
            onSubmitEditing={() => submit()}
            {...field}
          />
        )}
      />
      <View className="flex-row flex-wrap items-center justify-between gap-x-3">
        <FormField
          control={form.control}
          name="remember"
          render={({ value, onChange }) => (
            <Checkbox label="Ghi nhớ đăng nhập" checked={value} onChange={onChange} />
          )}
        />
        <Pressable
          accessibilityRole="link"
          hitSlop={8}
          className="web:cursor-pointer"
          onPress={() =>
            router.push({ pathname: '/forgot-password', params: { phone: form.getValues('login_identifier') } })
          }
        >
          <Text variant="caption" weight="semibold" tone="primary" className="web:hover:underline">
            Quên mật khẩu?
          </Text>
        </Pressable>
      </View>
      <Button title="Đăng nhập" fullWidth loading={login.isPending} onPress={() => submit()} />
    </View>
  );

  if (isDesktopWeb) {
    return (
      <LoginWebLayout
        title="Đăng nhập"
        subtitle="Nhập số điện thoại hoặc tên đăng nhập để truy cập hệ thống."
        footer={footerContent}
      >
        {formContent}
      </LoginWebLayout>
    );
  }

  return (
    <AuthScaffold
      title="Đăng nhập"
      onBack={
        router.canGoBack()
          ? () => router.back()
          : () => router.replace('/triage')
      }
      footer={footerContent}
    >
      {formContent}
    </AuthScaffold>
  );
}
