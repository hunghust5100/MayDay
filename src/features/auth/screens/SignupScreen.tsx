import { Lock, UserRound } from 'lucide-react-native';
import { useRef } from 'react';
import { View, type TextInputInstance } from 'react-native';

import { applyFieldErrors } from '@/core/api';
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
import { useUnsavedChangesGuard } from '@/shared/hooks';
import { Button, toast } from '@/shared/ui';

import { AuthScaffold } from '../components/AuthScaffold';
import { TextLink } from '../components/TextLink';
import { useSignup } from '../hooks/useAuthMutations';
import { useBackToLogin } from '../hooks/useBackToLogin';
import { signupSchema } from '../schemas';

export function SignupScreen() {
  const backToLogin = useBackToLogin();
  const signup = useSignup();
  const phoneRef = useRef<TextInputInstance>(null);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const form = useZodForm(signupSchema, {
    defaultValues: {
      full_name: '',
      phone_number: '',
      username: '',
      password: '',
      confirm_password: '',
      gender: null,
      year_of_birth: null,
    },
  });
  const { confirmDialog, allowExit } = useUnsavedChangesGuard(form.formState.isDirty);

  const submit = form.handleSubmit(({ gender, year_of_birth, username, ...values }) =>
    signup.mutate(
      {
        ...values,
        username: username.trim() || values.phone_number,
        gender: gender ?? undefined,
        date_of_birth: year_of_birth ? `${year_of_birth}-01-01` : undefined,
      },
      {
        onSuccess: (user) => {
          allowExit();
          toast.success('Đăng ký thành công. Mời bạn đăng nhập.');
          backToLogin(user.phone_number ?? user.phone ?? values.phone_number);
        },
        onError: (error) =>
          applyFieldErrors(error, form.setError, {
            '1005': ['phone_number', 'Số điện thoại hoặc tên đăng nhập đã tồn tại'],
            '2004': ['phone_number', 'Số điện thoại không hợp lệ'],
            '3006': ['phone_number', 'Số điện thoại đã được đăng ký'],
          }),
      },
    ),
  );

  return (
    <AuthScaffold
      title="Tạo tài khoản"
      onBack={() => backToLogin()}
      footer={<TextLink prompt="Đã có tài khoản?" label="Đăng nhập" onPress={() => backToLogin()} />}>
      <View className="gap-3 roomy:gap-[18px]">
        <FormField
          control={form.control}
          name="full_name"
          render={(field) => (
            <TextField
              label="Họ và tên"
              required
              leftIcon={UserRound}
              placeholder="VD: Nguyễn Văn A"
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
          render={(field) => <NumberField label="Năm sinh" placeholder="VD: 1990" maxLength={4} {...field} />}
        />
        <Button title="Đăng ký" fullWidth loading={signup.isPending} onPress={() => submit()} className="mt-1" />
      </View>
      {confirmDialog}
    </AuthScaffold>
  );
}
