import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Building2, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { SearchBar } from '@/shared/form';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import {
  BottomSheet,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  Screen,
  ScreenTitle,
  SegmentedControl,
  Spinner,
  Text,
} from '@/shared/ui';

import { BranchCard } from '../components/BranchCard';
import { ClinicFormSheet } from '../components/ClinicFormSheet';
import { FacilitiesWebView } from '../components/web/FacilitiesWebView';
import { useBranches } from '../hooks/useFacilities';
import type { Branch, Clinic } from '../types';

type StatusFilter = 'all' | 'active' | 'inactive';

function statusToIsActive(status: StatusFilter): boolean | undefined {
  if (status === 'active') return true;
  if (status === 'inactive') return false;
  return undefined;
}

function isActiveToStatus(isActive: boolean | undefined): StatusFilter {
  if (isActive === true) return 'active';
  if (isActive === false) return 'inactive';
  return 'all';
}

/** Quản lý cơ sở vật chất: danh sách Chi nhánh kèm Phòng khám trực thuộc. */
export function FacilitiesScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [isActiveFilter, setIsActiveFilter] = useState<boolean | undefined>(undefined);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<StatusFilter>('all');
  const [clinicModal, setClinicModal] = useState<{ branch: Branch; clinic: Clinic | null } | null>(null);

  const lazyEnabled = useLazyTabEnabled();
  const branches = useBranches(lazyEnabled, {
    keyword: keyword || undefined,
    is_active: isActiveFilter,
  });
  const items = branches.data ?? [];
  const activeFilterCount = Number(isActiveFilter !== undefined);

  const openFilters = () => {
    setDraftStatus(isActiveToStatus(isActiveFilter));
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setIsActiveFilter(statusToIsActive(draftStatus));
    setFilterOpen(false);
  };

  if (isDesktopWeb) {
    return (
      <FacilitiesWebView
        search={search}
        onSearchChange={setSearch}
        onSearch={setKeyword}
        isActiveFilter={isActiveFilter}
        onChangeActiveFilter={setIsActiveFilter}
        branches={items}
        isLoading={branches.isLoading}
        error={branches.error}
        onRetry={() => void branches.refetch()}
        onNavigateHome={() => router.navigate('/admin')}
        onAddBranch={() => router.push('/admin/facilities/branches/new')}
        onEditBranch={(branchId) => router.push(`/admin/facilities/branches/${branchId}`)}
        clinicModal={clinicModal}
        onOpenClinicModal={(branch, clinic) => setClinicModal({ branch, clinic })}
        onCloseClinicModal={() => setClinicModal(null)}
      />
    );
  }

  return (
    <Screen
      header={
        <ScreenTitle
          title="Cơ sở vật chất"
          right={
            <Button
              title="Thêm chi nhánh"
              size="sm"
              leftIcon={Building2}
              onPress={() => router.push('/admin/facilities/branches/new')}
            />
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={branches.isRefetching}
          onRefresh={() => {
            void queryClient.invalidateQueries({ queryKey: ['facilities'] });
          }}
        />
      }>
      <View className="gap-3">
        <View className="flex-row items-center gap-2">
          <SearchBar
            value={search}
            onChange={setSearch}
            onSearch={setKeyword}
            placeholder="Tìm theo tên chi nhánh, địa chỉ, SĐT…"
            className="flex-1"
          />
          <IconButton
            icon={SlidersHorizontal}
            accessibilityLabel="Bộ lọc cơ sở"
            variant={activeFilterCount > 0 ? 'soft' : 'surface'}
            badge={activeFilterCount > 0 ? activeFilterCount : undefined}
            onPress={openFilters}
          />
        </View>

        {isActiveFilter !== undefined && (
          <View className="flex-row flex-wrap items-center gap-2">
            <Chip
              variant="soft"
              label={`Trạng thái: ${isActiveFilter ? 'Hoạt động' : 'Ngừng hoạt động'}`}
              onRemove={() => setIsActiveFilter(undefined)}
            />
          </View>
        )}

        {!lazyEnabled || branches.isLoading ? (
          <View className="py-10">
            <Spinner />
          </View>
        ) : branches.error ? (
          <ErrorState
            description={getErrorMessage(branches.error)}
            onRetry={() => void branches.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={keyword || activeFilterCount > 0 ? 'Không tìm thấy chi nhánh' : 'Chưa có chi nhánh'}
            description={
              keyword || activeFilterCount > 0
                ? 'Thử đổi từ khóa hoặc bộ lọc.'
                : 'Nhấn Thêm chi nhánh ở góc trên để tạo mới.'
            }
          />
        ) : (
          <View className="gap-3">
            {items.map((branch) => (
              <BranchCard
                key={branch.id}
                branch={branch}
                onPressBranch={() => router.push(`/admin/facilities/branches/${branch.id}`)}
                onAddClinic={() => setClinicModal({ branch, clinic: null })}
                onPressClinic={(clinic) => setClinicModal({ branch, clinic })}
              />
            ))}
          </View>
        )}
      </View>

      <BottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Lọc cơ sở"
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Đặt lại"
              size="sm"
              variant="ghost"
              className="min-w-0 flex-1 self-stretch"
              onPress={() => {
                setIsActiveFilter(undefined);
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
                { value: 'active', label: 'Hoạt động' },
                { value: 'inactive', label: 'Ngừng hoạt động' },
              ]}
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <ClinicFormSheet
        visible={clinicModal !== null}
        branch={clinicModal?.branch ?? null}
        clinic={clinicModal?.clinic ?? null}
        onClose={() => setClinicModal(null)}
      />
    </Screen>
  );
}
