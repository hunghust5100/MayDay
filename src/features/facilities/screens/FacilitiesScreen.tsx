import { useRouter } from 'expo-router';
import { Building2, DoorOpen } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { SelectField } from '@/shared/form';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  Screen,
  ScreenTitle,
  SegmentedControl,
  Spinner,
} from '@/shared/ui';

import { facilityLabels, type FacilityKind } from '../api/management-api';
import { useBranches, useClinics } from '../hooks/useFacilities';
import type { Branch, Clinic } from '../types';

/** Quản lý cơ sở vật chất 2 cấp: Chi nhánh & Phòng khám trực thuộc. */
export function FacilitiesScreen() {
  const router = useRouter();
  const [kind, setKind] = useState<FacilityKind>('branches');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);

  const branches = useBranches();
  const effectiveBranchId = selectedBranchId ?? branches.data?.[0]?.id ?? null;
  const clinics = useClinics(effectiveBranchId, kind === 'clinics');

  const activeQuery = kind === 'branches' ? branches : clinics;
  const items = activeQuery.data ?? [];

  const renderBranchSubtitle = (row: Branch) =>
    [row.address, row.phone || null].filter(Boolean).join(' · ') || undefined;

  return (
    <Screen
      header={
        <ScreenTitle
          title="Cơ sở vật chất"
          right={
            <Button
              title={kind === 'branches' ? 'Thêm chi nhánh' : 'Thêm phòng'}
              size="sm"
              leftIcon={kind === 'branches' ? Building2 : DoorOpen}
              onPress={() => {
                if (kind === 'clinics' && effectiveBranchId) {
                  router.push(`/admin/facilities/${kind}/new?branchId=${effectiveBranchId}`);
                } else {
                  router.push(`/admin/facilities/${kind}/new`);
                }
              }}
            />
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={activeQuery.isRefetching}
          onRefresh={() => {
            void activeQuery.refetch();
          }}
        />
      }
    >
      <View className="gap-4">
        <SegmentedControl
          value={kind}
          onChange={setKind}
          options={(Object.keys(facilityLabels) as FacilityKind[]).map((value) => ({
            value,
            label: facilityLabels[value],
          }))}
        />

        {kind === 'clinics' && (
          <SelectField
            label="Chi nhánh"
            leftIcon={Building2}
            placeholder={branches.isLoading ? 'Đang tải…' : 'Chọn chi nhánh'}
            options={(branches.data ?? []).map((b) => ({ value: b.id, label: b.name, description: b.address }))}
            value={effectiveBranchId}
            onChange={(id) => setSelectedBranchId(id)}
          />
        )}

        {activeQuery.isLoading ? (
          <View className="py-10">
            <Spinner />
          </View>
        ) : activeQuery.error ? (
          <ErrorState
            description={getErrorMessage(activeQuery.error)}
            onRetry={() => void activeQuery.refetch()}
          />
        ) : kind === 'clinics' && !effectiveBranchId ? (
          <EmptyState
            icon={Building2}
            title="Chưa có chi nhánh"
            description="Hãy tạo ít nhất một chi nhánh trước khi thêm phòng khám."
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={kind === 'branches' ? Building2 : DoorOpen}
            title={`Chưa có ${facilityLabels[kind].toLowerCase()}`}
            description="Nhấn Thêm ở góc trên để tạo mới."
          />
        ) : (
          <Card padding="none" className="px-4">
            {items.map((row, index) => (
              <View key={row.id}>
                {index > 0 && <Divider />}
                {kind === 'branches' ? (
                  <ListItem
                    title={(row as Branch).name}
                    description={renderBranchSubtitle(row as Branch)}
                    leading={<Icon as={Building2} size={18} color="primary" />}
                    trailing={
                      <Badge
                        label={(row as Branch).is_active ? 'Hoạt động' : 'Ngưng'}
                        tone={(row as Branch).is_active ? 'success' : 'neutral'}
                        dot={false}
                      />
                    }
                    onPress={() => router.push(`/admin/facilities/branches/${row.id}`)}
                  />
                ) : (
                  <ListItem
                    title={(row as Clinic).name}
                    description={`Chi nhánh #${(row as Clinic).branch_id}`}
                    leading={<Icon as={DoorOpen} size={18} color="primary" />}
                    onPress={() => router.push(`/admin/facilities/clinics/${row.id}`)}
                  />
                )}
              </View>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
