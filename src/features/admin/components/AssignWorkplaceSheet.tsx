import { Building2, Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useBranches } from '@/features/facilities';
import { SearchBar } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Badge, BottomSheet, Button, EmptyState, ErrorState, Icon, Spinner, Text, toast } from '@/shared/ui';
import { cn } from '@/shared/utils';

import { useAssignUser } from '../hooks/useUsers';
import type { Staff } from '../types';
import { AssignWorkplaceWebModal } from './web/AssignWorkplaceWebModal';

export type AssignWorkplaceSheetProps = {
  visible: boolean;
  staff: Staff;
  onClose: () => void;
};

/** BottomSheet phân công / điều chuyển chi nhánh công tác ngay tại màn chi tiết người dùng. */
export function AssignWorkplaceSheet({ visible, staff, onClose }: AssignWorkplaceSheetProps) {
  const { isDesktopWeb } = useLayoutMode();
  const branches = useBranches(visible);
  const assign = useAssignUser(staff.user_id);

  const [pickedBranchId, setPickedBranchId] = useState<number | null | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const selectedBranchId = pickedBranchId !== undefined ? pickedBranchId : staff.branch_id;

  const resetAndClose = () => {
    setPickedBranchId(undefined);
    setSearch('');
    setError('');
    onClose();
  };

  const handleClose = () => {
    if (assign.isPending) return;
    resetAndClose();
  };

  const allBranches = branches.data ?? [];
  const term = search.trim().toLowerCase();
  const filteredBranches = term
    ? allBranches.filter(
        (b) => b.name.toLowerCase().includes(term) || b.address.toLowerCase().includes(term),
      )
    : allBranches;

  const submit = () => {
    if (selectedBranchId === null) {
      setError('Vui lòng chọn chi nhánh');
      return;
    }
    setError('');
    assign.mutate(
      { branch_id: selectedBranchId, person_id: staff.person_id ?? staff.user_id },
      {
        onSuccess: () => {
          toast.success('Đã cập nhật chi nhánh công tác.');
          resetAndClose();
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  if (isDesktopWeb) {
    return (
      <AssignWorkplaceWebModal
        visible={visible}
        staff={staff}
        branches={filteredBranches}
        totalBranchesCount={allBranches.length}
        isLoading={branches.isLoading}
        errorMessage={branches.error ? getErrorMessage(branches.error) : undefined}
        onRetry={() => void branches.refetch()}
        selectedBranchId={selectedBranchId}
        onSelectBranch={(branchId) => {
          setPickedBranchId(branchId);
          setError('');
        }}
        search={search}
        onSearchChange={setSearch}
        validationError={error}
        isPending={assign.isPending}
        onClose={handleClose}
        onSubmit={submit}
      />
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title="Phân công công tác"
      fixedHeight
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="ghost"
            className="min-w-0 flex-1 self-stretch"
            disabled={assign.isPending}
            onPress={handleClose}
          />
          <Button
            title="Lưu phân công"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            loading={assign.isPending}
            onPress={submit}
          />
        </View>
      }>
      <ScrollView
        className="min-h-0 flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-2.5 pb-2">
        <View className="rounded-xl bg-surface-2 px-3.5 py-2.5">
          <Text variant="caption" tone="muted">
            Nhân viên
          </Text>
          <Text weight="semibold" className="mt-0.5">
            {staff.full_name}
          </Text>
        </View>

        {allBranches.length > 4 && (
          <SearchBar value={search} onChange={setSearch} placeholder="Tìm chi nhánh…" />
        )}

        {branches.isLoading ? (
          <View className="py-8">
            <Spinner />
          </View>
        ) : branches.error ? (
          <ErrorState
            description={getErrorMessage(branches.error)}
            onRetry={() => void branches.refetch()}
          />
        ) : filteredBranches.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={term ? 'Không tìm thấy chi nhánh' : 'Chưa có chi nhánh'}
            className="py-6"
          />
        ) : (
          <View className="gap-2">
            {filteredBranches.map((branch) => {
              const selected = selectedBranchId === branch.id;
              return (
                <Pressable
                  key={branch.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setPickedBranchId(branch.id);
                    setError('');
                  }}
                  className={cn(
                    'flex-row items-center gap-3 rounded-card border px-3.5 py-3 active:opacity-80',
                    selected ? 'border-primary bg-primary-soft/50' : 'border-border bg-surface',
                  )}>
                  <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
                    <Icon as={Building2} size={18} color="primary-strong" />
                  </View>
                  <View className="min-w-0 flex-1 gap-0.5">
                    <Text weight="semibold" numberOfLines={2}>
                      {branch.name}
                    </Text>
                    {Boolean(branch.address) && (
                      <Text variant="caption" tone="muted" numberOfLines={2}>
                        {branch.address}
                      </Text>
                    )}
                    {!branch.is_active && (
                      <View className="mt-1">
                        <Badge label="Ngừng hoạt động" tone="neutral" />
                      </View>
                    )}
                  </View>
                  {selected && (
                    <View className="h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
                      <Icon as={Check} size={14} color="on-primary" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}

        {error ? (
          <Text variant="caption" tone="danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
