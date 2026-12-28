import { useRouter } from 'expo-router';
import { Info, KeyRound, ShieldCheck, ShieldPlus } from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  Screen,
  ScreenTitle,
  SegmentedControl,
  Spinner,
  Text,
} from '@/shared/ui';

import { RbacWebView } from '../components/web/RbacWebView';
import { roleTitle, usePermissions, useRoles } from '../hooks/useRbac';

type Tab = 'roles' | 'permissions';

function Leading({ icon, tone }: { icon: typeof ShieldCheck; tone: 'primary' | 'info' }) {
  return (
    <View
      className={
        tone === 'primary'
          ? 'h-10 w-10 items-center justify-center rounded-full bg-primary-soft'
          : 'h-10 w-10 items-center justify-center rounded-full bg-info-soft'
      }
    >
      <Icon as={icon} size={20} color={tone === 'primary' ? 'primary-strong' : 'info'} />
    </View>
  );
}

function RolesList({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const { data: roles, isLoading, error, refetch } = useRoles(enabled);
  if (!enabled || isLoading) return <Spinner className="mt-10" />;
  if (!roles) return <ErrorState description={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (roles.length === 0) return <EmptyState icon={ShieldCheck} title="Chưa có vai trò nào" />;

  return (
    <Card padding="none" className="px-4">
      {roles.map((role, index) => (
        <Fragment key={role.id}>
          {index > 0 && <Divider />}
          <ListItem
            title={roleTitle(role)}
            description={role.name}
            leading={<Leading icon={ShieldCheck} tone="primary" />}
            onPress={() => router.push(`/admin/roles/${role.id}`)}
          />
        </Fragment>
      ))}
    </Card>
  );
}

function PermissionsList({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const { data: permissions, isLoading, error, refetch } = usePermissions(enabled);
  if (!enabled || isLoading) return <Spinner className="mt-10" />;
  if (!permissions) return <ErrorState description={getErrorMessage(error)} onRetry={() => refetch()} />;
  if (permissions.length === 0) return <EmptyState icon={KeyRound} title="Chưa có quyền nào" />;

  return (
    <View className="gap-3">
      <Card padding="sm" className="flex-row items-start gap-2.5 border-info/25 bg-info-soft/70">
        <Icon as={Info} size={18} color="info" />
        <Text variant="caption" className="flex-1 text-info-strong">
          Danh mục quyền do hệ thống định nghĩa sẵn. Chạm vào từng quyền để cập nhật nhóm quyền và mô tả.
        </Text>
      </Card>
      <Card padding="none" className="px-4">
        {permissions.map((permission, index) => (
          <Fragment key={permission.id}>
            {index > 0 && <Divider />}
            <ListItem
              title={permission.description || permission.name}
              description={
                permission.permission_group
                  ? `${permission.name} · ${permission.permission_group}`
                  : permission.name
              }
              leading={<Leading icon={KeyRound} tone="info" />}
              onPress={() => router.push(`/admin/permissions/${permission.id}`)}
            />
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

/** Tab "Phân quyền": vai trò (role01–02) và quyền hạn (perm01–04). */
export function RbacScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const lazyEnabled = useLazyTabEnabled();
  const [tab, setTab] = useState<Tab>('roles');

  if (isDesktopWeb) {
    return (
      <RbacWebView
        tab={tab}
        onTabChange={setTab}
        onNavigateHome={() => router.navigate('/admin')}
        onCreateRole={() => router.push('/admin/roles/new')}
        onOpenRole={(roleId) => router.push(`/admin/roles/${roleId}`)}
        onOpenPermission={(permId) => router.push(`/admin/permissions/${permId}`)}
      />
    );
  }

  return (
    <Screen
      header={
        <ScreenTitle
          title="Phân quyền"
          right={
            tab === 'roles' ? (
              <Button
                title="Thêm vai trò"
                size="sm"
                leftIcon={ShieldPlus}
                onPress={() => router.push('/admin/roles/new')}
              />
            ) : undefined
          }
        />
      }
    >
      <SegmentedControl
        options={[
          { value: 'roles', label: 'Vai trò' },
          { value: 'permissions', label: 'Quyền hạn' },
        ]}
        value={tab}
        onChange={setTab}
        className="mb-4"
      />
      {tab === 'roles' ? <RolesList enabled={lazyEnabled} /> : <PermissionsList enabled={lazyEnabled} />}
    </Screen>
  );
}
