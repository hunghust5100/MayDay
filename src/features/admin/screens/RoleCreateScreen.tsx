import { useRouter } from 'expo-router';
import { ShieldCheck, Tag } from 'lucide-react-native';
import { useFormState } from 'react-hook-form';

import { applyFieldErrors } from '@/core/api';
import { FormField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Card, Screen, toast } from '@/shared/ui';

import { RoleCreateWebView } from '../components/web/RoleCreateWebView';
import { useCreateRole } from '../hooks/useRbac';
import { roleSchema } from '../schemas';

/** role01 — Tạo vai trò mới. */
export function RoleCreateScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const create = useCreateRole();
  const form = useZodForm(roleSchema, { defaultValues: { name: '', display_name: '', description: '' } });
  const { control } = form;
  const { isDirty } = useFormState({ control });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(isDirty);

  const submit = form.handleSubmit(({ description, ...values }) =>
    create.mutate(
      { ...values, description: description || undefined },
      {
        onSuccess: (role) => {
          allowExit();
          toast.success('Đã tạo vai trò.');
          router.replace(`/admin/roles/${role.id}`);
        },
        onError: (err) =>
          applyFieldErrors(
            err,
            form.setError,
            {
              '1005': ['name', 'Tên vai trò đã tồn tại'],
              '4001': ['name', 'Tên vai trò đã tồn tại'],
            },
            { role_name: 'name' },
          ),
      },
    ),
  );

  if (isDesktopWeb) {
    return (
      <RoleCreateWebView
        control={control}
        isDirty={isDirty}
        isPending={create.isPending}
        onBack={() =>
          guardAction(() => (router.canGoBack() ? router.back() : router.replace('/admin/rbac')))
        }
        onNavigateHome={() => guardAction(() => router.navigate('/admin'))}
        onNavigateRbac={() => guardAction(() => router.navigate('/admin/rbac'))}
        onSubmit={() => void submit()}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen
      header={<AppHeader title="Thêm vai trò" onBack={() => router.back()} />}
      footer={<Button title="Tạo vai trò" fullWidth loading={create.isPending} onPress={() => void submit()} />}
    >
      <Card className="gap-4">
        <FormField
          control={control}
          name="name"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Tên định danh"
              required
              leftIcon={Tag}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="VD: bac_si_da_lieu"
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
        <FormField
          control={control}
          name="display_name"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Tên hiển thị"
              required
              leftIcon={ShieldCheck}
              placeholder="VD: Bác sĩ da liễu"
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
        <FormField
          control={control}
          name="description"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Mô tả"
              multiline
              placeholder="Mô tả chi tiết phạm vi vai trò"
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
      </Card>
      {confirmDialog}
    </Screen>
  );
}
