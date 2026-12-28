import { useRouter } from 'expo-router';
import { Info, Lock } from 'lucide-react-native';
import { useRef } from 'react';
import { useFormState } from 'react-hook-form';
import { View, type TextInputInstance } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { getRoleGroup, useSession, type RoleGroup } from '@/core/auth';
import { FormField, PasswordField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Card, Icon, Screen, Text } from '@/shared/ui';

import { ChangePasswordWebView } from '../components/web/ChangePasswordWebView';
import { useChangePassword } from '../hooks/useAuthMutations';
import { changePasswordSchema } from '../schemas';

const ROLE_NAV: Record<
  RoleGroup,
  {
    homeLabel: string;
    homeHref: '/admin' | '/patient' | '/doctor';
    accountLabel: string;
    accountHref: '/admin/account' | '/patient/account' | '/doctor/account';
  }
> = {
  admin: {
    homeLabel: 'Tổng quan',
    homeHref: '/admin',
    accountLabel: 'Tài khoản',
    accountHref: '/admin/account',
  },
  patient: {
    homeLabel: 'Trang chủ',
    homeHref: '/patient',
    accountLabel: 'Hồ sơ & Tài khoản',
    accountHref: '/patient/account',
  },
  staff: {
    homeLabel: 'Trang chủ',
    homeHref: '/doctor',
    accountLabel: 'Tài khoản',
    accountHref: '/doctor/account',
  },
};

/** auth06 — đổi mật khẩu; thành công thì phiên bị thu hồi, quay về đăng nhập. */
export function ChangePasswordScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const auth = useSession();
  const change = useChangePassword();
  const newPasswordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);
  const form = useZodForm(changePasswordSchema, {
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });
  const { isDirty } = useFormState({ control: form.control });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(isDirty);

  const group: RoleGroup =
    auth.status === 'signedIn' ? getRoleGroup(auth.user.role_id, auth.user.role_name) : 'patient';
  const nav = ROLE_NAV[group];

  const submit = form.handleSubmit((values) => {
    if (change.isPending) return;
    change.mutate(values, {
      onSuccess: () => {
        allowExit();
      },
      onError: (error) =>
        applyFieldErrors(error, form.setError, {
          '1007': ['current_password', 'Mật khẩu hiện tại không đúng'],
          '3008': ['current_password', 'Mật khẩu hiện tại không đúng'],
          '3009': ['current_password', 'Mật khẩu hiện tại không đúng'],
        }),
    });
  });

  if (isDesktopWeb && group !== 'staff') {
    return (
      <ChangePasswordWebView
        control={form.control}
        homeLabel={nav.homeLabel}
        accountLabel={nav.accountLabel}
        isPending={change.isPending}
        onNavigateHome={() => guardAction(() => router.navigate(nav.homeHref))}
        onNavigateAccount={() => guardAction(() => router.navigate(nav.accountHref))}
        onBack={() =>
          guardAction(() => (router.canGoBack() ? router.back() : router.replace(nav.accountHref)))
        }
        onSubmit={() => submit()}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Đổi mật khẩu"
          onBack={() => guardAction(() => (router.canGoBack() ? router.back() : router.replace('/')))}
        />
      }
      footer={<Button title="Cập nhật mật khẩu" fullWidth loading={change.isPending} onPress={() => submit()} />}>
      <Card className="flex-row gap-3 border-info-soft bg-info-soft">
        <Icon as={Info} size={20} color="info" />
        <Text variant="caption" className="flex-1 text-info-strong">
          Bạn sẽ đăng nhập lại bằng mật khẩu mới.
        </Text>
      </Card>
      <View className="mt-5 gap-3 roomy:gap-[18px]">
        <FormField
          control={form.control}
          name="current_password"
          render={(field) => (
            <PasswordField
              label="Mật khẩu hiện tại"
              leftIcon={Lock}
              autoComplete="current-password"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => newPasswordRef.current?.focus()}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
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
      </View>
      {confirmDialog}
    </Screen>
  );
}
