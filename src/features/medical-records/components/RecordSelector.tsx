import { FileText } from 'lucide-react-native';
import { useEffect, useMemo } from 'react';
import { View } from 'react-native';

import { isPatientUser, useSession } from '@/core/auth';
import { getRecordStatusMeta } from '@/shared/constants';
import { SelectField, type SelectOption } from '@/shared/form';
import { Button, EmptyState, ErrorState, Spinner } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { useRecordDetail, useRecords } from '../hooks/useRecords';
import type { MedicalRecord } from '../types';
import { getPatientRecordDescription, getPatientRecordTitle } from '../utils/patient-labels';

export type RecordSelectorProps = {
  value: number | null;
  onChange: (recordId: number) => void;
  /** ID bệnh án truyền từ route params (nếu có). */
  initialRecordId?: number | null;
  label?: string;
  preferActive?: boolean;
  disabled?: boolean;
  presentation?: 'sheet' | 'dialog';
};

/**
 * Chọn hồ sơ bệnh án thật cho Đơn thuốc / Cận lâm sàng.
 * Tự động lọc theo vai trò (bệnh nhân chỉ thấy bệnh án của mình) và chọn sẵn bệnh án mới nhất.
 */
export function RecordSelector({
  value,
  onChange,
  initialRecordId,
  label = 'Hồ sơ bệnh án',
  preferActive = false,
  disabled,
  presentation = 'sheet',
}: RecordSelectorProps) {
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const patientId = isPatientUser(user) && user ? (user.person_id ?? user.user_id) : undefined;

  const query = useRecords({}, patientId);
  const selectedFromList = query.items.find((r) => r.medical_record_id === value);
  const fallbackDetail = useRecordDetail(value && !selectedFromList ? value : 0);

  const records = useMemo(() => {
    const list = [...query.items];
    if (fallbackDetail.data && !list.some((r) => r.medical_record_id === fallbackDetail.data.medical_record_id)) {
      list.unshift(fallbackDetail.data);
    }
    return list;
  }, [query.items, fallbackDetail.data]);

  useEffect(() => {
    if (value !== null) return;
    if (initialRecordId && initialRecordId > 0) {
      onChange(initialRecordId);
      return;
    }
    if (query.items.length > 0) {
      const preferred =
        patientId === undefined
          ? (query.items.find((r) => r.status === 'in_progress') ?? query.items[0])
          : ((preferActive
              ? query.items.find((r) => r.status === 'pending' || r.status === 'in_progress')
              : undefined) ?? query.items[0]);
      onChange(preferred.medical_record_id);
    }
  }, [value, initialRecordId, query.items, patientId, onChange, preferActive]);

  const options = useMemo<SelectOption<number>[]>(
    () =>
      records.map((r: MedicalRecord) =>
        patientId !== undefined
          ? {
              value: r.medical_record_id,
              label: `${getPatientRecordTitle(r)} · ${getRecordStatusMeta(r.status).label}`,
              description: getPatientRecordDescription(r),
            }
          : {
              value: r.medical_record_id,
              label: `Bệnh án #${r.medical_record_id} · ${getRecordStatusMeta(r.status).label}`,
              description: `${r.patient_name ?? `BN #${r.patient_id}`}${r.created_at ? ` · ${formatDateTime(r.created_at)}` : r.record_type ? ` · ${r.record_type === 'CAP' ? 'Cấp tính' : 'Mạn tính'}` : ''}`,
            },
      ),
    [records, patientId],
  );

  if (query.isLoading && value === null) {
    return (
      <View className="py-4">
        <Spinner />
      </View>
    );
  }

  if (query.isError && records.length === 0) {
    return <ErrorState onRetry={query.refetch} />;
  }

  if (records.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Chưa có hồ sơ bệnh án"
        description={
          patientId
            ? 'Bạn chưa có bệnh án nào. Hãy khai báo bệnh án trước khi xem mục này.'
            : 'Chưa có bệnh án nào trong hệ thống.'
        }
      />
    );
  }

  return (
    <View className="gap-2">
      <SelectField
        label={label}
        placeholder="Chọn bệnh án"
        leftIcon={FileText}
        options={options}
        value={value}
        onChange={onChange}
        disabled={disabled}
        presentation={presentation}
      />
      {query.hasNextPage && (
        <Button
          title="Tải thêm bệnh án để chọn"
          variant="ghost"
          loading={query.isFetchingNextPage}
          disabled={disabled}
          onPress={() => {
            void query.fetchNextPage();
          }}
        />
      )}
      {query.isError && records.length > 0 && (
        <ErrorState description="Không tải được thêm bệnh án." onRetry={query.refetch} />
      )}
    </View>
  );
}
