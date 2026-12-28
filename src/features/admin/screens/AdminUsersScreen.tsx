import { useRouter } from 'expo-router';
import { SlidersHorizontal, UserPlus, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useSession } from '@/core/auth';
import { SearchBar } from '@/shared/form';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import {
  BottomSheet,
  Button,
  Chip,
  IconButton,
  PaginatedList,
  Screen,
  ScreenTitle,
  SegmentedControl,
  Text,
  toast,
} from '@/shared/ui';

import { UserCard } from '../components/UserCard';
import { AdminUsersWebView } from '../components/web/AdminUsersWebView';
import { roleTitle, useRoleLabel, useRoles } from '../hooks/useRbac';
import { useStaffList, useToggleUserActive, useUsers, useUsersPage } from '../hooks/useUsers';
import type { Staff, UserFilters, UserListItem } from '../types';

type StatusFilter = 'all' | 'active' | 'locked';

function statusToIsActive(status: StatusFilter): boolean | undefined {
  if (status === 'active') return true;
  if (status === 'locked') return false;
  return undefined;
}

function isActiveToStatus(isActive: boolean | undefined): StatusFilter {
  if (isActive === true) return 'active';
  if (isActive === false) return 'locked';
  return 'all';
}

/** admin02 — Tab "Người dùng": tìm kiếm, lọc, phân trang. */
export function AdminUsersScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const auth = useSession();
  const currentUser = auth.status === 'signedIn' ? auth.user : null;

  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [filters, setFilters] = useState<Pick<UserFilters, 'role_id' | 'is_active'>>({});
  const [webPage, setWebPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<StatusFilter>('all');
  const [draftRoleId, setDraftRoleId] = useState('');
  const [lockTarget, setLockTarget] = useState<UserListItem | null>(null);
  const [assignStaff, setAssignStaff] = useState<Staff | null>(null);

  const lazyEnabled = useLazyTabEnabled();
  const { data: roles = [] } = useRoles(lazyEnabled);
  const roleLabel = useRoleLabel(lazyEnabled);
  const queryFilters = {
    keyword: keyword || undefined,
    role_id: filters.role_id,
    is_active: filters.is_active,
  };
  const { listProps } = useUsers(queryFilters, { enabled: lazyEnabled && !isDesktopWeb });
  const webQuery = useUsersPage(queryFilters, {
    page: webPage,
    enabled: lazyEnabled && isDesktopWeb,
  });
  const staffListQuery = useStaffList(lazyEnabled && isDesktopWeb);
  const toggleLock = useToggleUserActive();

  if (isDesktopWeb) {
    return (
      <AdminUsersWebView
        users={webQuery.items}
        totalCount={webQuery.total}
        isLoading={webQuery.isInitialLoading}
        isError={webQuery.isErrorOnly}
        errorDescription={webQuery.errorDescription}
        pagination={{
          page: webQuery.page,
          totalPages: webQuery.totalPages,
          pageSize: webQuery.pageSize,
          onPageChange: setWebPage,
        }}
        onRetry={() => void webQuery.refetch()}
        currentUser={currentUser}
        roles={roles}
        roleLabel={roleLabel}
        staffList={staffListQuery.data ?? []}
        search={search}
        onSearchChange={setSearch}
        onSearch={(term) => {
          setKeyword(term);
          setWebPage(1);
        }}
        filters={filters}
        onChangeFilters={(next) => {
          setFilters(next);
          setWebPage(1);
        }}
        onResetAll={() => {
          setSearch('');
          setKeyword('');
          setFilters({});
          setWebPage(1);
        }}
        onNavigateHome={() => router.navigate('/admin')}
        onOpenUser={(userId) => router.push(`/admin/users/${userId}`)}
        onEditUser={(userId) => router.push(`/admin/users/${userId}/edit`)}
        onCreateUser={() => router.push('/admin/users/new')}
        lockTarget={lockTarget}
        lockPending={toggleLock.isPending}
        onRequestToggleLock={setLockTarget}
        onCancelLock={() => setLockTarget(null)}
        onConfirmLock={() => {
          if (!lockTarget) return;
          const nextActive = lockTarget.is_active !== 1;
          toggleLock.mutate(
            { userId: lockTarget.user_id, isActive: nextActive },
            {
              onSuccess: () => {
                toast.success(nextActive ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
                setLockTarget(null);
              },
            },
          );
        }}
        assignStaff={assignStaff}
        onOpenAssign={setAssignStaff}
        onCloseAssign={() => setAssignStaff(null)}
      />
    );
  }

  const activeFilterCount = Number(filters.role_id !== undefined) + Number(filters.is_active !== undefined);

  const openFilters = () => {
    setDraftStatus(isActiveToStatus(filters.is_active));
    setDraftRoleId(filters.role_id !== undefined ? String(filters.role_id) : '');
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setFilters({
      is_active: statusToIsActive(draftStatus),
      role_id: draftRoleId ? Number(draftRoleId) : undefined,
    });
    setFilterOpen(false);
  };

  const filterChips = [
    filters.is_active !== undefined
      ? {
          key: 'status',
          label: `Trạng thái: ${filters.is_active ? 'Đang hoạt động' : 'Đã khóa'}`,
          onRemove: () => setFilters((prev) => ({ ...prev, is_active: undefined })),
        }
      : null,
    filters.role_id !== undefined
      ? {
          key: 'role',
          label: `Vai trò: ${roleLabel(filters.role_id)}`,
          onRemove: () => setFilters((prev) => ({ ...prev, role_id: undefined })),
        }
      : null,
  ].filter((chip): chip is { key: string; label: string; onRemove: () => void } => chip !== null);

  return (
    <Screen
      scroll={false}
      header={
        <ScreenTitle
          title="Người dùng"
          right={<Button title="Thêm mới" size="sm" leftIcon={UserPlus} onPress={() => router.push('/admin/users/new')} />}
        />
      }>
      <View className="gap-2.5 pb-3">
        <View className="flex-row items-center gap-2">
          <SearchBar
            value={search}
            onChange={setSearch}
            onSearch={setKeyword}
            placeholder="Tìm theo tên, số điện thoại…"
            className="flex-1"
          />
          <IconButton
            icon={SlidersHorizontal}
            accessibilityLabel="Bộ lọc người dùng"
            variant={activeFilterCount > 0 ? 'soft' : 'surface'}
            badge={activeFilterCount > 0 ? activeFilterCount : undefined}
            onPress={openFilters}
          />
        </View>
        {filterChips.length > 0 && (
          <View className="flex-row flex-wrap items-center gap-2">
            {filterChips.map((chip) => (
              <Chip key={chip.key} variant="soft" label={chip.label} onRemove={chip.onRemove} />
            ))}
            {filterChips.length > 1 && (
              <Button title="Xóa tất cả" size="sm" variant="ghost" onPress={() => setFilters({})} />
            )}
          </View>
        )}
      </View>
      <PaginatedList
        {...listProps}
        isLoading={!lazyEnabled || listProps.isLoading}
        padded={false}
        keyExtractor={(user) => String(user.user_id)}
        renderItem={({ item }) => {
          const isCurrentUser =
            currentUser != null &&
            (item.user_id === currentUser.user_id ||
              (item.person_id != null && currentUser.person_id != null && item.person_id === currentUser.person_id));
          const resolvedUser =
            item.avatar_url || !isCurrentUser
              ? item
              : { ...item, avatar_url: currentUser?.avatar_url ?? null };
          return (
            <UserCard
              user={resolvedUser}
              roleLabel={roleLabel(item.role_id)}
              onPress={() => router.push(`/admin/users/${item.user_id}`)}
            />
          );
        }}
        emptyIcon={UsersRound}
        emptyTitle="Không có người dùng"
        emptyDescription={keyword || activeFilterCount > 0 ? 'Thử đổi từ khóa hoặc bộ lọc.' : undefined}
      />
      <BottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Lọc người dùng"
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Đặt lại"
              size="sm"
              variant="ghost"
              className="min-w-0 flex-1 self-stretch"
              onPress={() => {
                setFilters({});
                setFilterOpen(false);
              }}
            />
            <Button title="Áp dụng" size="sm" className="min-w-0 flex-1 self-stretch" onPress={applyFilters} />
          </View>
        }>
        <ScrollView className="min-h-0" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 pb-3">
          <View className="gap-2">
            <Text variant="label">Trạng thái</Text>
            <SegmentedControl
              wrap
              value={draftStatus}
              onChange={setDraftStatus}
              options={[
                { value: 'all', label: 'Tất cả' },
                { value: 'active', label: 'Đang hoạt động' },
                { value: 'locked', label: 'Đã khóa' },
              ]}
            />
          </View>
          <View className="gap-2">
            <Text variant="label">Vai trò</Text>
            <SegmentedControl
              wrap
              value={draftRoleId}
              onChange={setDraftRoleId}
              options={[
                { value: '', label: 'Tất cả' },
                ...roles.map((role) => ({ value: String(role.id), label: roleTitle(role) })),
              ]}
            />
          </View>
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}
