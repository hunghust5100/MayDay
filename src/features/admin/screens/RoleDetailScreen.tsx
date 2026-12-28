import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertCircle, Check, KeyRound, Pencil, Plus, Save, ShieldCheck, Tag, Trash2, X } from 'lucide-react-native';
import { Fragment, useMemo, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { Pressable, ScrollView, View } from 'react-native';

import { applyFieldErrors, getErrorMessage } from '@/core/api';
import { FormField, SearchBar, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  InfoRow,
  ListItem,
  Screen,
  SectionHeader,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { cn, formatDate, removeDiacritics } from '@/shared/utils';

import { RoleDetailWebView } from '../components/web/RoleDetailWebView';
import {
  roleTitle,
  useAssignPermissions,
  useDeleteRole,
  usePermissions,
  useRevokePermission,
  useRolePermissions,
  useRoles,
  useUpdateRole,
} from '../hooks/useRbac';
import { roleSchema } from '../schemas';
import type { Permission, Role, RolePermission } from '../types';

function RoleEditSheet({ role, visible, onClose }: { role: Role; visible: boolean; onClose: () => void }) {
  const update = useUpdateRole(role.id);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const form = useZodForm(roleSchema, {
    defaultValues: {
      name: role.name,
      display_name: role.display_name,
      description: role.role_description ?? '',
    },
  });
  const { isDirty } = useFormState({ control: form.control });

  const closeImmediately = () => {
    setSubmitError(null);
    setConfirmDiscard(false);
    form.reset({
      name: role.name,
      display_name: role.display_name,
      description: role.role_description ?? '',
    });
    onClose();
  };

  const requestClose = () => {
    if (update.isPending) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    closeImmediately();
  };

  const submit = form.handleSubmit(({ description, ...values }) => {
    setSubmitError(null);
    update.mutate(
      {
        name: values.name,
        display_name: values.display_name,
        description: description || undefined,
      },
      {
        onSuccess: (updated) => {
          form.reset({
            name: updated.name,
            display_name: updated.display_name,
            description: updated.role_description ?? '',
          });
          toast.success('Đã cập nhật vai trò.');
          onClose();
        },
        onError: (err) => {
          setSubmitError(getErrorMessage(err));
          applyFieldErrors(
            err,
            form.setError,
            {
              '1005': ['name', 'Tên vai trò đã tồn tại'],
              '4001': ['name', 'Tên vai trò đã tồn tại'],
            },
            { role_name: 'name' },
          );
        },
      },
    );
  });

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={requestClose}
        title="Sửa vai trò"
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="ghost"
            className="min-w-0 flex-1 self-stretch"
            disabled={update.isPending}
            onPress={requestClose}
          />
          <Button
            title="Lưu thay đổi"
            size="sm"
            leftIcon={Save}
            className="min-w-0 flex-1 self-stretch"
            loading={update.isPending}
            disabled={!isDirty || update.isPending}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerClassName="gap-3.5 pb-2">
        {submitError && (
          <View className="flex-row items-start gap-2 rounded-input border border-danger/30 bg-danger-soft px-3 py-2.5">
            <Icon as={AlertCircle} size={16} color="danger" />
            <Text variant="caption" tone="danger" className="flex-1">
              {submitError}
            </Text>
          </View>
        )}
        <FormField
          control={form.control}
          name="name"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Tên định danh"
              required
              leftIcon={Tag}
              autoCapitalize="none"
              autoCorrect={false}
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
        <FormField
          control={form.control}
          name="display_name"
          render={({ value, onChange, onBlur, error }) => (
            <TextField
              label="Tên hiển thị"
              required
              leftIcon={ShieldCheck}
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              error={error}
            />
          )}
        />
        <FormField
          control={form.control}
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
      </ScrollView>
      </BottomSheet>
      <ConfirmDialog
        visible={confirmDiscard}
        title="Chưa lưu thay đổi?"
        description="Thông tin vai trò bạn vừa chỉnh sửa sẽ bị mất."
        confirmLabel="Thoát không lưu"
        cancelLabel="Tiếp tục sửa"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={closeImmediately}
      />
    </>
  );
}

function AssignSheet({
  roleId,
  assigned,
  visible,
  onClose,
}: {
  roleId: number;
  assigned: number[];
  visible: boolean;
  onClose: () => void;
}) {
  const permissionsQuery = usePermissions(visible);
  const assign = useAssignPermissions(roleId);
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const permissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);
  const assignedSet = useMemo(() => new Set(assigned), [assigned]);
  const available = useMemo(
    () => permissions.filter((p) => !assignedSet.has(p.id)),
    [permissions, assignedSet],
  );
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const groupedAvailable = useMemo(() => {
    const key = removeDiacritics(search.trim());
    const filtered = key
      ? available.filter((perm) =>
          removeDiacritics([perm.description, perm.name, perm.permission_group].filter(Boolean).join(' ')).includes(
            key,
          ),
        )
      : available;

    const map = new Map<string, Permission[]>();
    for (const perm of filtered) {
      const groupName = perm.permission_group?.trim() || 'Khác';
      const list = map.get(groupName);
      if (list) list.push(perm);
      else map.set(groupName, [perm]);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([group, items]) => ({ group, items }));
  }, [available, search]);

  const togglePermission = (permissionId: number) => {
    setSubmitError(null);
    setSelected((prev) =>
      prev.includes(permissionId) ? prev.filter((id) => id !== permissionId) : [...prev, permissionId],
    );
  };

  const toggleGroup = (items: readonly Permission[]) => {
    setSubmitError(null);
    const allChecked = items.every((item) => selectedSet.has(item.id));
    setSelected((prev) => {
      const next = new Set(prev);
      for (const item of items) {
        if (allChecked) next.delete(item.id);
        else next.add(item.id);
      }
      return Array.from(next);
    });
  };

  const close = () => {
    setSelected([]);
    setSearch('');
    setSubmitError(null);
    setConfirmDiscard(false);
    onClose();
  };

  const requestClose = () => {
    if (assign.isPending) return;
    if (selected.length > 0) {
      setConfirmDiscard(true);
      return;
    }
    close();
  };

  const handleAssign = () => {
    if (selected.length === 0 || assign.isPending) return;
    setSubmitError(null);
    const nextIds = Array.from(new Set([...assigned, ...selected]));
    assign.mutate(nextIds, {
      onSuccess: () => {
        toast.success(`Đã cấp thêm ${selected.length} quyền.`);
        close();
      },
      onError: (err) => {
        setSubmitError(getErrorMessage(err));
      },
    });
  };

  const hasAvailable = !permissionsQuery.isLoading && !permissionsQuery.error && available.length > 0;

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={requestClose}
        title="Cấp quyền"
        fixedHeight
      footer={
        hasAvailable ? (
          <View className="gap-2">
            {submitError && (
              <View className="flex-row items-start gap-2 rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
                <Icon as={AlertCircle} size={16} color="danger" />
                <Text variant="caption" tone="danger" className="flex-1">
                  {submitError}
                </Text>
              </View>
            )}
            <Button
              title={selected.length ? `Cấp ${selected.length} quyền` : 'Chọn quyền để cấp'}
              fullWidth
              disabled={selected.length === 0}
              loading={assign.isPending}
              onPress={handleAssign}
            />
          </View>
        ) : undefined
      }
    >
      {permissionsQuery.isLoading ? (
        <View className="flex-1 items-center justify-center py-10">
          <Spinner />
        </View>
      ) : permissionsQuery.error && permissions.length === 0 ? (
        <ErrorState
          fill
          title="Không tải được danh mục quyền"
          description={getErrorMessage(permissionsQuery.error)}
          onRetry={() => void permissionsQuery.refetch()}
        />
      ) : available.length === 0 ? (
        <EmptyState icon={KeyRound} title="Vai trò đã có tất cả các quyền" className="py-8" />
      ) : (
        <View className="min-h-0 flex-1 gap-3">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Tìm theo tên, mã hoặc nhóm quyền…"
          />
          {groupedAvailable.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="Không tìm thấy quyền phù hợp"
              actionLabel="Xóa tìm kiếm"
              onAction={() => setSearch('')}
              className="py-8"
            />
          ) : (
            <ScrollView className="min-h-0 flex-1" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 pb-2">
              {groupedAvailable.map(({ group, items }) => {
                const checkedCount = items.filter((p) => selectedSet.has(p.id)).length;
                const allChecked = checkedCount === items.length;
                return (
                  <View key={group} className="overflow-hidden rounded-card border border-border bg-bg/40">
                    <View className="flex-row items-center justify-between gap-2 border-b border-border bg-surface-2 px-3 py-2">
                      <View className="min-w-0 flex-1 flex-row items-center gap-2">
                        <Text variant="caption" weight="bold" numberOfLines={1} className="shrink">
                          {group}
                        </Text>
                        <Badge label={`${checkedCount}/${items.length}`} tone={checkedCount > 0 ? 'primary' : 'neutral'} />
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => toggleGroup(items)}
                        className="rounded-md px-2 py-1 active:opacity-75"
                      >
                        <Text variant="tiny" weight="semibold" tone="primary">
                          {allChecked ? 'Bỏ chọn' : 'Chọn nhóm'}
                        </Text>
                      </Pressable>
                    </View>
                    <View className="gap-2 p-2.5">
                      {items.map((perm) => {
                        const checked = selectedSet.has(perm.id);
                        return (
                          <Pressable
                            key={perm.id}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            onPress={() => togglePermission(perm.id)}
                            className={cn(
                              'flex-row items-start gap-2.5 rounded-input border px-3 py-2.5 active:opacity-80',
                              checked ? 'border-primary bg-primary-soft/45' : 'border-border bg-surface',
                            )}
                          >
                            <View
                              className={cn(
                                'mt-0.5 h-5 w-5 shrink-0 items-center justify-center rounded-md border-2',
                                checked ? 'border-primary bg-primary' : 'border-subtle bg-surface',
                              )}
                            >
                              {checked && <Icon as={Check} size={13} strokeWidth={3} color="on-primary" />}
                            </View>
                            <View className="min-w-0 flex-1 gap-0.5">
                              <Text variant="caption" weight={checked ? 'semibold' : 'medium'}>
                                {perm.description || perm.name}
                              </Text>
                              <Text variant="tiny" tone="muted" numberOfLines={1}>
                                {perm.name}
                              </Text>
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      )}
      </BottomSheet>
      <ConfirmDialog
        visible={confirmDiscard}
        title="Hủy chọn quyền?"
        description="Các quyền bạn vừa chọn chưa được cấp."
        confirmLabel="Thoát"
        cancelLabel="Tiếp tục chọn"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={close}
      />
    </>
  );
}

/** roleperm01–03 — Xem/sửa/xóa vai trò, cấp thêm & thu hồi quyền. */
export function RoleDetailScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { data: roles } = useRoles();
  const { data: granted, isLoading, error, refetch } = useRolePermissions(id);
  const revoke = useRevokePermission(id);
  const deleteRole = useDeleteRole();
  const [assigning, setAssigning] = useState(false);
  const [editingRole, setEditingRole] = useState(false);
  const [confirmDeleteRole, setConfirmDeleteRole] = useState(false);
  const [revoking, setRevoking] = useState<RolePermission | null>(null);

  const role = roles?.find((r) => r.id === id);

  if (isDesktopWeb) {
    return (
      <RoleDetailWebView
        roleId={id}
        role={role}
        rolesLoaded={Boolean(roles)}
        granted={granted}
        grantedLoading={isLoading}
        grantedError={error}
        onRetryGranted={() => void refetch()}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/rbac'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateRbac={() => router.navigate('/admin/rbac')}
        onDeletedRole={() => router.replace('/admin/rbac')}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title={role ? roleTitle(role) : 'Vai trò'}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/rbac'))}
          right={
            role ? (
              <IconButton
                icon={Pencil}
                variant="surface"
                accessibilityLabel="Sửa vai trò"
                onPress={() => setEditingRole(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {role && (
        <Card className="gap-1 py-2">
          <InfoRow label="Tên định danh" value={role.name} />
          <Divider />
          <InfoRow label="Tên hiển thị" value={role.display_name} />
          {role.role_description ? (
            <>
              <Divider />
              <InfoRow label="Mô tả" value={role.role_description} layout="stacked" />
            </>
          ) : null}
        </Card>
      )}

      <SectionHeader
        title={`Quyền đã cấp${granted ? ` (${granted.length})` : ''}`}
        className="mb-2 mt-6"
      />
      {isLoading && <Spinner className="mt-6" />}
      {error && !granted && <ErrorState description={getErrorMessage(error)} onRetry={() => refetch()} />}
      {granted?.length === 0 && (
        <EmptyState
          icon={KeyRound}
          title="Vai trò chưa có quyền nào"
          actionLabel="Cấp quyền"
          onAction={() => setAssigning(true)}
        />
      )}
      {granted && granted.length > 0 && (
        <Card padding="none" className="px-4">
          {granted.map((permission, index) => (
            <Fragment key={permission.role_permission_id ?? permission.permission_id}>
              {index > 0 && <Divider />}
              <ListItem
                title={permission.description || permission.name}
                description={
                  permission.assigned_at
                    ? `${permission.name} · Cấp ngày ${formatDate(permission.assigned_at)}`
                    : permission.name
                }
                trailing={
                  <IconButton
                    icon={X}
                    variant="ghost"
                    accessibilityLabel={`Thu hồi ${permission.name}`}
                    onPress={() => setRevoking(permission)}
                  />
                }
              />
            </Fragment>
          ))}
        </Card>
      )}
      {granted && granted.length > 0 && (
        <Button
          title="Cấp thêm quyền"
          variant="soft"
          leftIcon={Plus}
          fullWidth
          onPress={() => setAssigning(true)}
          className="mt-4"
        />
      )}
      {role && (
        <Button
          title="Xóa vai trò"
          variant="danger-soft"
          leftIcon={Trash2}
          fullWidth
          onPress={() => setConfirmDeleteRole(true)}
          className="mt-6"
        />
      )}
      {!role && roles && (
        <Text tone="muted" align="center" className="mt-6">
          Không tìm thấy vai trò #{id}.
        </Text>
      )}

      <AssignSheet
        roleId={id}
        assigned={granted?.map((p) => p.permission_id) ?? []}
        visible={assigning}
        onClose={() => setAssigning(false)}
      />
      {role && (
        <RoleEditSheet
          key={`${role.id}-${role.name}-${role.display_name}-${role.role_description ?? ''}`}
          role={role}
          visible={editingRole}
          onClose={() => setEditingRole(false)}
        />
      )}
      <ConfirmDialog
        visible={confirmDeleteRole}
        icon={Trash2}
        destructive
        title="Xóa vai trò?"
        description={
          role
            ? `Bạn chắc chắn muốn xóa vai trò “${roleTitle(role)}”? Thao tác này không thể hoàn tác nếu vai trò không còn người dùng sử dụng.`
            : undefined
        }
        confirmLabel="Xóa vai trò"
        loading={deleteRole.isPending}
        onCancel={() => setConfirmDeleteRole(false)}
        onConfirm={() =>
          deleteRole.mutate(id, {
            onSuccess: () => {
              setConfirmDeleteRole(false);
              toast.success('Đã xóa vai trò.');
              router.replace('/admin/rbac');
            },
            onError: (err) => {
              setConfirmDeleteRole(false);
              toast.error(getErrorMessage(err));
            },
          })
        }
      />
      <ConfirmDialog
        visible={revoking !== null}
        icon={X}
        destructive
        title="Thu hồi quyền?"
        description={revoking ? `Vai trò sẽ mất quyền “${revoking.description || revoking.name}”.` : undefined}
        confirmLabel="Thu hồi"
        loading={revoke.isPending}
        onCancel={() => setRevoking(null)}
        onConfirm={() =>
          revoking &&
          revoke.mutate(revoking.permission_id, {
            onSuccess: () => {
              toast.success('Đã thu hồi quyền.');
              setRevoking(null);
            },
            onError: () => {
              setRevoking(null);
            },
          })
        }
      />
    </Screen>
  );
}
