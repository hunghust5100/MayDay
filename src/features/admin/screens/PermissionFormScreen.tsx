import { useLocalSearchParams, useRouter } from 'expo-router';
import { KeyRound, Layers } from 'lucide-react-native';
import { useFormState } from 'react-hook-form';
import { View } from 'react-native';

import { applyFieldErrors, getErrorMessage } from '@/core/api';
import { FormField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Card, EmptyState, ErrorState, Screen, Spinner, Text, toast } from '@/shared/ui';

import {
  PermissionCreateWebView,
  PermissionEditWebFallback,
  PermissionFormWebView,
} from '../components/web/PermissionFormWebView';
import { useEditPermission, usePermissions } from '../hooks/useRbac';
import { permissionSchema } from '../schemas';
import type { Permission } from '../types';

function PermissionForm({ permission }: { permission: Permission }) {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const edit = useEditPermission(permission.id);
  const form = useZodForm(permissionSchema, {
    defaultValues: {
      permission_group: permission.permission_group ?? '',
      description: permission.description ?? '',
    },
  });
  const { control } = form;
  const { isDirty } = useFormState({ control });
  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(isDirty);

  const submit = form.handleSubmit((values) =>
    edit.mutate(
      {
        permission_group: values.permission_group || undefined,
        description: values.description || undefined,
      },
      {
        onSuccess: () => {
          allowExit();
          toast.success('Đã cập nhật quyền.');
          if (router.canGoBack()) router.back();
          else router.replace('/admin/rbac');
        },
        onError: (err) => applyFieldErrors(err, form.setError, {}),
      },
    ),
  );

  if (isDesktopWeb) {
    return (
      <PermissionFormWebView
        permission={permission}
        control={control}
        isDirty={isDirty}
        isPending={edit.isPending}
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
      header={<AppHeader title="Sửa quyền hạn" onBack={() => router.back()} />}
      footer={<Button title="Lưu thay đổi" fullWidth loading={edit.isPending} onPress={() => void submit()} />}
    >
      <Card className="gap-4">
        <View className="rounded-xl bg-surface-2 px-4 py-3">
          <Text variant="caption" tone="muted">
            Mã quyền hệ thống
          </Text>
          <Text variant="h3" className="mt-0.5">
            {permission.name}
          </Text>
        </View>
        <FormField
          control={control}
          name="permission_group"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Nhóm quyền"
              leftIcon={Layers}
              placeholder="VD: MEDICAL_RECORD"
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
              placeholder="VD: Xem và chỉnh sửa bệnh án"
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

export function PermissionCreateScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  if (isDesktopWeb) {
    return (
      <PermissionCreateWebView
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/rbac'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateRbac={() => router.navigate('/admin/rbac')}
      />
    );
  }
  return (
    <Screen header={<AppHeader title="Quyền hệ thống" onBack={() => router.back()} />}>
      <EmptyState
        icon={KeyRound}
        title="Danh mục quyền cố định"
        description="Quyền hệ thống được backend khai báo sẵn; quản trị viên có thể chỉnh nhóm và mô tả của từng quyền."
        actionLabel="Quay lại"
        onAction={() => router.back()}
      />
    </Screen>
  );
}

export function PermissionEditScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { data: permissions, isLoading, error, refetch } = usePermissions();
  const permission = permissions?.find((p) => p.id === id);

  if (isDesktopWeb && (isLoading || error || !permission)) {
    return (
      <PermissionEditWebFallback
        isLoading={isLoading}
        errorTitle={!isLoading && !error && !permission ? 'Không tìm thấy quyền' : undefined}
        errorDescription={error ? getErrorMessage(error) : undefined}
        onRetry={error ? () => void refetch() : undefined}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/rbac'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateRbac={() => router.navigate('/admin/rbac')}
      />
    );
  }

  if (isLoading) return <Spinner className="mt-10" />;
  if (error) return <ErrorState description={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (!permission) return <ErrorState title="Không tìm thấy quyền" />;
  return <PermissionForm permission={permission} />;
}
