import { ClipboardList, ClipboardPlus, Eye, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { MEDICAL_RECORD_STATUS } from '@/shared/constants';
import type { MedicalRecordStatus } from '@/shared/types';
import {
  Badge,
  Button,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
  WEB_PAGE_PADDING,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDateTime, removeDiacritics } from '@/shared/utils';

import { useRecords } from '../../hooks/useRecords';
import type { MedicalRecord, RecordType } from '../../types';

export type PatientRecordsWebViewProps = {
  patientId: number;
  onResumeIntake?: () => void;
  onNavigateHome: () => void;
  onStartIntake: () => void;
  onCreateDirect: () => void;
  onOpenRecord: (recordId: number) => void;
};

const STATUS_FILTERS: { value: '' | MedicalRecordStatus; label: string }[] = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'draft', label: MEDICAL_RECORD_STATUS.draft.label },
  { value: 'pending', label: MEDICAL_RECORD_STATUS.pending.label },
  { value: 'in_progress', label: MEDICAL_RECORD_STATUS.in_progress.label },
  { value: 'completed', label: MEDICAL_RECORD_STATUS.completed.label },
  { value: 'cancelled', label: MEDICAL_RECORD_STATUS.cancelled.label },
];

/** Danh sách Hồ sơ bệnh án Desktop Web cho Bệnh nhân: WebFilterBar + WebDataTable, cỡ chữ >= 15px. */
export function PatientRecordsWebView({
  patientId,
  onResumeIntake,
  onNavigateHome,
  onStartIntake,
  onCreateDirect,
  onOpenRecord,
}: PatientRecordsWebViewProps) {
  const [search, setSearch] = useState('');
  const [recordType, setRecordType] = useState<'' | RecordType>('');
  const [status, setStatus] = useState<'' | MedicalRecordStatus>('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const query = useRecords({ status: status || undefined }, patientId);

  const filteredItems = useMemo(() => {
    const key = removeDiacritics(search.trim());
    return query.items.filter((item) => {
      if (recordType && item.record_type !== recordType) return false;
      if (!key) return true;
      return removeDiacritics(
        [
          `#${item.medical_record_id}`,
          String(item.medical_record_id),
          item.initial_clinic_diagnosis,
          item.referral_diagnosis,
          item.assigned_doctor_name,
          item.template_id,
        ]
          .filter(Boolean)
          .join(' '),
      ).includes(key);
    });
  }, [query.items, recordType, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredItems, safePage],
  );

  const hasFilters = Boolean(search.trim()) || Boolean(recordType) || Boolean(status);

  const resetFilters = () => {
    setSearch('');
    setRecordType('');
    setStatus('');
    setPage(1);
  };

  const columns = useMemo<readonly WebTableColumn<MedicalRecord>[]>(
    () => [
      {
        key: 'id',
        header: 'Mã bệnh án',
        width: 115,
        render: (item) => (
          <View className="self-start rounded-md bg-surface-2 px-2.5 py-1">
            <Text className="font-sans-bold text-[15px] text-primary-strong">
              #{item.medical_record_id}
            </Text>
          </View>
        ),
      },
      {
        key: 'created_at',
        header: 'Ngày tạo',
        width: 175,
        render: (item) => (
          <Text className="text-[15px] leading-[22px] text-text" numberOfLines={1}>
            {item.created_at ? formatDateTime(item.created_at) : '—'}
          </Text>
        ),
      },
      {
        key: 'type',
        header: 'Loại bệnh án',
        width: 164,
        render: (item) =>
          item.record_type === 'CAP' ? (
            <WebStatusPill label="Mày đay cấp" tone="warning" size="md" />
          ) : item.record_type === 'MAN' ? (
            <WebStatusPill label="Mày đay mạn" tone="info" size="md" />
          ) : (
            <WebStatusPill label="Chưa phân loại" tone="neutral" size="md" />
          ),
      },
      {
        key: 'diagnosis',
        header: 'Mẫu phiếu / Chẩn đoán',
        flex: 1.6,
        minWidth: 230,
        render: (item) => (
          <View className="min-w-0">
            <Text className="text-[15px] leading-[22px] text-text" numberOfLines={1}>
              {item.initial_clinic_diagnosis ||
                item.referral_diagnosis ||
                (item.template_id ? 'Theo biểu mẫu khai báo' : 'Hồ sơ khám bệnh')}
            </Text>
            {item.assigned_doctor_name ? (
              <Text className="text-[14px] text-muted" numberOfLines={1}>
                Bác sĩ: {item.assigned_doctor_name}
              </Text>
            ) : null}
          </View>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 158,
        render: (item) => <WebRecordStatusPill status={item.status} size="md" />,
      },
      {
        key: 'actions',
        header: 'Chi tiết',
        width: 148,
        align: 'right',
        allowOverflow: true,
        render: (item) => (
          <Button
            title="Xem chi tiết"
            size="sm"
            variant="soft"
            leftIcon={Eye}
            onPress={(e) => {
              e.stopPropagation();
              onOpenRecord(item.medical_record_id);
            }}
            className="min-h-[34px] px-3 roomy:px-3"
          />
        ),
      },
    ],
    [onOpenRecord],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName={WEB_PAGE_PADDING}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án' },
            ]}
            title="Hồ sơ bệnh án của tôi"
            badge={
              query.total > 0 ? <Badge label={`${query.total} bệnh án`} tone="primary" /> : undefined
            }
            actions={
              <>
                <Button
                  title="Tạo biểu mẫu nhanh"
                  variant="outline"
                  size="sm"
                  leftIcon={Plus}
                  onPress={onCreateDirect}
                />
                <Button
                  title={onResumeIntake ? 'Tiếp tục khai báo' : '+ Khai báo bệnh án mới'}
                  size="sm"
                  leftIcon={ClipboardPlus}
                  onPress={onResumeIntake ?? onStartIntake}
                />
              </>
            }
          />

          <WebFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Tìm theo mã bệnh án, chẩn đoán, tên bác sĩ…"
            showReset={hasFilters}
            onReset={resetFilters}
          >
            <WebFilterPill
              label="Tất cả loại"
              active={recordType === ''}
              onPress={() => setRecordType('')}
            />
            <WebFilterPill
              label="Mày đay cấp"
              active={recordType === 'CAP'}
              onPress={() => setRecordType('CAP')}
            />
            <WebFilterPill
              label="Mày đay mạn"
              active={recordType === 'MAN'}
              onPress={() => setRecordType('MAN')}
            />

            <View className="mx-1 h-5 w-[1px] bg-border" />

            {STATUS_FILTERS.map((opt) => (
              <WebFilterPill
                key={opt.value || 'all-status'}
                label={opt.label}
                active={status === opt.value}
                onPress={() => setStatus(opt.value)}
              />
            ))}
          </WebFilterBar>

          <WebDataTable
            columns={columns}
            data={pagedItems}
            keyExtractor={(item) => String(item.medical_record_id)}
            onRowPress={(item) => onOpenRecord(item.medical_record_id)}
            loading={query.listProps.isLoading}
            error={query.listProps.isError}
            errorDescription={query.listProps.errorDescription}
            onRetry={query.listProps.onRetry}
            emptyIcon={ClipboardList}
            emptyTitle={hasFilters ? 'Không tìm thấy bệnh án phù hợp' : 'Bạn chưa có hồ sơ bệnh án'}
            emptyDescription={
              hasFilters
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc loại/trạng thái.'
                : 'Nhấn Khai báo bệnh án mới để bắt đầu điền thông tin.'
            }
            emptyActionLabel={hasFilters ? 'Xóa bộ lọc' : 'Khai báo bệnh án mới'}
            onEmptyAction={hasFilters ? resetFilters : onStartIntake}
            pagination={{
              page: safePage,
              totalPages,
              pageSize: PAGE_SIZE,
              onPageChange: setPage,
            }}
            totalCount={filteredItems.length}
            minTableWidth={940}
          />
        </View>
      </ScrollView>
    </View>
  );
}
