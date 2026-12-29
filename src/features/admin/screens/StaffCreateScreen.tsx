import { useRouter } from 'expo-router';
import { Lock, UserRound } from 'lucide-react-native';
import { useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { applyFieldErrors } from '@/core/api';
import { GENDER_OPTIONS } from '@/shared/constants';
import { FormField, PasswordField, PhoneField, RadioGroup, TextField, useZodForm } from '@/shared/form';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Screen, Text, toast } from '@/shared/ui';

import { RoleSelect } from '../components/RoleSelect';
import { WorkplaceFields } from '../components/WorkplaceFields';
import { useCreateStaff } from '../hooks/useUsers';
import { createStaffSchema } from '../schemas';

/** auth07 — Admin tạo tài khoản nhân viên y tế kèm chi nhánh công tác. */
export function StaffCreateScreen() {
  const router = useRouter();
  const create = useCreateStaff();
  const form = useZodForm(createStaffSchema, {
    defaultValues: {
      full_name: '',
      phone: '',
      password: '',
      gender: null,
      role_id: null,
      branch_id: null,
    },
  });
  const { control, formState } = form;
  const { confirmDialog, allowExit } = useUnsavedChangesGuard(form.formState.isDirty);
  const branchId = useWatch({ control, name: 'branch_id' });

  const submit = form.handleSubmit(({ gender, ...values }) =>
    create.mutate(
      { ...values, gender: gender ?? undefined },
      {
        onSuccess: (created) => {
          allowExit();
          toast.success('Đã tạo tài khoản nhân viên.');
          router.replace(`/admin/users/${created.user_id}`);
        },
        onError: (err) =>
          applyFieldErrors(
            err,
            form.setError,
            {
              '1005': ['phone', 'Số điện thoại đã được sử dụng'],
              '1103': ['phone', 'Số điện thoại đã được sử dụng'],
            },
            { phone_number: 'phone' },
          ),
      },
    ),
  );

  return (
    <Screen header={<AppHeader title="Thêm nhân viên" onBack={() => router.back()} />}>
      <View className="gap-4">
        <FormField
          control={control}
          name="full_name"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Họ và tên"
              required
              leftIcon={UserRound}
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
        <FormField
          control={control}
          name="phone"
          render={({ value, onChange, onBlur, error }) => (
            <PhoneField label="Số điện thoại" required value={value} onChange={onChange} onBlur={onBlur} error={error} />
          )}
        />
        <FormField
          control={control}
          name="password"
          render={({ value, onChange, onBlur, error }) => (
            <PasswordField
              label="Mật khẩu khởi tạo"
              required
              leftIcon={Lock}
              placeholder="Tối thiểu 8 ký tự"
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
        <FormField
          control={control}
          name="gender"
          render={({ value, onChange, error }) => (
            <RadioGroup label="Giới tính" value={value} onChange={onChange} options={GENDER_OPTIONS} error={error} />
          )}
        />
        <FormField
          control={control}
          name="role_id"
          render={({ value, onChange, error }) => (
            <RoleSelect
              value={value}
              onChange={onChange}
              error={error}
              excludePatient
            />
          )}
        />
        <Text variant="label" tone="muted" className="mt-2">
          Chi nhánh công tác
        </Text>
        <WorkplaceFields
          value={{ branch_id: branchId }}
          onChange={(next) => {
            form.setValue('branch_id', next.branch_id, {
              shouldValidate: formState.isSubmitted,
              shouldDirty: true,
            });
          }}
          errors={{ branch_id: formState.errors.branch_id?.message }}
        />
        <Button title="Tạo tài khoản nhân viên" fullWidth loading={create.isPending} onPress={() => void submit()} className="mt-2" />
      </View>
      {confirmDialog}
    </Screen>
  );
}
