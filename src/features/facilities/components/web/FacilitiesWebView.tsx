import { Building2, MapPin, Pencil, Phone, Plus, Stethoscope, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useClientPagination } from '@/shared/hooks';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  InfoGrid,
  Spinner,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebStatusPill,
  toast,
  type WebTableColumn,
} from '@/shared/ui';
import { cn, formatPhone } from '@/shared/utils';

import { useClinics } from '../../hooks/useFacilities';
import { useFacilityMutation } from '../../hooks/useFacilityManagement';
import type { Branch, Clinic } from '../../types';
import { ClinicFormSheet } from '../ClinicFormSheet';

export type FacilitiesWebViewProps = {
  search: string;
  onSearchChange: (value: string) => void;
  onSearch: (term: string) => void;
  isActiveFilter: boolean | undefined;
  onChangeActiveFilter: (value: boolean | undefined) => void;
  branches: readonly Branch[];
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onNavigateHome: () => void;
  onAddBranch: () => void;
  onEditBranch: (branchId: number) => void;
  clinicModal: { branch: Branch; clinic: Clinic | null } | null;
  onOpenClinicModal: (branch: Branch, clinic: Clinic | null) => void;
  onCloseClinicModal: () => void;
};

function BranchMasterItem({
  branch,
  selected,
  onPress,
}: {
  branch: Branch;
  selected: boolean;
  onPress: () => void;
}) {
  const clinicsQuery = useClinics(branch.id);
  const clinicCount = clinicsQuery.data?.length;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        'gap-2 rounded-card border p-3.5',
        selected
          ? 'border-primary bg-primary-soft/45'
          : 'border-border bg-surface hover:border-primary/40 hover:bg-bg/70',
      )}
    >
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
          <View
            className={cn(
              'h-9 w-9 shrink-0 items-center justify-center rounded-tile',
              selected ? 'bg-primary text-on-primary' : 'bg-primary-soft',
            )}
          >
            <Icon as={Building2} size={17} color={selected ? 'on-primary' : 'primary-strong'} />
          </View>
          <View className="min-w-0 flex-1">
            <Text variant="label" numberOfLines={1} className="text-sm">
              {branch.name}
            </Text>
            <Text variant="tiny" tone="muted" numberOfLines={1}>
              {branch.phone ? formatPhone(branch.phone) : 'Chưa có SĐT'}
            </Text>
          </View>
        </View>
        <WebStatusPill
          label={branch.is_active ? 'Hoạt động' : 'Ngừng'}
          tone={branch.is_active ? 'success' : 'neutral'}
        />
      </View>

      {Boolean(branch.address) && (
        <View className="flex-row items-start gap-1.5 pl-0.5">
          <View className="mt-0.5 shrink-0">
            <Icon as={MapPin} size={13} color="subtle" />
          </View>
          <Text variant="tiny" tone="muted" numberOfLines={2} className="flex-1">
            {branch.address}
          </Text>
        </View>
      )}

      <View className="flex-row items-center justify-between border-t border-border/60 pt-2">
        <View className="flex-row items-center gap-1.5">
          <Icon as={Stethoscope} size={13} color="primary" />
          <Text variant="tiny" weight="semibold" tone="primary">
            {clinicsQuery.isLoading ? 'Đang tải phòng khám…' : `${clinicCount ?? 0} phòng khám`}
          </Text>
        </View>
        {selected && (
          <Text variant="tiny" weight="semibold" tone="primary">
            Đang chọn
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function BranchDetailPanel({
  branch,
  onEditBranch,
  onAddClinic,
  onEditClinic,
}: {
  branch: Branch;
  onEditBranch: (branchId: number) => void;
  onAddClinic: (branch: Branch) => void;
  onEditClinic: (branch: Branch, clinic: Clinic) => void;
}) {
  const clinicsQuery = useClinics(branch.id);
  const clinics = useMemo(() => clinicsQuery.data ?? [], [clinicsQuery.data]);
  const clinicsPagination = useClientPagination(clinics, 10);
  const [deleteTarget, setDeleteTarget] = useState<Clinic | null>(null);
  const [confirmDeleteBranch, setConfirmDeleteBranch] = useState(false);
  const { remove } = useFacilityMutation('clinics', deleteTarget?.id);
  const branchMutation = useFacilityMutation('branches', branch.id);

  const clinicColumns = useMemo<readonly WebTableColumn<Clinic>[]>(
    () => [
      {
        key: 'index',
        header: 'STT',
        width: 52,
        align: 'center',
        render: (_item, index) => (
          <Text variant="caption" weight="semibold" tone="muted">
            {(clinicsPagination.page - 1) * clinicsPagination.pageSize + index + 1}
          </Text>
        ),
      },
      {
        key: 'name',
        header: 'Tên phòng khám',
        flex: 1,
        minWidth: 160,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft">
              <Icon as={Stethoscope} size={15} color="primary-strong" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={1} className="min-w-0 flex-1">
              {item.name}
            </Text>
          </View>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 152,
        align: 'right',
        render: (item) => (
          <View className="flex-row items-center justify-end gap-1.5">
            <Button
              title="Sửa"
              size="sm"
              variant="outline"
              leftIcon={Pencil}
              onPress={(e) => {
                e.stopPropagation();
                onEditClinic(branch, item);
              }}
              className="min-h-[32px] px-2.5"
            />
            <Button
              title="Xóa"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={(e) => {
                e.stopPropagation();
                setDeleteTarget(item);
              }}
              className="min-h-[32px] px-2.5"
            />
          </View>
        ),
      },
    ],
    [branch, clinicsPagination.page, clinicsPagination.pageSize, onEditClinic],
  );

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    remove.mutate(undefined, {
      onSuccess: () => {
        toast.success('Đã xóa phòng khám.');
        setDeleteTarget(null);
      },
      onError: (err) => {
        setDeleteTarget(null);
        toast.error(getErrorMessage(err));
      },
    });
  };

  const handleConfirmDeleteBranch = () => {
    branchMutation.remove.mutate(undefined, {
      onSuccess: () => {
        toast.success('Đã xóa chi nhánh.');
        setConfirmDeleteBranch(false);
      },
      onError: (err) => {
        setConfirmDeleteBranch(false);
        toast.error(getErrorMessage(err));
      },
    });
  };

  return (
    <View className="gap-5">
      <Card padding="lg" className="gap-4">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <View className="min-w-0 flex-1 flex-row items-center gap-3.5">
            <View className="h-12 w-12 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
              <Icon as={Building2} size={22} color="primary-strong" />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text variant="h2" numberOfLines={2}>
                  {branch.name}
                </Text>
                <WebStatusPill
                  label={branch.is_active ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                  tone={branch.is_active ? 'success' : 'neutral'}
                />
              </View>
              {Boolean(branch.phone) && (
                <View className="flex-row items-center gap-1.5">
                  <Icon as={Phone} size={14} color="primary" />
                  <Text variant="caption" tone="muted">
                    {formatPhone(branch.phone)}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <View className="shrink-0 flex-row items-center gap-2">
            <Button
              title="Chỉnh sửa"
              size="sm"
              variant="outline"
              leftIcon={Pencil}
              onPress={() => onEditBranch(branch.id)}
            />
            <Button
              title="Xóa"
              size="sm"
              variant="danger-soft"
              leftIcon={Trash2}
              onPress={() => setConfirmDeleteBranch(true)}
            />
          </View>
        </View>

        <Divider />

        <InfoGrid
          columns={2}
          items={[
            { label: 'Tên chi nhánh', value: branch.name },
            {
              label: 'Điện thoại liên hệ',
              value: branch.phone ? formatPhone(branch.phone) : 'Chưa cập nhật',
            },
            { label: 'Địa chỉ', value: branch.address || 'Chưa cập nhật' },
            {
              label: 'Trạng thái',
              value: branch.is_active ? 'Đang hoạt động' : 'Ngừng hoạt động',
            },
          ]}
        />
      </Card>

      <View className="gap-3">
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View className="flex-row items-center gap-2">
            <Icon as={Stethoscope} size={18} color="primary" />
            <Text variant="h3">Phòng khám trực thuộc</Text>
            <Badge label={String(clinics.length)} tone="primary" />
          </View>
          <Button
            title="Thêm phòng khám"
            size="sm"
            leftIcon={Plus}
            onPress={() => onAddClinic(branch)}
          />
        </View>

        <WebDataTable
          columns={clinicColumns}
          data={clinicsPagination.pageItems}
          keyExtractor={(item) => String(item.id)}
          onRowPress={(item) => onEditClinic(branch, item)}
          loading={clinicsQuery.isLoading}
          skeletonRows={4}
          error={Boolean(clinicsQuery.error)}
          errorDescription={clinicsQuery.error ? getErrorMessage(clinicsQuery.error) : undefined}
          onRetry={() => void clinicsQuery.refetch()}
          emptyIcon={Stethoscope}
          emptyTitle="Chi nhánh chưa có phòng khám"
          emptyActionLabel="Thêm phòng khám"
          onEmptyAction={() => onAddClinic(branch)}
          pagination={clinicsPagination.pagination}
          totalCount={clinicsPagination.totalCount}
        />
      </View>

      <ConfirmDialog
        visible={confirmDeleteBranch}
        title="Xóa chi nhánh?"
        description={`Xóa "${branch.name}"? Thao tác không thể hoàn tác nếu chi nhánh vẫn còn dữ liệu liên kết.`}
        confirmLabel="Xóa"
        destructive
        loading={branchMutation.remove.isPending}
        onCancel={() => {
          if (!branchMutation.remove.isPending) setConfirmDeleteBranch(false);
        }}
        onConfirm={handleConfirmDeleteBranch}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xóa phòng khám?"
        description={
          deleteTarget
            ? `Xóa "${deleteTarget.name}" khỏi ${branch.name}? Thao tác không thể hoàn tác nếu phòng khám vẫn còn dữ liệu liên kết.`
            : ''
        }
        confirmLabel="Xóa"
        destructive
        loading={remove.isPending}
        onCancel={() => {
          if (!remove.isPending) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </View>
  );
}

/** Giao diện Cơ sở vật chất Desktop Web: Master-Detail 2 cột (Chi nhánh trái, Chi tiết & Phòng khám phải). */
export function FacilitiesWebView({
  search,
  onSearchChange,
  onSearch,
  isActiveFilter,
  onChangeActiveFilter,
  branches,
  isLoading,
  error,
  onRetry,
  onNavigateHome,
  onAddBranch,
  onEditBranch,
  clinicModal,
  onOpenClinicModal,
  onCloseClinicModal,
}: FacilitiesWebViewProps) {
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? branches[0] ?? null,
    [branches, selectedBranchId],
  );

  const hasFilters = Boolean(search.trim()) || isActiveFilter !== undefined;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Cơ sở vật chất' },
            ]}
            title="Cơ sở vật chất"
            actions={
              <Button
                title="Thêm chi nhánh"
                size="sm"
                leftIcon={Building2}
                onPress={onAddBranch}
              />
            }
          />

          <WebFilterBar
            searchValue={search}
            onSearchChange={onSearchChange}
            onSearch={onSearch}
            searchPlaceholder="Tìm theo tên chi nhánh, địa chỉ, số điện thoại…"
            showReset={hasFilters}
            onReset={() => {
              onSearchChange('');
              onSearch('');
              onChangeActiveFilter(undefined);
            }}
          >
            <WebFilterPill
              label="Tất cả"
              active={isActiveFilter === undefined}
              onPress={() => onChangeActiveFilter(undefined)}
            />
            <WebFilterPill
              label="Hoạt động"
              active={isActiveFilter === true}
              onPress={() => onChangeActiveFilter(true)}
            />
            <WebFilterPill
              label="Ngừng hoạt động"
              active={isActiveFilter === false}
              onPress={() => onChangeActiveFilter(false)}
            />
          </WebFilterBar>

          {isLoading ? (
            <Card padding="lg" className="items-center py-14">
              <Spinner />
            </Card>
          ) : error ? (
            <Card padding="lg">
              <ErrorState description={getErrorMessage(error)} onRetry={onRetry} />
            </Card>
          ) : branches.length === 0 ? (
            <Card padding="lg">
              <EmptyState
                icon={Building2}
                title={hasFilters ? 'Không tìm thấy chi nhánh' : 'Chưa có chi nhánh nào'}
                description={
                  hasFilters
                    ? 'Thử thay đổi từ khóa tìm kiếm hoặc trạng thái hoạt động.'
                    : 'Bắt đầu bằng cách tạo chi nhánh đầu tiên cho hệ thống.'
                }
                actionLabel={hasFilters ? 'Xóa bộ lọc' : 'Thêm chi nhánh'}
                onAction={
                  hasFilters
                    ? () => {
                        onSearchChange('');
                        onSearch('');
                        onChangeActiveFilter(undefined);
                      }
                    : onAddBranch
                }
              />
            </Card>
          ) : (
            <WebDetailLayout
              asidePosition="left"
              asideWidth={330}
              stickyAside
              aside={
                <Card padding="md" className="gap-3">
                  <View className="flex-row items-center justify-between">
                    <Text variant="h3">Danh sách chi nhánh</Text>
                    <Badge label={String(branches.length)} tone="primary" />
                  </View>
                  <Divider />
                  <View className="gap-2.5">
                    {branches.map((branch) => (
                      <BranchMasterItem
                        key={branch.id}
                        branch={branch}
                        selected={activeBranch?.id === branch.id}
                        onPress={() => setSelectedBranchId(branch.id)}
                      />
                    ))}
                  </View>
                </Card>
              }
              main={
                activeBranch ? (
                  <BranchDetailPanel
                    key={activeBranch.id}
                    branch={activeBranch}
                    onEditBranch={onEditBranch}
                    onAddClinic={(b) => onOpenClinicModal(b, null)}
                    onEditClinic={(b, c) => onOpenClinicModal(b, c)}
                  />
                ) : null
              }
            />
          )}
        </View>
      </ScrollView>

      <ClinicFormSheet
        visible={clinicModal !== null}
        branch={clinicModal?.branch ?? null}
        clinic={clinicModal?.clinic ?? null}
        onClose={onCloseClinicModal}
      />
    </View>
  );
}
