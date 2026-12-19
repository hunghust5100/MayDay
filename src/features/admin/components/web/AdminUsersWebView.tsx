import {
  Building2,
  Check,
  ChevronDown,
  Eye,
  Lock,
  LockOpen,
  Pencil,
  ShieldCheck,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getRoleGroup, type SessionUser } from '@/core/auth';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Icon,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebModal,
  WebPageHeader,
  WebStatusPill,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, formatPhone } from '@/shared/utils';

import { roleTitle } from '../../hooks/useRbac';
import type { AdminStaffSummary, Role, Staff, UserFilters, UserListItem } from '../../types';
import { AssignWorkplaceSheet } from '../AssignWorkplaceSheet';

export type AdminUsersWebViewProps = {
  users: readonly UserListItem[];
  totalCount: number;
  isLoading: boolean;
  isError: boolean;
  errorDescription?: string;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  currentUser: SessionUser | null;
  roles: readonly Role[];
  roleLabel: (roleId: number) => string;
  staffList: readonly AdminStaffSummary[];
  search: string;
  onSearchChange: (value: string) => void;
  onSearch: (term: string) => void;
  filters: Pick<UserFilters, 'role_id' | 'is_active'>;
  onChangeFilters: (next: Pick<UserFilters, 'role_id' | 'is_active'>) => void;
  onResetAll: () => void;
  onNavigateHome: () => void;
  onOpenUser: (userId: number) => void;
  onEditUser: (userId: number) => void;
  onCreateUser: () => void;
  onCreateStaff: () => void;
  lockTarget: UserListItem | null;
  lockPending: boolean;
  onRequestToggleLock: (user: UserListItem) => void;
  onCancelLock: () => void;
  onConfirmLock: () => void;
  assignStaff: Staff | null;
  onOpenAssign: (staff: Staff) => void;
  onCloseAssign: () => void;
};

/** Giao diện Quản lý Người dùng Desktop Web: FilterBar inline + WebDataTable 6 cột + thao tác nhanh. */
export function AdminUsersWebView({
  users,
  totalCount,
  isLoading,
  isError,
  errorDescription,
  hasMore,
  loadingMore,
  onLoadMore,
  onRetry,
  currentUser,
  roles,
  roleLabel,
  staffList,
  search,
  onSearchChange,
  onSearch,
  filters,
  onChangeFilters,
  onResetAll,
  onNavigateHome,
  onOpenUser,
  onEditUser,
  onCreateUser,
  onCreateStaff,
  lockTarget,
  lockPending,
  onRequestToggleLock,
  onCancelLock,
  onConfirmLock,
  assignStaff,
  onOpenAssign,
  onCloseAssign,
}: AdminUsersWebViewProps) {
  const [roleModalOpen, setRoleModalOpen] = useState(false);

  const staffByPersonId = useMemo(() => {
    const map = new Map<number, AdminStaffSummary>();
    for (const item of staffList) {
      map.set(item.person_id, item);
    }
    return map;
  }, [staffList]);

  const hasActiveFilters =
    Boolean(search.trim()) || filters.is_active !== undefined || filters.role_id !== undefined;

  const selectedRoleText =
    filters.role_id !== undefined ? roleLabel(filters.role_id) : 'Tất cả vai trò';

  const columns = useMemo<readonly WebTableColumn<UserListItem>[]>(
    () => [
      {
        key: 'user',
        header: 'Người dùng',
        flex: 1.5,
        minWidth: 220,
        render: (item) => {
          const isSelf =
            currentUser != null &&
            (item.user_id === currentUser.user_id ||
              (item.person_id != null &&
                currentUser.person_id != null &&
                item.person_id === currentUser.person_id));
          const avatarUrl =
            item.avatar_url || !isSelf ? item.avatar_url : (currentUser?.avatar_url ?? null);

          return (
            <View className="min-w-0 flex-row items-center gap-3">
              <Avatar uri={avatarUrl} name={item.full_name} size="sm" />
              <View className="min-w-0 flex-1 flex-row items-center gap-2">
                <Text variant="caption" weight="semibold" numberOfLines={1} className="shrink">
                  {item.full_name}
                </Text>
                {isSelf && <Badge label="Bạn" tone="primary" />}
              </View>
            </View>
          );
        },
      },
      {
        key: 'account',
        header: 'SĐT / Tài khoản',
        flex: 1.1,
        minWidth: 165,
        render: (item) => {
          const phone = formatPhone(item.phone);
          const showUsername = Boolean(item.username && item.username !== item.phone);
          return (
            <View className="min-w-0">
              <Text variant="caption" weight="medium" numberOfLines={1}>
                {phone || '—'}
              </Text>
              {showUsername ? (
                <Text variant="tiny" tone="muted" numberOfLines={1}>
                  @{item.username}
                </Text>
              ) : null}
            </View>
          );
        },
      },
      {
        key: 'role',
        header: 'Vai trò',
        width: 165,
        render: (item) => (
          <View className="self-start rounded-full bg-primary-soft px-2.5 py-1">
            <Text className="font-sans-semibold text-xs text-primary-strong" numberOfLines={1}>
              {roleLabel(item.role_id)}
            </Text>
          </View>
        ),
      },
      {
        key: 'workplace',
        header: 'Đơn vị công tác',
        flex: 1.1,
        minWidth: 165,
        render: (item) => {
          const group = getRoleGroup(item.role_id, item.role_name);
          if (group !== 'staff') {
            return (
              <Text variant="caption" tone="subtle" numberOfLines={1}>
                —
              </Text>
            );
          }
          const staffInfo = staffByPersonId.get(item.person_id ?? item.user_id);
          return staffInfo?.branch_name ? (
            <Text variant="caption" numberOfLines={1}>
              {staffInfo.branch_name}
            </Text>
          ) : (
            <Text variant="caption" tone="muted" numberOfLines={1}>
              Chưa phân công
            </Text>
          );
        },
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 145,
        render: (item) =>
          item.is_active === 1 ? (
            <WebStatusPill label="Đang hoạt động" tone="success" />
          ) : (
            <WebStatusPill label="Đã khóa" tone="danger" />
          ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 168,
        align: 'right',
        render: (item) => {
          const isSelf =
            currentUser != null &&
            (item.user_id === currentUser.user_id ||
              (item.person_id != null &&
                currentUser.person_id != null &&
                item.person_id === currentUser.person_id));
          const group = getRoleGroup(item.role_id, item.role_name);
          const locked = item.is_active !== 1;
          const staffInfo = staffByPersonId.get(item.person_id ?? item.user_id);

          return (
            <View className="flex-row items-center justify-end gap-1">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xem ${item.full_name}`}
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenUser(item.user_id);
                }}
                className="h-8 w-8 items-center justify-center rounded-lg hover:bg-primary-soft/60 active:opacity-75"
              >
                <Icon as={Eye} size={16} color="muted" />
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Sửa ${item.full_name}`}
                onPress={(e) => {
                  e.stopPropagation();
                  onEditUser(item.user_id);
                }}
                className="h-8 w-8 items-center justify-center rounded-lg hover:bg-primary-soft/60 active:opacity-75"
              >
                <Icon as={Pencil} size={16} color="muted" />
              </Pressable>

              {group === 'staff' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Phân công ${item.full_name}`}
                  onPress={(e) => {
                    e.stopPropagation();
                    onOpenAssign({
                      user_id: item.user_id,
                      person_id: item.person_id ?? item.user_id,
                      full_name: item.full_name,
                      gender: null,
                      branch_id: staffInfo?.branch_id ?? null,
                      branch_name: staffInfo?.branch_name ?? null,
                      created_at: item.created_at,
                    });
                  }}
                  className="h-8 w-8 items-center justify-center rounded-lg hover:bg-primary-soft/60 active:opacity-75"
                >
                  <Icon as={Building2} size={16} color="primary" />
                </Pressable>
              )}

              {!isSelf && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={locked ? `Mở khóa ${item.full_name}` : `Khóa ${item.full_name}`}
                  onPress={(e) => {
                    e.stopPropagation();
                    onRequestToggleLock(item);
                  }}
                  className={cn(
                    'h-8 w-8 items-center justify-center rounded-lg active:opacity-75',
                    locked ? 'hover:bg-success-soft' : 'hover:bg-danger-soft',
                  )}
                >
                  <Icon as={locked ? LockOpen : Lock} size={16} color={locked ? 'success' : 'danger'} />
                </Pressable>
              )}
            </View>
          );
        },
      },
    ],
    [currentUser, onEditUser, onOpenAssign, onOpenUser, onRequestToggleLock, roleLabel, staffByPersonId],
  );

  const lockTargetLocked = lockTarget ? lockTarget.is_active !== 1 : false;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[{ label: 'Tổng quan', onPress: onNavigateHome }, { label: 'Người dùng' }]}
            title="Quản lý người dùng"
            subtitle="Tìm kiếm, lọc theo vai trò/trạng thái, phân công đơn vị công tác cho nhân viên và quản lý khóa tài khoản."
            badge={
              totalCount > 0 ? (
                <Badge label={`${totalCount} tài khoản`} tone="primary" />
              ) : undefined
            }
            actions={
              <>
                <Button
                  title="Thêm nhân viên"
                  variant="outline"
                  size="sm"
                  leftIcon={Building2}
                  onPress={onCreateStaff}
                />
                <Button
                  title="Thêm người dùng"
                  size="sm"
                  leftIcon={UserPlus}
                  onPress={onCreateUser}
                />
              </>
            }
          />

          <WebFilterBar
            searchValue={search}
            onSearchChange={onSearchChange}
            onSearch={onSearch}
            searchPlaceholder="Tìm theo họ tên, số điện thoại..."
            showReset={hasActiveFilters}
            onReset={onResetAll}
          >
            <WebFilterPill
              label="Tất cả"
              active={filters.is_active === undefined}
              onPress={() => onChangeFilters({ ...filters, is_active: undefined })}
            />
            <WebFilterPill
              label="Đang hoạt động"
              active={filters.is_active === true}
              onPress={() => onChangeFilters({ ...filters, is_active: true })}
            />
            <WebFilterPill
              label="Đã khóa"
              active={filters.is_active === false}
              onPress={() => onChangeFilters({ ...filters, is_active: false })}
            />

            <View className="mx-1 h-5 w-[1px] bg-border" />

            <View className="flex-row items-center gap-1">
              <Pressable
                accessibilityRole="button"
                onPress={() => setRoleModalOpen(true)}
                className={cn(
                  'h-[36px] flex-row items-center gap-2 rounded-full border px-3.5',
                  filters.role_id !== undefined
                    ? 'border-primary bg-primary-soft'
                    : 'border-border bg-surface hover:border-primary/40 hover:bg-bg',
                )}
              >
                <Icon
                  as={ShieldCheck}
                  size={14}
                  color={filters.role_id !== undefined ? 'primary-strong' : 'muted'}
                />
                <Text
                  variant="caption"
                  weight="semibold"
                  className={filters.role_id !== undefined ? 'text-primary-strong' : 'text-muted'}
                >
                  {selectedRoleText}
                </Text>
                <Icon
                  as={ChevronDown}
                  size={14}
                  color={filters.role_id !== undefined ? 'primary-strong' : 'muted'}
                />
              </Pressable>

              {filters.role_id !== undefined && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Bỏ lọc vai trò"
                  onPress={() => onChangeFilters({ ...filters, role_id: undefined })}
                  className="h-7 w-7 items-center justify-center rounded-full hover:bg-surface-2"
                >
                  <Icon as={X} size={14} color="muted" />
                </Pressable>
              )}
            </View>
          </WebFilterBar>

          <WebDataTable
            columns={columns}
            data={users}
            keyExtractor={(item) => String(item.user_id)}
            onRowPress={(item) => onOpenUser(item.user_id)}
            loading={isLoading}
            error={isError}
            errorDescription={errorDescription}
            onRetry={onRetry}
            emptyIcon={UsersRound}
            emptyTitle="Không tìm thấy người dùng"
            emptyDescription={
              hasActiveFilters
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc hiện tại.'
                : 'Chưa có tài khoản nào trong hệ thống.'
            }
            emptyActionLabel={hasActiveFilters ? 'Xóa bộ lọc' : 'Thêm người dùng'}
            onEmptyAction={hasActiveFilters ? onResetAll : onCreateUser}
            hasMore={hasMore}
            loadingMore={loadingMore}
            onLoadMore={onLoadMore}
            totalCount={totalCount}
            minTableWidth={980}
          />
        </View>
      </ScrollView>

      {/* Modal chọn vai trò lọc */}
      <WebModal
        visible={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title="Lọc theo vai trò"
        subtitle="Chọn vai trò cần hiển thị trong danh sách người dùng."
        size="sm"
      >
        <View className="gap-1.5">
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onChangeFilters({ ...filters, role_id: undefined });
              setRoleModalOpen(false);
            }}
            className={cn(
              'flex-row items-center justify-between rounded-input border px-3.5 py-2.5',
              filters.role_id === undefined
                ? 'border-primary bg-primary-soft/50'
                : 'border-border bg-surface hover:bg-bg',
            )}
          >
            <Text variant="caption" weight={filters.role_id === undefined ? 'semibold' : 'medium'}>
              Tất cả vai trò
            </Text>
            {filters.role_id === undefined && <Icon as={Check} size={16} color="primary" />}
          </Pressable>

          {roles.map((role) => {
            const active = filters.role_id === role.id;
            return (
              <Pressable
                key={role.id}
                accessibilityRole="button"
                onPress={() => {
                  onChangeFilters({ ...filters, role_id: role.id });
                  setRoleModalOpen(false);
                }}
                className={cn(
                  'flex-row items-center justify-between rounded-input border px-3.5 py-2.5',
                  active
                    ? 'border-primary bg-primary-soft/50'
                    : 'border-border bg-surface hover:bg-bg',
                )}
              >
                <View className="min-w-0 flex-1 pr-2">
                  <Text variant="caption" weight={active ? 'semibold' : 'medium'} numberOfLines={1}>
                    {roleTitle(role)}
                  </Text>
                  <Text variant="tiny" tone="muted" numberOfLines={1}>
                    {role.name}
                  </Text>
                </View>
                {active && <Icon as={Check} size={16} color="primary" />}
              </Pressable>
            );
          })}
        </View>
      </WebModal>

      {/* Xác nhận khóa / mở khóa nhanh */}
      <ConfirmDialog
        visible={lockTarget !== null}
        icon={lockTargetLocked ? LockOpen : Lock}
        destructive={!lockTargetLocked}
        title={lockTargetLocked ? 'Mở khóa tài khoản?' : 'Khóa tài khoản?'}
        description={
          lockTarget
            ? lockTargetLocked
              ? `${lockTarget.full_name} sẽ có thể đăng nhập lại vào hệ thống.`
              : `${lockTarget.full_name} sẽ không thể đăng nhập cho đến khi được mở khóa.`
            : undefined
        }
        confirmLabel={lockTargetLocked ? 'Mở khóa' : 'Khóa tài khoản'}
        loading={lockPending}
        onCancel={onCancelLock}
        onConfirm={onConfirmLock}
      />

      {/* Modal phân công công tác */}
      {assignStaff && (
        <AssignWorkplaceSheet
          visible={Boolean(assignStaff)}
          staff={assignStaff}
          onClose={onCloseAssign}
        />
      )}
    </View>
  );
}
