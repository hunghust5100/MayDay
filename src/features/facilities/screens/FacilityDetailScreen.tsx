import { useLocalSearchParams, useRouter } from 'expo-router';
import { Building2, Save, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { FormField, SelectField, SwitchField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import {
  AppHeader,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Screen,
  Spinner,
  toast,
} from '@/shared/ui';

import { facilityLabels, isFacilityKind, type Facility, type FacilityKind } from '../api/management-api';
import { FacilityDetailWebFallback, FacilityDetailWebView } from '../components/web/FacilityDetailWebView';
import { useBranches } from '../hooks/useFacilities';
import { useFacility, useFacilityMutation } from '../hooks/useFacilityManagement';
import { facilitySchema } from '../schemas';
import type { Branch, Clinic } from '../types';

function FacilityForm({
  kind,
  row,
  defaultBranchId,
}: {
  kind: FacilityKind;
  row?: Facility;
  defaultBranchId?: number | null;
}) {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const isNew = !row;
  const { save, remove } = useFacilityMutation(kind, row?.id);
  const branches = useBranches();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const branchRow = kind === 'branches' ? (row as Branch | undefined) : undefined;
  const clinicRow = kind === 'clinics' ? (row as Clinic | undefined) : undefined;

  const form = useZodForm(facilitySchema(kind), {
    defaultValues: {
      name: row?.name ?? '',
      address: branchRow?.address ?? '',
      phone: branchRow?.phone ?? '',
      is_active: branchRow?.is_active ?? true,
      branchId: clinicRow?.branch_id ?? defaultBranchId ?? null,
    },
  });

  const { confirmDialog, allowExit } = useUnsavedChangesGuard(form.formState.isDirty && !remove.isPending);
  const busy = save.isPending || remove.isPending;

  const submit = form.handleSubmit((values) => {
    save.mutate(
      {
        name: values.name,
        address: kind === 'branches' ? values.address : undefined,
        phone: kind === 'branches' ? values.phone : undefined,
        is_active: kind === 'branches' ? values.is_active : undefined,
        branch_id: kind === 'clinics' ? (values.branchId ?? undefined) : undefined,
      },
      {
        onSuccess: () => {
          allowExit();
          toast.success(isNew ? `Đã tạo ${facilityLabels[kind].toLowerCase()}.` : 'Đã cập nhật.');
          if (router.canGoBack()) router.back();
          else router.replace('/admin/facilities');
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  });

  const handleDelete = () => {
    remove.mutate(undefined, {
      onSuccess: () => {
        allowExit();
        setConfirmDelete(false);
        toast.success(`Đã xóa ${facilityLabels[kind].toLowerCase()}.`);
        if (router.canGoBack()) router.back();
        else router.replace('/admin/facilities');
      },
      onError: (e) => {
        setConfirmDelete(false);
        toast.error(getErrorMessage(e));
      },
    });
  };

  if (isDesktopWeb) {
    return (
      <FacilityDetailWebView
        kind={kind}
        row={row}
        isNew={isNew}
        control={form.control}
        branches={branches.data ?? []}
        isDirty={form.formState.isDirty}
        busy={busy}
        savePending={save.isPending}
        removePending={remove.isPending}
        confirmDelete={confirmDelete}
        onOpenDelete={() => setConfirmDelete(true)}
        onCloseDelete={() => setConfirmDelete(false)}
        onConfirmDelete={handleDelete}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/facilities'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateFacilities={() => router.navigate('/admin/facilities')}
        onSubmit={() => void submit()}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title={
            isNew
              ? `Thêm ${facilityLabels[kind].toLowerCase()}`
              : `Sửa ${facilityLabels[kind].toLowerCase()}`
          }
          onBack={() => router.back()}
        />
      }
      footer={
        isNew ? (
          <Button
            title="Tạo mới"
            leftIcon={Save}
            fullWidth
            loading={save.isPending}
            disabled={busy}
            onPress={() => void submit()}
          />
        ) : (
          <View className="flex-row gap-3">
            <Button
              title="Xóa"
              variant="danger-soft"
              leftIcon={Trash2}
              className="flex-1"
              disabled={busy}
              onPress={() => setConfirmDelete(true)}
            />
            <Button
              title="Lưu thay đổi"
              leftIcon={Save}
              className="flex-1"
              loading={save.isPending}
              disabled={busy}
              onPress={() => void submit()}
            />
          </View>
        )
      }
    >
      <Card className="gap-4">
        <FormField
          control={form.control}
          name="name"
          render={(field) => (
            <TextField
              label={kind === 'branches' ? 'Tên chi nhánh' : 'Tên phòng khám'}
              required
              {...field}
            />
          )}
        />

        {kind === 'branches' ? (
          <>
            <FormField
              control={form.control}
              name="address"
              render={(field) => <TextField label="Địa chỉ" required {...field} />}
            />
            <FormField
              control={form.control}
              name="phone"
              render={(field) => (
                <TextField label="Điện thoại liên hệ" keyboardType="phone-pad" {...field} />
              )}
            />
            <FormField
              control={form.control}
              name="is_active"
              render={({ value, onChange }) => (
                <SwitchField
                  label="Đang hoạt động"
                  value={value}
                  onChange={onChange}
                />
              )}
            />
          </>
        ) : (
          <FormField
            control={form.control}
            name="branchId"
            render={({ value, onChange, error: branchError }) => (
              <SelectField
                label="Chi nhánh trực thuộc"
                required
                disabled={!isNew}
                leftIcon={Building2}
                placeholder="Chọn chi nhánh"
                options={(branches.data ?? []).map((b) => ({
                  value: b.id,
                  label: b.name,
                  description: b.address,
                }))}
                value={value}
                onChange={onChange}
                error={branchError}
              />
            )}
          />
        )}
      </Card>

      <ConfirmDialog
        visible={confirmDelete}
        title={`Xóa ${facilityLabels[kind].toLowerCase()}?`}
        description="Thao tác này không thể hoàn tác nếu cơ sở vẫn còn dữ liệu liên kết."
        confirmLabel="Xóa"
        destructive
        loading={remove.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />
      {confirmDialog}
    </Screen>
  );
}

function ExistingFacility({ kind, id }: { kind: FacilityKind; id: number }) {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { data, isLoading, error, refetch } = useFacility(kind, id);
  if (isLoading) {
    if (isDesktopWeb) {
      return (
        <FacilityDetailWebFallback
          title={facilityLabels[kind]}
          isLoading
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/facilities'))}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateFacilities={() => router.navigate('/admin/facilities')}
        />
      );
    }
    return (
      <Screen header={<AppHeader title={facilityLabels[kind]} onBack={() => router.back()} />}>
        <Spinner />
      </Screen>
    );
  }
  if (error || !data) {
    if (isDesktopWeb) {
      return (
        <FacilityDetailWebFallback
          title={facilityLabels[kind]}
          errorMessage={error ? getErrorMessage(error) : 'Không tìm thấy cơ sở.'}
          onRetry={() => void refetch()}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/facilities'))}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateFacilities={() => router.navigate('/admin/facilities')}
        />
      );
    }
    return (
      <Screen header={<AppHeader title={facilityLabels[kind]} onBack={() => router.back()} />}>
        <ErrorState
          description={error ? getErrorMessage(error) : 'Không tìm thấy cơ sở.'}
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }
  return <FacilityForm kind={kind} row={data} />;
}

export function FacilityDetailScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { kind, id, branchId } = useLocalSearchParams<{
    kind: string;
    id: string;
    branchId?: string;
  }>();
  if (!isFacilityKind(kind) || (id !== 'new' && !/^[1-9]\d*$/.test(id ?? ''))) {
    if (isDesktopWeb) {
      return (
        <FacilityDetailWebFallback
          title="Cơ sở"
          errorMessage="Đường dẫn cơ sở không hợp lệ."
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/facilities'))}
          onNavigateHome={() => router.navigate('/admin')}
          onNavigateFacilities={() => router.navigate('/admin/facilities')}
        />
      );
    }
    return (
      <Screen header={<AppHeader title="Cơ sở" />}>
        <ErrorState description="Đường dẫn cơ sở không hợp lệ." />
      </Screen>
    );
  }
  if (id === 'new') {
    const parsedBranch = branchId && /^[1-9]\d*$/.test(branchId) ? Number(branchId) : null;
    return <FacilityForm kind={kind} defaultBranchId={parsedBranch} />;
  }
  return <ExistingFacility kind={kind} id={Number(id)} />;
}
