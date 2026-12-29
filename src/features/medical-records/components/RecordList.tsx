import { useRouter } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useState, type ReactElement, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { MEDICAL_RECORD_STATUS } from '@/shared/constants';
import { NumberField, SelectField } from '@/shared/form';
import type { MedicalRecordStatus } from '@/shared/types';
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  ListItem,
  PaginatedList,
  SegmentedControl,
  StatusBadge,
  Text,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { useRecords } from '../hooks/useRecords';
import { getPatientRecordDescription, getPatientRecordTitle } from '../utils/patient-labels';

const recordTypeLabel = (type?: string) =>
  type === 'CAP' ? 'Mày đay cấp' : type === 'MAN' ? 'Mày đay mạn' : undefined;

const statusOptions = [
  { value: '' as const, label: 'Tất cả' },
  ...Object.entries(MEDICAL_RECORD_STATUS).map(([value, { label }]) => ({
    value: value as MedicalRecordStatus,
    label,
  })),
];

export function RecordList({
  patientId,
  group,
  header,
  toolbarAction,
  statusFilter,
  enabled = true,
}: {
  patientId?: number;
  group: 'patient' | 'doctor';
  header?: ReactElement;
  toolbarAction?: ReactNode;
  statusFilter?: { value: MedicalRecordStatus | ''; onChange: (value: MedicalRecordStatus | '') => void };
  enabled?: boolean;
}) {
  const router = useRouter();
  const [localStatus, setLocalStatus] = useState<MedicalRecordStatus | ''>('');
  const status = statusFilter?.value ?? localStatus;
  const setStatus = statusFilter?.onChange ?? setLocalStatus;
  const [patientFilter, setPatientFilter] = useState<number | null>(null);
  const [appliedPatient, setAppliedPatient] = useState<number | undefined>();
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<MedicalRecordStatus | ''>('');
  const query = useRecords({ status: status || undefined, patient_id: appliedPatient }, patientId, enabled);
  const items = patientId && status ? query.items.filter((r) => r.status === status) : query.items;
  const filterChips = [
    status ? { key: 'status', label: MEDICAL_RECORD_STATUS[status].label, onRemove: () => setStatus('') } : null,
    appliedPatient
      ? { key: 'patient', label: `Bệnh nhân #${appliedPatient}`, onRemove: () => setAppliedPatient(undefined) }
      : null,
  ].filter((chip): chip is { key: string; label: string; onRemove: () => void } => chip !== null);

  const applyFilters = (nextStatus: MedicalRecordStatus | '', nextPatient?: number) => {
    setStatus(nextStatus);
    setAppliedPatient(nextPatient);
    setFilterOpen(false);
  };

  const listHeader = (
    <View className="gap-2.5 pb-2">
      {header}
      {patientId ? (
        <View className="flex-row items-end justify-between gap-2">
          <View className="min-w-0 flex-1">
            <SelectField
              label="Trạng thái"
              value={status}
              onChange={setStatus}
              onClear={status ? () => setStatus('') : undefined}
              options={statusOptions}
            />
          </View>
          {toolbarAction && <View className="pb-0.5">{toolbarAction}</View>}
        </View>
      ) : (
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <Button
              title={filterChips.length ? `Bộ lọc (${filterChips.length})` : 'Bộ lọc'}
              size="sm"
              leftIcon={SlidersHorizontal}
              variant="soft"
              onPress={() => {
                setDraftStatus(status);
                setPatientFilter(appliedPatient ?? null);
                setFilterOpen(true);
              }}
            />
            {toolbarAction}
          </View>
          {filterChips.length > 0 && (
            <View className="flex-row flex-wrap items-center gap-2">
              {filterChips.map((chip) => (
                <Chip key={chip.key} variant="soft" label={chip.label} onRemove={chip.onRemove} />
              ))}
              {filterChips.length > 1 && (
                <Button title="Xóa tất cả" size="sm" variant="ghost" onPress={() => applyFilters('')} />
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );

  return (
    <>
      <PaginatedList
        {...query.listProps}
        data={items}
        padded={false}
        ListHeaderComponent={listHeader}
        keyExtractor={(r) => String(r.medical_record_id)}
        emptyTitle="Chưa có bệnh án phù hợp"
        renderItem={({ item }) => (
          <Card padding="none" className="px-3">
            <ListItem
              title={
                group === 'patient'
                  ? getPatientRecordTitle(item)
                  : patientId != null
                    ? `Bệnh án #${item.medical_record_id}`
                    : (item.patient_name ?? `Bệnh nhân #${item.patient_id}`)
              }
              description={
                group === 'patient'
                  ? getPatientRecordDescription(item)
                  : patientId != null
                    ? [recordTypeLabel(item.record_type), item.created_at ? formatDateTime(item.created_at) : null]
                        .filter(Boolean)
                        .join(' · ') || 'Hồ sơ bệnh án'
                    : [
                        `Bệnh án #${item.medical_record_id}`,
                        recordTypeLabel(item.record_type),
                        item.created_at ? formatDateTime(item.created_at) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
              }
              trailing={<StatusBadge status={item.status} />}
              onPress={() => router.push(`/${group}/records/${item.medical_record_id}`)}
              chevron={false}
            />
          </Card>
        )}
      />
      {!patientId && (
        <BottomSheet
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          title="Lọc bệnh án"
          footer={
            <View className="flex-row items-stretch gap-2">
              <Button title="Xóa bộ lọc" size="sm" variant="ghost" className="min-w-0 flex-1 self-stretch" onPress={() => applyFilters('')} />
              <Button
                title="Áp dụng"
                size="sm"
                className="min-w-0 flex-1 self-stretch"
                onPress={() => applyFilters(draftStatus, patientFilter && patientFilter > 0 ? patientFilter : undefined)}
              />
            </View>
          }>
          <ScrollView className="shrink" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 pb-3">
            <View className="gap-2">
              <Text variant="label">Trạng thái</Text>
              <SegmentedControl wrap options={statusOptions} value={draftStatus} onChange={setDraftStatus} />
            </View>
            <NumberField label="Mã bệnh nhân" value={patientFilter} onChange={setPatientFilter} />
          </ScrollView>
        </BottomSheet>
      )}
    </>
  );
}
