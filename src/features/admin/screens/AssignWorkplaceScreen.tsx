import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { getErrorMessage } from '@/core/api';
import { getRoleGroup } from '@/core/auth';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Card, ErrorState, Screen, Spinner, Text, toast } from '@/shared/ui';

import { AssignWorkplaceWebFallback, AssignWorkplaceWebView } from '../components/web/AssignWorkplaceWebView';
import { WorkplaceFields, type WorkplaceValue } from '../components/WorkplaceFields';
import { useAssignUser, useUser } from '../hooks/useUsers';
import { isPatientDetail, type Staff } from '../types';

function AssignForm({ staff }: { staff: Staff }) {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const assign = useAssignUser(staff.user_id);
  const [value, setValue] = useState<WorkplaceValue>({
    branch_id: staff.branch_id,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof WorkplaceValue, string>>>({});

  const dirty = value.branch_id !== staff.branch_id;
  const { confirmDialog, allowExit } = useUnsavedChangesGuard(dirty);

  const submit = () => {
    if (value.branch_id === null) {
      setErrors({ branch_id: 'Vui lòng chọn chi nhánh' });
      return;
    }
    setErrors({});
    assign.mutate(
      { branch_id: value.branch_id, person_id: staff.person_id ?? staff.user_id },
      {
        onSuccess: () => {
          allowExit();
          toast.success('Đã cập nhật chi nhánh công tác.');
          if (router.canGoBack()) router.back();
          else router.replace(`/admin/users/${staff.user_id}`);
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  if (isDesktopWeb) {
    return (
      <AssignWorkplaceWebView
        staff={staff}
        value={value}
        onChange={(next) => {
          setValue(next);
          setErrors({});
        }}
        errors={errors}
        dirty={dirty}
        isPending={assign.isPending}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/users'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateUsers={() => router.navigate('/admin/users')}
        onNavigateUserDetail={() => router.replace(`/admin/users/${staff.user_id}`)}
        onSubmit={submit}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen header={<AppHeader title="Phân công công tác" onBack={() => router.back()} />}>
      <Card className="mb-5">
        <Text variant="caption" tone="muted">
          Nhân viên
        </Text>
        <Text variant="h3" className="mt-0.5">
          {staff.full_name}
        </Text>
      </Card>

      <WorkplaceFields
        value={value}
        onChange={(next) => {
          setValue(next);
          setErrors({});
        }}
        errors={errors}
      />

      <Button title="Lưu phân công" fullWidth loading={assign.isPending} onPress={submit} className="mt-6" />
      {confirmDialog}
    </Screen>
  );
}

/** admin06 — Phân công / điều chuyển chi nhánh công tác cho nhân viên. */
export function AssignWorkplaceScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { data: user, isLoading, error, refetch } = useUser(id);

  const staffProfile: Staff | null =
    user && getRoleGroup(user.role_id, user.role_name) === 'staff' && !isPatientDetail(user)
      ? user.profile && 'branch_id' in user.profile
        ? user.profile
        : {
            user_id: user.user_id,
            person_id: user.person_id,
            full_name: user.full_name,
            gender: user.gender ?? null,
            branch_id: null,
            created_at: user.created_at,
          }
      : null;

  const nonStaff = Boolean(user) && !staffProfile;

  if (isDesktopWeb && (isLoading || !user || nonStaff)) {
    return (
      <AssignWorkplaceWebFallback
        isLoading={isLoading}
        errorTitle={nonStaff ? 'Không thể phân công' : undefined}
        errorDescription={
          nonStaff
            ? 'Chỉ nhân viên y tế mới có phân công công tác.'
            : getErrorMessage(error)
        }
        onRetry={() =>
          nonStaff
            ? router.canGoBack()
              ? router.back()
              : router.replace('/admin/users')
            : void refetch()
        }
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/users'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateUsers={() => router.navigate('/admin/users')}
      />
    );
  }

  if (isLoading) return <Spinner className="mt-10" />;
  if (!user) return <ErrorState description={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (!staffProfile) {
    return (
      <ErrorState
        title="Không thể phân công"
        description="Chỉ nhân viên y tế mới có phân công công tác."
        onRetry={() => router.back()}
      />
    );
  }

  return <AssignForm staff={staffProfile} />;
}
