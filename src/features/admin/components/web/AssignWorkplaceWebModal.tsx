import { Building2, Check } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { Branch } from '@/features/facilities';
import { SearchBar } from '@/shared/form';
import { Badge, Button, EmptyState, ErrorState, Icon, Spinner, Text, WebModal } from '@/shared/ui';
import { cn } from '@/shared/utils';

import type { Staff } from '../../types';

export type AssignWorkplaceWebModalProps = {
  visible: boolean;
  staff: Staff;
  branches: readonly Branch[];
  totalBranchesCount: number;
  isLoading: boolean;
  errorMessage?: string;
  onRetry: () => void;
  selectedBranchId: number | null;
  onSelectBranch: (branchId: number) => void;
  search: string;
  onSearchChange: (value: string) => void;
  validationError: string;
  isPending: boolean;
  onClose: () => void;
  onSubmit: () => void;
};

/** Modal Desktop Web phân công / điều chuyển chi nhánh công tác cho nhân viên. */
export function AssignWorkplaceWebModal({
  visible,
  staff,
  branches,
  totalBranchesCount,
  isLoading,
  errorMessage,
  onRetry,
  selectedBranchId,
  onSelectBranch,
  search,
  onSearchChange,
  validationError,
  isPending,
  onClose,
  onSubmit,
}: AssignWorkplaceWebModalProps) {
  const term = search.trim();

  return (
    <WebModal
      visible={visible}
      onClose={onClose}
      title="Phân công công tác"
      subtitle={`Chọn chi nhánh công tác cho nhân viên ${staff.full_name}`}
      size="md"
      closeOnEsc={!isPending}
      closeOnBackdrop={!isPending}
      footer={
        <>
          <Button
            title="Hủy"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onPress={onClose}
          />
          <Button
            title="Lưu phân công"
            size="sm"
            loading={isPending}
            onPress={onSubmit}
          />
        </>
      }
    >
      <View className="gap-4">
        <View className="flex-row items-center justify-between rounded-input border border-border bg-bg px-4 py-3">
          <View className="min-w-0 flex-1">
            <Text variant="tiny" tone="muted">
              Nhân viên được phân công
            </Text>
            <Text variant="label" className="mt-0.5" numberOfLines={1}>
              {staff.full_name}
            </Text>
          </View>
          {staff.branch_name ? (
            <Badge label={`Hiện tại: ${staff.branch_name}`} tone="primary" />
          ) : (
            <Badge label="Chưa phân công" tone="neutral" />
          )}
        </View>

        {totalBranchesCount > 4 && (
          <SearchBar value={search} onChange={onSearchChange} placeholder="Tìm theo tên hoặc địa chỉ chi nhánh..." />
        )}

        {isLoading ? (
          <View className="items-center py-10">
            <Spinner />
          </View>
        ) : errorMessage ? (
          <ErrorState description={errorMessage} onRetry={onRetry} />
        ) : branches.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={term ? 'Không tìm thấy chi nhánh phù hợp' : 'Chưa có chi nhánh nào'}
            className="py-8"
          />
        ) : (
          <View className="-mx-1.5 flex-row flex-wrap">
            {branches.map((branch) => {
              const selected = selectedBranchId === branch.id;
              return (
                <View key={branch.id} className="mb-3 w-1/2 px-1.5">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => onSelectBranch(branch.id)}
                    className={cn(
                      'h-full flex-row items-start gap-3 rounded-card border p-3.5 active:opacity-85',
                      selected
                        ? 'border-primary bg-primary-soft/55'
                        : 'border-border bg-surface hover:border-primary/40 hover:bg-bg/70',
                    )}
                  >
                    <View className="mt-0.5 h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
                      <Icon as={Building2} size={18} color="primary-strong" />
                    </View>
                    <View className="min-w-0 flex-1 gap-1">
                      <Text variant="caption" weight="semibold" numberOfLines={2}>
                        {branch.name}
                      </Text>
                      {Boolean(branch.address) && (
                        <Text variant="tiny" tone="muted" numberOfLines={2}>
                          {branch.address}
                        </Text>
                      )}
                      {!branch.is_active && (
                        <View className="mt-0.5">
                          <Badge label="Ngừng hoạt động" tone="neutral" />
                        </View>
                      )}
                    </View>
                    {selected && (
                      <View className="h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary">
                        <Icon as={Check} size={12} color="on-primary" />
                      </View>
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {validationError ? (
          <Text variant="caption" tone="danger" accessibilityRole="alert">
            {validationError}
          </Text>
        ) : null}
      </View>
    </WebModal>
  );
}
