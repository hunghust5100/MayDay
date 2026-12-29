import { KeyRound, Pencil, ShieldCheck, ShieldPlus, SlidersHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { ApiError, getErrorMessage } from '@/core/api';
import { useClientPagination } from '@/shared/hooks';
import {
  Badge,
  Button,
  Icon,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebStatusPill,
  WEB_PAGE_PADDING,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, removeDiacritics } from '@/shared/utils';

import { roleTitle, usePermissions, useRoles } from '../../hooks/useRbac';
import type { Permission, Role } from '../../types';

type RbacTab = 'roles' | 'permissions';

export type RbacWebViewProps = {
  tab: RbacTab;
  onTabChange: (tab: RbacTab) => void;
  onNavigateHome: () => void;
  onCreateRole: () => void;
  onOpenRole: (roleId: number) => void;
  onOpenPermission: (permissionId: number) => void;
};

const UNGROUPED_KEY = '__ungrouped__';

/** Giao diện Phân quyền RBAC Desktop Web: Tab ngang Vai trò | Quyền hạn, bộ lọc inline và WebDataTable. */
export function RbacWebView({
  tab,
  onTabChange,
  onNavigateHome,
  onCreateRole,
  onOpenRole,
  onOpenPermission,
}: RbacWebViewProps) {
  const rolesQuery = useRoles();
  const permissionsQuery = usePermissions();

  const [roleSearch, setRoleSearch] = useState('');
  const [permSearch, setPermSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const permissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);

  const filteredRoles = useMemo(() => {
    const key = removeDiacritics(roleSearch.trim());
    if (!key) return roles;
    return roles.filter((role) =>
      removeDiacritics([roleTitle(role), role.name, role.role_description].filter(Boolean).join(' ')).includes(
        key,
      ),
    );
  }, [roles, roleSearch]);

  const permissionGroups = useMemo(() => {
    const groupSet = new Set<string>();
    let hasUngrouped = false;
    for (const p of permissions) {
      const group = p.permission_group?.trim();
      if (group) {
        groupSet.add(group);
      } else {
        hasUngrouped = true;
      }
    }
    const sorted = Array.from(groupSet).sort((a, b) => a.localeCompare(b));
    return { sorted, hasUngrouped };
  }, [permissions]);

  const filteredPermissions = useMemo(() => {
    const key = removeDiacritics(permSearch.trim());
    return permissions.filter((p) => {
      if (selectedGroup === UNGROUPED_KEY) {
        if (p.permission_group?.trim()) return false;
      } else if (selectedGroup !== 'all') {
        if ((p.permission_group?.trim() || '') !== selectedGroup) return false;
      }

      if (!key) return true;
      return removeDiacritics(
        [p.description, p.name, p.permission_group].filter(Boolean).join(' '),
      ).includes(key);
    });
  }, [permissions, permSearch, selectedGroup]);

  const rolesPagination = useClientPagination(filteredRoles, 10);
  const permsPagination = useClientPagination(filteredPermissions, 10);

  const roleColumns = useMemo<readonly WebTableColumn<Role>[]>(
    () => [
      {
        key: 'display_name',
        header: 'Vai trò',
        flex: 1.2,
        minWidth: 165,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
              <Icon as={ShieldCheck} size={18} color="primary-strong" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={1} className="min-w-0 flex-1">
              {roleTitle(item)}
            </Text>
          </View>
        ),
      },
      {
        key: 'name',
        header: 'Mã định danh',
        width: 155,
        render: (item) => (
          <View className="max-w-full self-start rounded-md bg-surface-2 px-2.5 py-1">
            <Text variant="tiny" weight="semibold" tone="muted" numberOfLines={1}>
              {item.name}
            </Text>
          </View>
        ),
      },
      {
        key: 'description',
        header: 'Mô tả',
        flex: 1.5,
        minWidth: 180,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {item.role_description || '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 136,
        align: 'right',
        allowOverflow: true,
        render: (item) => (
          <Button
            title="Phân quyền"
            variant="soft"
            size="xs"
            leftIcon={SlidersHorizontal}
            onPress={(e) => {
              e.stopPropagation();
              onOpenRole(item.id);
            }}
          />
        ),
      },
    ],
    [onOpenRole],
  );

  const permissionColumns = useMemo<readonly WebTableColumn<Permission>[]>(
    () => [
      {
        key: 'description',
        header: 'Mô tả quyền',
        flex: 1.4,
        minWidth: 190,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-info-soft">
              <Icon as={KeyRound} size={17} color="info" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={2} className="min-w-0 flex-1">
              {item.description || item.name}
            </Text>
          </View>
        ),
      },
      {
        key: 'name',
        header: 'Mã quyền',
        flex: 1.1,
        minWidth: 150,
        render: (item) => (
          <View className="max-w-full self-start rounded-md bg-surface-2 px-2.5 py-1">
            <Text variant="tiny" weight="semibold" tone="muted" numberOfLines={1}>
              {item.name}
            </Text>
          </View>
        ),
      },
      {
        key: 'group',
        header: 'Nhóm quyền',
        width: 172,
        render: (item) =>
          item.permission_group ? (
            <WebStatusPill label={item.permission_group} tone="info" />
          ) : (
            <WebStatusPill label="Chưa phân nhóm" tone="neutral" />
          ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 92,
        align: 'right',
        allowOverflow: true,
        render: (item) => (
          <Button
            title="Sửa"
            variant="outline"
            size="xs"
            leftIcon={Pencil}
            onPress={(e) => {
              e.stopPropagation();
              onOpenPermission(item.id);
            }}
          />
        ),
      },
    ],
    [onOpenPermission],
  );

  const permError = permissionsQuery.error;
  const isPerm500 = permError instanceof ApiError && permError.httpStatus === 500;
  const permErrorDescription = permError
    ? isPerm500
      ? 'Máy chủ tạm thời trả về HTTP 500 khi truy vấn danh mục quyền hạn. Vui lòng thử lại hoặc kiểm tra trạng thái backend.'
      : getErrorMessage(permError)
    : undefined;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName={WEB_PAGE_PADDING}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full">
          <WebPageHeader
            breadcrumbs={[{ label: 'Tổng quan', onPress: onNavigateHome }, { label: 'Phân quyền' }]}
            title="Phân quyền (RBAC)"
            actions={
              tab === 'roles' ? (
                <Button
                  title="Thêm vai trò"
                  size="sm"
                  leftIcon={ShieldPlus}
                  onPress={onCreateRole}
                />
              ) : undefined
            }
          />

          {/* Tab ngang chuẩn Desktop */}
          <View className="mb-3 flex-row items-center gap-5 border-b border-border">
            {(
              [
                { key: 'roles', label: 'Vai trò', count: roles.length, icon: ShieldCheck },
                { key: 'permissions', label: 'Quyền hạn', count: permissions.length, icon: KeyRound },
              ] as const
            ).map((item) => {
              const active = tab === item.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => onTabChange(item.key)}
                  className={cn(
                    '-mb-[1px] flex-row items-center gap-2 border-b-2 px-1 pb-2.5 pt-0.5',
                    active ? 'border-primary' : 'border-transparent hover:border-border',
                  )}
                >
                  <Icon
                    as={item.icon}
                    size={16}
                    color={active ? 'primary' : 'muted'}
                  />
                  <Text
                    variant="label"
                    className={cn(
                      'text-sm',
                      active ? 'text-primary-strong' : 'text-muted',
                    )}
                  >
                    {item.label}
                  </Text>
                  <Badge
                    label={String(item.count)}
                    tone={active ? 'primary' : 'neutral'}
                    dot={false}
                  />
                </Pressable>
              );
            })}
          </View>

          {tab === 'roles' ? (
            <>
              <WebFilterBar
                searchValue={roleSearch}
                onSearchChange={(v) => {
                  setRoleSearch(v);
                  rolesPagination.setPage(1);
                }}
                searchPlaceholder="Tìm theo tên vai trò, mã định danh hoặc mô tả..."
                showReset={Boolean(roleSearch.trim())}
                onReset={() => {
                  setRoleSearch('');
                  rolesPagination.setPage(1);
                }}
              />

              <WebDataTable
                columns={roleColumns}
                data={rolesPagination.pageItems}
                keyExtractor={(item) => String(item.id)}
                onRowPress={(item) => onOpenRole(item.id)}
                loading={rolesQuery.isLoading}
                error={Boolean(rolesQuery.error) && roles.length === 0}
                errorDescription={rolesQuery.error ? getErrorMessage(rolesQuery.error) : undefined}
                onRetry={() => void rolesQuery.refetch()}
                emptyIcon={ShieldCheck}
                emptyTitle={roleSearch.trim() ? 'Không tìm thấy vai trò' : 'Chưa có vai trò nào'}
                emptyActionLabel={roleSearch.trim() ? 'Xóa tìm kiếm' : 'Thêm vai trò'}
                onEmptyAction={roleSearch.trim() ? () => setRoleSearch('') : onCreateRole}
                pagination={rolesPagination.pagination}
                totalCount={rolesPagination.totalCount}
                minTableWidth={700}
              />
            </>
          ) : (
            <>
              <WebFilterBar
                searchValue={permSearch}
                onSearchChange={(v) => {
                  setPermSearch(v);
                  permsPagination.setPage(1);
                }}
                searchPlaceholder="Tìm theo mã quyền, mô tả hoặc nhóm quyền..."
                showReset={Boolean(permSearch.trim()) || selectedGroup !== 'all'}
                onReset={() => {
                  setPermSearch('');
                  setSelectedGroup('all');
                  permsPagination.setPage(1);
                }}
              >
                <WebFilterPill
                  label="Tất cả"
                  active={selectedGroup === 'all'}
                  count={permissions.length}
                  onPress={() => {
                    setSelectedGroup('all');
                    permsPagination.setPage(1);
                  }}
                />
                {permissionGroups.sorted.map((group) => (
                  <WebFilterPill
                    key={group}
                    label={group}
                    active={selectedGroup === group}
                    onPress={() => {
                      setSelectedGroup(group);
                      permsPagination.setPage(1);
                    }}
                  />
                ))}
                {permissionGroups.hasUngrouped && (
                  <WebFilterPill
                    label="Chưa phân nhóm"
                    active={selectedGroup === UNGROUPED_KEY}
                    onPress={() => {
                      setSelectedGroup(UNGROUPED_KEY);
                      permsPagination.setPage(1);
                    }}
                  />
                )}
              </WebFilterBar>

              <WebDataTable
                columns={permissionColumns}
                data={permsPagination.pageItems}
                keyExtractor={(item) => String(item.id)}
                onRowPress={(item) => onOpenPermission(item.id)}
                loading={permissionsQuery.isLoading}
                error={Boolean(permError) && permissions.length === 0}
                errorTitle="Không thể tải danh sách quyền hạn"
                errorDescription={permErrorDescription}
                onRetry={() => void permissionsQuery.refetch()}
                emptyIcon={KeyRound}
                emptyTitle={
                  permSearch.trim() || selectedGroup !== 'all'
                    ? 'Không tìm thấy quyền phù hợp'
                    : 'Chưa có quyền nào'
                }
                emptyActionLabel={
                  permSearch.trim() || selectedGroup !== 'all' ? 'Xóa bộ lọc' : undefined
                }
                onEmptyAction={() => {
                  setPermSearch('');
                  setSelectedGroup('all');
                  permsPagination.setPage(1);
                }}
                pagination={permsPagination.pagination}
                totalCount={permsPagination.totalCount}
                minTableWidth={700}
              />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
