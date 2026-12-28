import {
  AlertTriangle,
  ArrowLeft,
  Check,
  KeyRound,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useFormState } from 'react-hook-form';
import { Platform, Pressable, ScrollView, TextInput, View, type TextStyle } from 'react-native';

import { applyFieldErrors, getErrorMessage } from '@/core/api';
import { FormField, TextField, useZodForm } from '@/shared/form';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebDetailLayout,
  WebFilterPill,
  WebPageHeader,
  WebStickyActionBar,
  toast,
} from '@/shared/ui';
import { cn, formatDate, removeDiacritics } from '@/shared/utils';

import {
  roleTitle,
  useAssignPermissions,
  useDeleteRole,
  usePermissions,
  useRevokePermission,
  useUpdateRole,
} from '../../hooks/useRbac';
import { roleSchema } from '../../schemas';
import type { Permission, Role, RolePermission } from '../../types';

type PermFilterMode = 'all' | 'granted' | 'ungranted';

const WEB_OUTLINE_NONE =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

function RoleInfoFormCard({ role }: { role: Role }) {
  const update = useUpdateRole(role.id);
  const form = useZodForm(roleSchema, {
    defaultValues: {
      name: role.name,
      display_name: role.display_name,
      description: role.role_description ?? '',
    },
  });
  const { control } = form;
  const { isDirty } = useFormState({ control });

  const submit = form.handleSubmit(({ description, ...values }) =>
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
          toast.success('Đã cập nhật thông tin vai trò.');
        },
        onError: (err) =>
          applyFieldErrors(err, form.setError, {
            '4001': ['name', 'Tên vai trò đã tồn tại'],
          }),
      },
    ),
  );

  return (
    <Card padding="lg" className="gap-4">
      <View className="flex-row items-center gap-2">
        <Icon as={ShieldCheck} size={18} color="primary" />
        <Text variant="h3">Thông tin vai trò</Text>
      </View>
      <Divider />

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
            placeholder="Mô tả phạm vi của vai trò"
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            error={error}
          />
        )}
      />

      <View className="flex-row items-center justify-end gap-2 pt-1">
        {isDirty && (
          <Button
            title="Đặt lại"
            variant="ghost"
            size="sm"
            leftIcon={RotateCcw}
            disabled={update.isPending}
            onPress={() => form.reset()}
          />
        )}
        <Button
          title="Lưu thông tin"
          size="sm"
          leftIcon={Save}
          disabled={!isDirty}
          loading={update.isPending}
          onPress={() => void submit()}
        />
      </View>
    </Card>
  );
}

export type RoleDetailWebViewProps = {
  roleId: number;
  role?: Role;
  rolesLoaded: boolean;
  granted?: readonly RolePermission[];
  grantedLoading: boolean;
  grantedError: unknown;
  onRetryGranted: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRbac: () => void;
  onDeletedRole: () => void;
};

/** Giao diện Chi tiết Vai trò Desktop Web: 2 cột (trái sửa/xóa vai trò, phải ma trận quyền gom nhóm). */
export function RoleDetailWebView({
  roleId,
  role,
  rolesLoaded,
  granted,
  grantedLoading,
  grantedError,
  onRetryGranted,
  onBack,
  onNavigateHome,
  onNavigateRbac,
  onDeletedRole,
}: RoleDetailWebViewProps) {
  const permissionsQuery = usePermissions();
  const assignPermissions = useAssignPermissions(roleId);
  const revokePermission = useRevokePermission(roleId);
  const deleteRole = useDeleteRole();

  const [draftIds, setDraftIds] = useState<number[] | null>(null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<PermFilterMode>('all');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [revokingPerm, setRevokingPerm] = useState<RolePermission | null>(null);

  const grantedIds = useMemo(() => (granted ?? []).map((p) => p.permission_id), [granted]);
  const grantedSet = useMemo(() => new Set(grantedIds), [grantedIds]);
  const activeIds = useMemo(() => draftIds ?? grantedIds, [draftIds, grantedIds]);
  const selectedSet = useMemo(() => new Set(activeIds), [activeIds]);

  const diff = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const id of selectedSet) {
      if (!grantedSet.has(id)) added += 1;
    }
    for (const id of grantedSet) {
      if (!selectedSet.has(id)) removed += 1;
    }
    return { added, removed, hasChanges: added > 0 || removed > 0 };
  }, [grantedSet, selectedSet]);

  const { confirmDialog, allowExit, guardAction } = useUnsavedChangesGuard(diff.hasChanges);

  const allPermissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);

  const groupedPermissions = useMemo(() => {
    const key = removeDiacritics(search.trim());
    const filtered = allPermissions.filter((perm) => {
      const isSelected = selectedSet.has(perm.id);
      if (filterMode === 'granted' && !isSelected) return false;
      if (filterMode === 'ungranted' && isSelected) return false;
      if (!key) return true;
      return removeDiacritics(
        [perm.description, perm.name, perm.permission_group].filter(Boolean).join(' '),
      ).includes(key);
    });

    const map = new Map<string, Permission[]>();
    for (const perm of filtered) {
      const groupName = perm.permission_group?.trim() || 'Khác';
      const list = map.get(groupName);
      if (list) {
        list.push(perm);
      } else {
        map.set(groupName, [perm]);
      }
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([group, items]) => ({ group, items }));
  }, [allPermissions, filterMode, search, selectedSet]);

  const togglePermission = (permissionId: number) => {
    const next = new Set(selectedSet);
    if (next.has(permissionId)) {
      next.delete(permissionId);
    } else {
      next.add(permissionId);
    }
    setDraftIds(Array.from(next));
  };

  const toggleGroup = (items: readonly Permission[]) => {
    const allChecked = items.every((p) => selectedSet.has(p.id));
    const next = new Set(selectedSet);
    for (const item of items) {
      if (allChecked) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
    }
    setDraftIds(Array.from(next));
  };

  const handleSavePermissions = () => {
    assignPermissions.mutate(Array.from(selectedSet), {
      onSuccess: () => {
        allowExit();
        setDraftIds(null);
        toast.success('Đã cập nhật quyền hạn cho vai trò.');
      },
      onError: (err) => toast.error(getErrorMessage(err)),
    });
  };

  const handleDeleteRole = () => {
    deleteRole.mutate(roleId, {
      onSuccess: () => {
        allowExit();
        setConfirmDeleteOpen(false);
        toast.success('Đã xóa vai trò.');
        onDeletedRole();
      },
      onError: (err) => {
        setConfirmDeleteOpen(false);
        toast.error(getErrorMessage(err));
      },
    });
  };

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: () => guardAction(onNavigateHome) },
              { label: 'Phân quyền', onPress: () => guardAction(onNavigateRbac) },
              { label: role ? roleTitle(role) : `Vai trò #${roleId}` },
            ]}
            title={role ? roleTitle(role) : `Vai trò #${roleId}`}
            subtitle={role ? `Mã định danh: ${role.name}` : undefined}
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={() => guardAction(onBack)}
              />
            }
          />

          {!role && rolesLoaded ? (
            <Card padding="lg" className="py-10">
              <EmptyState
                icon={ShieldCheck}
                title={`Không tìm thấy vai trò #${roleId}`}
                actionLabel="Quay về Phân quyền"
                onAction={onNavigateRbac}
              />
            </Card>
          ) : role ? (
            <WebDetailLayout
              asidePosition="left"
              asideWidth={350}
              aside={
                <>
                  <RoleInfoFormCard key={role.id} role={role} />

                  <Card padding="lg" className="gap-3">
                    <Button
                      title="Xóa vai trò"
                      variant="danger-soft"
                      size="sm"
                      leftIcon={Trash2}
                      fullWidth
                      onPress={() => setConfirmDeleteOpen(true)}
                    />
                  </Card>
                </>
              }
              main={
                <Card padding="lg" className="gap-4">
                  {/* Thanh tiêu đề & hành động lưu ma trận quyền */}
                  <View className="flex-row flex-wrap items-center justify-between gap-3">
                    <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-2">
                      <Icon as={KeyRound} size={18} color="primary" />
                      <Text variant="h3">Phân quyền chi tiết</Text>
                      {allPermissions.length > 0 && (
                        <Badge
                          label={`${selectedSet.size} / ${allPermissions.length}`}
                          tone="neutral"
                        />
                      )}
                      {diff.added > 0 && <Badge label={`+${diff.added} thêm`} tone="success" />}
                      {diff.removed > 0 && <Badge label={`-${diff.removed} gỡ`} tone="danger" />}
                    </View>

                    {allPermissions.length > 0 && (
                      <View className="flex-row items-center gap-2">
                        {diff.hasChanges && (
                          <Button
                            title="Hủy thay đổi"
                            variant="ghost"
                            size="sm"
                            disabled={assignPermissions.isPending}
                            onPress={() => setDraftIds(null)}
                          />
                        )}
                        <Button
                          title="Lưu quyền hạn"
                          size="sm"
                          leftIcon={Save}
                          disabled={!diff.hasChanges || grantedLoading}
                          loading={assignPermissions.isPending}
                          onPress={handleSavePermissions}
                        />
                      </View>
                    )}
                  </View>

                  <Divider />

                  {/* Ô tìm nhanh + lọc trạng thái cấp */}
                  <View className="flex-row flex-wrap items-center gap-3">
                    <View className="h-[38px] min-w-[240px] flex-1 flex-row items-center gap-2 rounded-[10px] border border-border bg-bg px-3">
                      <Icon as={Search} size={15} color="subtle" />
                      <TextInput
                        value={search}
                        onChangeText={setSearch}
                        placeholder="Tìm nhanh quyền theo tên, mã hoặc nhóm..."
                        placeholderTextColor={colors.subtle}
                        autoCorrect={false}
                        className="min-w-0 flex-1 font-sans text-sm text-text"
                        style={WEB_OUTLINE_NONE}
                      />
                      {Boolean(search) && (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setSearch('')}
                          className="h-6 w-6 items-center justify-center rounded-full hover:bg-surface-2"
                        >
                          <Icon as={X} size={13} color="muted" />
                        </Pressable>
                      )}
                    </View>

                    <View className="flex-row items-center gap-2">
                      <WebFilterPill
                        label="Tất cả"
                        active={filterMode === 'all'}
                        onPress={() => setFilterMode('all')}
                      />
                      <WebFilterPill
                        label="Đã cấp"
                        active={filterMode === 'granted'}
                        onPress={() => setFilterMode('granted')}
                      />
                      <WebFilterPill
                        label="Chưa cấp"
                        active={filterMode === 'ungranted'}
                        onPress={() => setFilterMode('ungranted')}
                      />
                    </View>
                  </View>

                  {/* Nội dung danh sách quyền */}
                  {grantedLoading || permissionsQuery.isLoading ? (
                    <View className="items-center py-12">
                      <Spinner />
                    </View>
                  ) : grantedError && !granted ? (
                    <ErrorState description={getErrorMessage(grantedError)} onRetry={onRetryGranted} />
                  ) : permissionsQuery.error && allPermissions.length === 0 ? (
                    <View className="gap-4">
                      <View className="flex-row items-start justify-between gap-3 rounded-input border border-warning/30 bg-warning-soft p-4">
                        <View className="flex-1 flex-row items-start gap-2.5">
                          <Icon as={AlertTriangle} size={18} color="warning" />
                          <View className="min-w-0 flex-1 gap-0.5">
                            <Text variant="caption" weight="semibold" tone="warning">
                              Không tải được toàn bộ danh mục quyền ({getErrorMessage(permissionsQuery.error)})
                            </Text>
                            <Text variant="tiny" tone="muted">
                              Bạn vẫn có thể xem và thu hồi các quyền đang được cấp bên dưới.
                            </Text>
                          </View>
                        </View>
                        <Button
                          title="Thử lại"
                          variant="outline"
                          size="sm"
                          onPress={() => void permissionsQuery.refetch()}
                        />
                      </View>

                      {granted && granted.length > 0 ? (
                        <View className="gap-2">
                          {granted.map((perm) => (
                            <View
                              key={perm.permission_id}
                              className="flex-row items-center justify-between gap-3 rounded-input border border-border bg-surface px-4 py-3"
                            >
                              <View className="min-w-0 flex-1">
                                <Text variant="caption" weight="semibold">
                                  {perm.description || perm.name}
                                </Text>
                                <Text variant="tiny" tone="muted">
                                  {perm.name} · Cấp ngày {formatDate(perm.assigned_at)}
                                </Text>
                              </View>
                              <Button
                                title="Thu hồi"
                                variant="danger-soft"
                                size="sm"
                                leftIcon={X}
                                onPress={() => setRevokingPerm(perm)}
                                className="min-h-[34px] px-3"
                              />
                            </View>
                          ))}
                        </View>
                      ) : (
                        <EmptyState icon={KeyRound} title="Vai trò chưa có quyền nào" className="py-8" />
                      )}
                    </View>
                  ) : groupedPermissions.length === 0 ? (
                    <EmptyState
                      icon={KeyRound}
                      title="Không có quyền phù hợp"
                      description="Thử xóa bộ lọc hoặc đổi từ khóa tìm kiếm."
                      actionLabel="Đặt lại bộ lọc"
                      onAction={() => {
                        setSearch('');
                        setFilterMode('all');
                      }}
                      className="py-10"
                    />
                  ) : (
                    <View className="gap-5">
                      {groupedPermissions.map(({ group, items }) => {
                        const checkedInGroup = items.filter((p) => selectedSet.has(p.id)).length;
                        const allChecked = checkedInGroup === items.length;

                        return (
                          <View
                            key={group}
                            className="overflow-hidden rounded-card border border-border bg-bg/45"
                          >
                            <View className="flex-row items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2.5">
                              <View className="flex-row items-center gap-2">
                                <Text variant="caption" weight="bold">
                                  {group}
                                </Text>
                                <Badge
                                  label={`${checkedInGroup}/${items.length}`}
                                  tone={checkedInGroup > 0 ? 'primary' : 'neutral'}
                                />
                              </View>
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => toggleGroup(items)}
                                className="rounded-md px-2 py-1 hover:bg-primary-soft/70 active:opacity-75"
                              >
                                <Text variant="tiny" weight="semibold" tone="primary">
                                  {allChecked ? 'Bỏ chọn nhóm' : 'Chọn tất cả'}
                                </Text>
                              </Pressable>
                            </View>

                            <View className="-mx-1.5 flex-row flex-wrap p-3">
                              {items.map((perm) => {
                                const checked = selectedSet.has(perm.id);
                                return (
                                  <View key={perm.id} className="mb-2.5 w-1/2 px-1.5">
                                    <Pressable
                                      accessibilityRole="checkbox"
                                      accessibilityState={{ checked }}
                                      onPress={() => togglePermission(perm.id)}
                                      className={cn(
                                        'h-full flex-row items-start gap-3 rounded-input border p-3 active:opacity-85',
                                        checked
                                          ? 'border-primary bg-primary-soft/45'
                                          : 'border-border bg-surface hover:border-primary/40',
                                      )}
                                    >
                                      <View
                                        className={cn(
                                          'mt-0.5 h-5 w-5 shrink-0 items-center justify-center rounded-md border-2',
                                          checked
                                            ? 'border-primary bg-primary'
                                            : 'border-subtle bg-surface',
                                        )}
                                      >
                                        {checked && (
                                          <Icon
                                            as={Check}
                                            size={13}
                                            strokeWidth={3}
                                            color="on-primary"
                                          />
                                        )}
                                      </View>
                                      <View className="min-w-0 flex-1 gap-1">
                                        <Text
                                          variant="caption"
                                          weight={checked ? 'semibold' : 'medium'}
                                          numberOfLines={2}
                                        >
                                          {perm.description || perm.name}
                                        </Text>
                                        <Text variant="tiny" tone="muted" numberOfLines={1}>
                                          {perm.name}
                                        </Text>
                                      </View>
                                    </Pressable>
                                  </View>
                                );
                              })}
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </Card>
              }
            />
          ) : (
            <Card padding="lg" className="items-center py-12">
              <Spinner />
            </Card>
          )}
        </View>
      </ScrollView>

      {diff.hasChanges && (
        <WebStickyActionBar
          mode="static"
          maxWidth={1360}
          statusText={`Thay đổi quyền: +${diff.added} / -${diff.removed}`}
          statusTone="warning"
        >
          <Button
            title="Hủy thay đổi"
            variant="outline"
            size="sm"
            disabled={assignPermissions.isPending}
            onPress={() => setDraftIds(null)}
          />
          <Button
            title="Lưu quyền hạn"
            size="sm"
            leftIcon={Save}
            loading={assignPermissions.isPending}
            onPress={handleSavePermissions}
          />
        </WebStickyActionBar>
      )}

      {confirmDialog}

      <ConfirmDialog
        visible={confirmDeleteOpen}
        icon={Trash2}
        destructive
        title="Xóa vai trò?"
        description={
          role
            ? `Bạn chắc chắn muốn xóa vai trò "${roleTitle(role)}"? Thao tác này không thể hoàn tác.`
            : undefined
        }
        confirmLabel="Xóa vai trò"
        loading={deleteRole.isPending}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteRole}
      />

      <ConfirmDialog
        visible={revokingPerm !== null}
        icon={X}
        destructive
        title="Thu hồi quyền?"
        description={
          revokingPerm
            ? `Vai trò sẽ mất quyền “${revokingPerm.description || revokingPerm.name}”.`
            : undefined
        }
        confirmLabel="Thu hồi"
        loading={revokePermission.isPending}
        onCancel={() => setRevokingPerm(null)}
        onConfirm={() =>
          revokingPerm &&
          revokePermission.mutate(revokingPerm.permission_id, {
            onSuccess: () => {
              toast.success('Đã thu hồi quyền.');
              setRevokingPerm(null);
            },
          })
        }
      />
    </View>
  );
}
