import {
  ArrowRight,
  BriefcaseMedical,
  Building2,
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  Lock,
  Pill,
  ShieldCheck,
  UserPlus,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import type { UserListItem } from '@/features/admin';
import type { Branch } from '@/features/facilities';
import { shadowStyle } from '@/shared/theme';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  IconTile,
  Spinner,
  StatCard,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
  type IconTileTone,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, formatDate, formatPhone } from '@/shared/utils';

type AdminStats = {
  total: number;
  patients: number;
  staff: number;
  locked: number;
};

type QuickActionItem = {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  tone: IconTileTone;
  onPress: () => void;
};

export type AdminHomeWebViewProps = {
  stats?: AdminStats;
  recentUsers: readonly UserListItem[];
  usersLoading: boolean;
  usersError: unknown;
  onRetryUsers: () => void;
  roleLabel: (roleId: number) => string;
  branches: readonly Branch[];
  branchesLoading: boolean;
  branchesError: unknown;
  onRetryBranches: () => void;
  onNavigateUsers: () => void;
  onNavigateNewUser: () => void;
  onOpenUser: (userId: number) => void;
  onNavigateRbac: () => void;
  onNavigateFacilities: () => void;
  onNavigateTemplates: () => void;
  onNavigateCatalogs: () => void;
  onNavigateRecords: () => void;
};

/** Giao diện Tổng quan Admin trên Desktop Web: 4 KPI, thao tác nhanh 3 cột, bảng người dùng & cơ sở hoạt động. */
export function AdminHomeWebView({
  stats,
  recentUsers,
  usersLoading,
  usersError,
  onRetryUsers,
  roleLabel,
  branches,
  branchesLoading,
  branchesError,
  onRetryBranches,
  onNavigateUsers,
  onNavigateNewUser,
  onOpenUser,
  onNavigateRbac,
  onNavigateFacilities,
  onNavigateTemplates,
  onNavigateCatalogs,
  onNavigateRecords,
}: AdminHomeWebViewProps) {
  const formatStat = (n: number | undefined) => (n === undefined ? '–' : n);

  const quickActions: readonly QuickActionItem[] = useMemo(
    () => [
      {
        key: 'new-user',
        label: 'Thêm người dùng',
        description: 'Tạo tài khoản bệnh nhân hoặc nhân viên mới',
        icon: UserPlus,
        tone: 'teal',
        onPress: onNavigateNewUser,
      },
      {
        key: 'rbac',
        label: 'Vai trò & quyền hạn',
        description: 'Thiết lập ma trận phân quyền RBAC hệ thống',
        icon: ShieldCheck,
        tone: 'indigo',
        onPress: onNavigateRbac,
      },
      {
        key: 'facilities',
        label: 'Cơ sở vật chất',
        description: 'Quản lý chi nhánh và phòng khám trực thuộc',
        icon: Building2,
        tone: 'amber',
        onPress: onNavigateFacilities,
      },
      {
        key: 'templates',
        label: 'Mẫu phiếu khám',
        description: 'Thiết kế biểu mẫu khai báo & khám động',
        icon: FileSpreadsheet,
        tone: 'teal',
        onPress: onNavigateTemplates,
      },
      {
        key: 'catalogs',
        label: 'Danh mục y khoa',
        description: 'Thuốc điều trị, loại xét nghiệm & đặc điểm sẩn phù',
        icon: Pill,
        tone: 'rose',
        onPress: onNavigateCatalogs,
      },
      {
        key: 'records',
        label: 'Hồ sơ bệnh án',
        description: 'Tra cứu và theo dõi toàn bộ hồ sơ bệnh án',
        icon: ClipboardList,
        tone: 'indigo',
        onPress: onNavigateRecords,
      },
    ],
    [
      onNavigateCatalogs,
      onNavigateFacilities,
      onNavigateNewUser,
      onNavigateRbac,
      onNavigateRecords,
      onNavigateTemplates,
    ],
  );

  const userColumns = useMemo<readonly WebTableColumn<UserListItem>[]>(
    () => [
      {
        key: 'user',
        header: 'Người dùng',
        flex: 1.4,
        minWidth: 190,
        render: (item) => (
          <View className="min-w-0 flex-row items-center gap-3">
            <Avatar uri={item.avatar_url} name={item.full_name} size="sm" />
            <View className="min-w-0 flex-1">
              <Text variant="caption" weight="semibold" numberOfLines={1}>
                {item.full_name}
              </Text>
              {item.username ? (
                <Text variant="tiny" tone="muted" numberOfLines={1}>
                  @{item.username}
                </Text>
              ) : null}
            </View>
          </View>
        ),
      },
      {
        key: 'phone',
        header: 'Số điện thoại',
        width: 135,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {formatPhone(item.phone) || '—'}
          </Text>
        ),
      },
      {
        key: 'role',
        header: 'Vai trò',
        width: 145,
        render: (item) => (
          <View className="self-start rounded-full bg-primary-soft px-2.5 py-1">
            <Text className="font-sans-semibold text-xs text-primary-strong" numberOfLines={1}>
              {roleLabel(item.role_id)}
            </Text>
          </View>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 140,
        render: (item) =>
          item.is_active === 1 ? (
            <WebStatusPill label="Đang hoạt động" tone="success" />
          ) : (
            <WebStatusPill label="Đã khóa" tone="danger" />
          ),
      },
      {
        key: 'created_at',
        header: 'Ngày tạo',
        width: 110,
        align: 'right',
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {formatDate(item.created_at) || '—'}
          </Text>
        ),
      },
    ],
    [roleLabel],
  );

  const visibleBranches = branches.slice(0, 6);

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-6">
          <WebPageHeader
            title="Tổng quan hệ thống"
            subtitle="Theo dõi nhanh số liệu tài khoản, thao tác quản trị và cơ sở hoạt động trong hệ thống MayDay."
            actions={
              <>
                <Button
                  title="Danh sách người dùng"
                  variant="outline"
                  size="sm"
                  leftIcon={UsersRound}
                  onPress={onNavigateUsers}
                />
                <Button
                  title="Thêm người dùng"
                  size="sm"
                  leftIcon={UserPlus}
                  onPress={onNavigateNewUser}
                />
              </>
            }
          />

          {/* 4 thẻ KPI trên 1 hàng */}
          <View className="flex-row gap-4">
            {(
              [
                { label: 'Tổng tài khoản', value: stats?.total, icon: UsersRound, tone: 'teal' },
                { label: 'Bệnh nhân', value: stats?.patients, icon: UserRound, tone: 'indigo' },
                {
                  label: 'Nhân viên & quản trị',
                  value: stats?.staff,
                  icon: BriefcaseMedical,
                  tone: 'amber',
                },
                { label: 'Đã khóa', value: stats?.locked, icon: Lock, tone: 'rose' },
              ] as const
            ).map((stat) => (
              <View key={stat.label} className="min-w-0 flex-1">
                <StatCard
                  label={stat.label}
                  value={formatStat(stat.value)}
                  icon={stat.icon}
                  tone={stat.tone}
                  onPress={onNavigateUsers}
                  className="h-full hover:border-primary/40"
                />
              </View>
            ))}
          </View>

          {/* Lưới thao tác nhanh 3 cột */}
          <View className="gap-3">
            <View className="flex-row items-center justify-between">
              <Text variant="h2">Thao tác nhanh</Text>
              <Text variant="caption" tone="muted">
                Truy cập nhanh các phân hệ quản trị
              </Text>
            </View>

            <View className="-mx-2 flex-row flex-wrap">
              {quickActions.map((action) => (
                <View key={action.key} className="mb-4 w-1/3 px-2">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    onPress={action.onPress}
                    className="h-full flex-row items-center gap-3.5 rounded-card border border-border bg-surface p-4 hover:border-primary/45 hover:bg-primary-soft/15 active:opacity-85"
                    style={shadowStyle.card}
                  >
                    <IconTile icon={action.icon} tone={action.tone} size="md" />
                    <View className="min-w-0 flex-1 gap-0.5">
                      <Text variant="label" className="text-[14.5px]" numberOfLines={1}>
                        {action.label}
                      </Text>
                      <Text variant="caption" tone="muted" numberOfLines={1}>
                        {action.description}
                      </Text>
                    </View>
                    <Icon as={ChevronRight} size={18} color="subtle" />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>

          {/* Khối xem nhanh 2 cột: Người dùng gần đây + Cơ sở hoạt động */}
          <WebDetailLayout
            asideWidth={380}
            stickyAside={false}
            main={
              <View className="gap-3">
                <View className="flex-row items-center justify-between">
                  <Text variant="h2">Người dùng gần đây</Text>
                  <Button
                    title="Xem tất cả"
                    variant="ghost"
                    size="sm"
                    rightIcon={ArrowRight}
                    onPress={onNavigateUsers}
                  />
                </View>

                <WebDataTable
                  columns={userColumns}
                  data={recentUsers.slice(0, 6)}
                  keyExtractor={(item) => String(item.user_id)}
                  onRowPress={(item) => onOpenUser(item.user_id)}
                  loading={usersLoading}
                  skeletonRows={5}
                  error={Boolean(usersError) && recentUsers.length === 0}
                  errorDescription={usersError ? getErrorMessage(usersError) : undefined}
                  onRetry={onRetryUsers}
                  emptyIcon={UsersRound}
                  emptyTitle="Chưa có người dùng"
                  emptyDescription="Thêm tài khoản mới để bắt đầu quản lý."
                  emptyActionLabel="Thêm người dùng"
                  onEmptyAction={onNavigateNewUser}
                  minTableWidth={640}
                />
              </View>
            }
            aside={
              <View className="gap-3">
                <View className="flex-row items-center justify-between">
                  <Text variant="h2">Cơ sở hoạt động</Text>
                  <Button
                    title="Quản lý cơ sở"
                    variant="ghost"
                    size="sm"
                    rightIcon={ArrowRight}
                    onPress={onNavigateFacilities}
                  />
                </View>

                <Card padding="none" className="overflow-hidden">
                  {branchesLoading ? (
                    <View className="items-center py-10">
                      <Spinner />
                    </View>
                  ) : branchesError && branches.length === 0 ? (
                    <ErrorState
                      description={getErrorMessage(branchesError)}
                      onRetry={onRetryBranches}
                      className="py-8"
                    />
                  ) : visibleBranches.length === 0 ? (
                    <EmptyState
                      icon={Building2}
                      title="Chưa có cơ sở nào"
                      actionLabel="Quản lý cơ sở"
                      onAction={onNavigateFacilities}
                      className="py-8"
                    />
                  ) : (
                    <View>
                      {visibleBranches.map((branch, idx) => (
                        <Pressable
                          key={branch.id}
                          accessibilityRole="button"
                          onPress={onNavigateFacilities}
                          className={cn(
                            'flex-row items-start justify-between gap-3 px-4 py-3.5 hover:bg-bg/75 active:opacity-80',
                            idx < visibleBranches.length - 1 && 'border-b border-border/70',
                          )}
                        >
                          <View className="min-w-0 flex-1 gap-0.5">
                            <Text variant="caption" weight="semibold" numberOfLines={1}>
                              {branch.name}
                            </Text>
                            <Text variant="tiny" tone="muted" numberOfLines={2}>
                              {branch.address || 'Chưa cập nhật địa chỉ'}
                            </Text>
                          </View>
                          <WebStatusPill
                            label={branch.is_active ? 'Hoạt động' : 'Tạm ngưng'}
                            tone={branch.is_active ? 'success' : 'neutral'}
                          />
                        </Pressable>
                      ))}
                    </View>
                  )}
                </Card>
              </View>
            }
          />
        </View>
      </ScrollView>
    </View>
  );
}
