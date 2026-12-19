import { useRouter } from 'expo-router';
import { Lock, UserRound } from 'lucide-react-native';
import { useRef } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { setPostAuthRedirect } from '@/core/auth';
import { usePatientIntake } from '@/features/patient-intake';
import { GENDER_OPTIONS } from '@/shared/constants';
import {
  FormField,
  NumberField,
  PasswordField,
  PhoneField,
  RadioGroup,
  TextField,
  useZodForm,
} from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { Badge, Button, Text, toast } from '@/shared/ui';

import { AuthScaffold } from '../components/AuthScaffold';
import { TextLink } from '../components/TextLink';
import { SignupWebView } from '../components/web/SignupWebView';
import { useLogin, useSignup } from '../hooks/useAuthMutations';
import { useBackToLogin } from '../hooks/useBackToLogin';
import { signupSchema } from '../schemas';

export function SignupScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const backToLogin = useBackToLogin();
  const signup = useSignup();
  const login = useLogin();
  const { draft, patchIdentity } = usePatientIntake();
  const phoneRef = useRef<TextInputInstance>(null);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const form = useZodForm(signupSchema, {
    defaultValues: {
      full_name: draft.identity.fullName ?? '',
      phone_number: draft.identity.phoneNumber ?? '',
      username: '',
      password: '',
      confirm_password: '',
      gender: draft.identity.gender ?? null,
      year_of_birth: draft.identity.yearOfBirth ?? null,
    },
  });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(form.formState.isDirty);

  const submit = form.handleSubmit(({ gender, year_of_birth, username, ...values }) => {
    if (signup.isPending || login.isPending) return;
    signup.mutate(
      {
        ...values,
        username: username.trim() || values.phone_number,
        gender: gender ?? undefined,
        date_of_birth: year_of_birth ? `${year_of_birth}-01-01` : undefined,
      },
      {
        onSuccess: async (user) => {
          allowExit();
          const phone = user.phone_number ?? user.phone ?? values.phone_number;
          patchIdentity({
            visitMode: 'first_time',
            fullName: values.full_name,
            phoneNumber: phone,
            gender: gender === 'Nam' || gender === 'Nu' ? gender : null,
            yearOfBirth: year_of_birth ?? null,
          });
          // Tự động đăng nhập ngay sau Sign-up để chuyển thẳng sang Màn 1.2 Thông tin định danh.
          setPostAuthRedirect('/patient/intake/identity-confirm');
          try {
            await login.mutateAsync({
              login_identifier: phone,
              password: values.password,
              remember: true,
            });
            toast.success('Đã tạo tài khoản. Vui lòng hoàn tất thông tin định danh.');
            router.replace('/patient/intake/identity-confirm');
          } catch {
            setPostAuthRedirect(null);
            toast.success('Đăng ký thành công. Mời bạn đăng nhập để tiếp tục.');
            backToLogin(phone);
          }
        },
        onError: (error) =>
          applyFieldErrors(error, form.setError, {
            '1005': ['phone_number', 'Số điện thoại hoặc tên đăng nhập đã tồn tại'],
            '2004': ['phone_number', 'Số điện thoại không hợp lệ'],
            '3006': ['phone_number', 'Số điện thoại đã được đăng ký'],
          }),
      },
    );
  });

  if (isDesktopWeb) {
    return (
      <SignupWebView
        control={form.control}
        hisPatientCode={draft.identity.hisPatientCode}
        isSubmitting={signup.isPending || login.isPending}
        onSubmit={() => submit()}
        onBack={() => guardAction(() => (router.canGoBack() ? router.back() : backToLogin()))}
        onBackToLogin={() => guardAction(() => backToLogin())}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <AuthScaffold
      title="Tạo tài khoản"
      subtitle={
        draft.identity.hisPatientCode
          ? `Liên kết mã HIS: ${draft.identity.hisPatientCode}`
          : undefined
      }
      onBack={() => (router.canGoBack() ? router.back() : backToLogin())}
      footer={<TextLink prompt="Đã có tài khoản?" label="Đăng nhập" onPress={() => backToLogin()} />}
    >
      <View className="gap-3 roomy:gap-[18px]">
        {draft.identity.hisPatientCode ? (
          <View className="flex-row items-center justify-between rounded-input bg-primary-soft px-3 py-2">
            <Text variant="caption" tone="primary" weight="semibold">
              Mã bệnh nhân HIS đã nhập
            </Text>
            <Badge label={draft.identity.hisPatientCode} tone="primary" dot={false} />
          </View>
        ) : null}
        <FormField
          control={form.control}
          name="full_name"
          render={(field) => (
            <TextField
              label="Họ và tên"
              required
              leftIcon={UserRound}
              placeholder="VD: Nguyễn Thị M."
              autoCapitalize="words"
              autoComplete="name"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => phoneRef.current?.focus()}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="phone_number"
          render={(field) => (
            <PhoneField
              ref={phoneRef}
              label="Số điện thoại"
              required
              hint="Dùng để đăng nhập và nhận thông báo"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => usernameRef.current?.focus()}
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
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
        <FormField
          control={form.control}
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
        <FormField
          control={form.control}
          name="confirm_password"
          render={(field) => (
            <PasswordField
              ref={confirmRef}
              label="Nhập lại mật khẩu"
              required
              leftIcon={Lock}
              autoComplete="new-password"
              returnKeyType="next"
              {...field}
            />
          )}
        />
        <FormField
          control={form.control}
          name="gender"
          render={({ value, onChange, error }) => (
            <RadioGroup label="Giới tính" direction="row" options={GENDER_OPTIONS} value={value} onChange={onChange} error={error} />
          )}
        />
        <FormField
          control={form.control}
          name="year_of_birth"
          render={(field) => <NumberField label="Năm sinh" placeholder="VD: 1991" maxLength={4} {...field} />}
        />
        <Button
          title="Đăng ký và tiếp tục"
          fullWidth
          loading={signup.isPending || login.isPending}
          onPress={() => submit()}
          className="mt-1"
        />
      </View>
      {confirmDialog}
    </AuthScaffold>
  );
}
