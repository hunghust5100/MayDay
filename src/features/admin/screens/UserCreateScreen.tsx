import { useRouter } from 'expo-router';
import { Lock, UserRound } from 'lucide-react-native';
import { useFormState, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { getRoleGroup } from '@/core/auth';
import { GENDER_OPTIONS } from '@/shared/constants';
import { FormField, PasswordField, PhoneField, RadioGroup, SwitchField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Card, Screen, toast } from '@/shared/ui';

import { RoleSelect } from '../components/RoleSelect';
import { UserCreateWebView } from '../components/web/UserCreateWebView';
import { WorkplaceFields } from '../components/WorkplaceFields';
import { useRoles } from '../hooks/useRbac';
import { useCreateUser } from '../hooks/useUsers';
import { createUserSchema } from '../schemas';

/** admin01 — Thêm người dùng; hiện chọn chi nhánh công tác cho mọi vai trò không phải bệnh nhân. */
export function UserCreateScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const create = useCreateUser();
  const { data: roles = [] } = useRoles();
  const form = useZodForm(createUserSchema, {
    defaultValues: {
      full_name: '',
      phone: '',
      password: '',
      gender: null,
      role_id: null,
      branch_id: null,
      is_active: true,
    },
  });
  const { control } = form;
  const { isDirty, isSubmitted, errors } = useFormState({ control });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(isDirty);

  const roleId = useWatch({ control, name: 'role_id' });
  const branchId = useWatch({ control, name: 'branch_id' });
  const selectedRole = roles.find((r) => r.id === roleId);
  const needsBranch = roleId !== null && getRoleGroup(roleId, selectedRole?.role_name) === 'staff';

  const submit = form.handleSubmit(({ gender, is_active, branch_id, ...values }) => {
    if (needsBranch && !branch_id) {
      form.setError('branch_id', { message: 'Vui lòng chọn chi nhánh công tác' });
      return;
    }
    create.mutate(
      {
        ...values,
        gender: gender ?? undefined,
        is_active,
        branch_id: needsBranch && branch_id ? branch_id : undefined,
      },
      {
        onSuccess: (user) => {
          allowExit();
          toast.success('Đã thêm người dùng.');
          router.replace(`/admin/users/${user.user_id}`);
        },
        onError: (error) =>
          applyFieldErrors(error, form.setError, {
            '1005': ['phone', 'Số điện thoại đã được đăng ký'],
            '2004': ['phone', 'Số điện thoại không hợp lệ'],
            '3006': ['phone', 'Số điện thoại đã được đăng ký'],
          }),
      },
    );
  });

  if (isDesktopWeb) {
    return (
      <UserCreateWebView
        control={control}
        roles={roles}
        needsBranch={needsBranch}
        branchId={branchId}
        branchError={errors.branch_id?.message}
        isDirty={isDirty}
        isSubmitted={isSubmitted}
        isPending={create.isPending}
        onRoleClearBranch={() => {
          form.setValue('branch_id', null);
          form.clearErrors('branch_id');
        }}
        onBranchChange={(nextBranchId) => {
          form.setValue('branch_id', nextBranchId, {
            shouldValidate: isSubmitted,
            shouldDirty: true,
          });
          if (nextBranchId) form.clearErrors('branch_id');
        }}
        onBack={() =>
          guardAction(() => (router.canGoBack() ? router.back() : router.replace('/admin/users')))
        }
        onNavigateHome={() => guardAction(() => router.navigate('/admin'))}
        onNavigateUsers={() => guardAction(() => router.navigate('/admin/users'))}
        onSubmit={() => void submit()}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen
      header={<AppHeader title="Thêm người dùng" onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/users'))} />}
      footer={<Button title="Tạo tài khoản" fullWidth loading={create.isPending} onPress={() => submit()} />}
    >
      <Card className="gap-4">
        <FormField
          control={control}
          name="full_name"
          render={(field) => <TextField label="Họ và tên" required leftIcon={UserRound} autoCapitalize="words" {...field} />}
        />
        <FormField control={control} name="phone" render={(field) => <PhoneField label="Số điện thoại" required {...field} />} />
        <FormField
          control={control}
          name="password"
          render={(field) => <PasswordField label="Mật khẩu khởi tạo" required leftIcon={Lock} placeholder="Tối thiểu 8 ký tự" {...field} />}
        />
        <FormField
          control={control}
          name="gender"
          render={({ value, onChange, error }) => (
            <RadioGroup label="Giới tính" direction="row" options={GENDER_OPTIONS} value={value} onChange={onChange} error={error} />
          )}
        />
        <FormField
          control={control}
          name="role_id"
          render={({ value, onChange, error }) => (
            <RoleSelect
              value={value}
              onChange={(nextRoleId) => {
                onChange(nextRoleId);
                const role = roles.find((r) => r.id === nextRoleId);
                if (getRoleGroup(nextRoleId, role?.role_name) !== 'staff') {
                  form.setValue('branch_id', null);
                  form.clearErrors('branch_id');
                }
              }}
              error={error}
            />
          )}
        />
        {needsBranch && (
          <View className="gap-2">
            <WorkplaceFields
              value={{ branch_id: branchId }}
              onChange={(next) => {
                form.setValue('branch_id', next.branch_id, {
                  shouldValidate: isSubmitted,
                  shouldDirty: true,
                });
                if (next.branch_id) form.clearErrors('branch_id');
              }}
              errors={{ branch_id: errors.branch_id?.message }}
            />
          </View>
        )}
        <FormField
          control={control}
          name="is_active"
          render={({ value, onChange }) => (
            <SwitchField label="Kích hoạt tài khoản" value={value} onChange={onChange} />
          )}
        />
      </Card>
      {confirmDialog}
    </Screen>
  );
}
