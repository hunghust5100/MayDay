import { ClipboardList, Eye, Plus, UserRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { MEDICAL_RECORD_STATUS } from '@/shared/constants';
import { useClientPagination } from '@/shared/hooks';
import type { MedicalRecordStatus } from '@/shared/types';
import {
  Button,
  Icon,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDateTime, removeDiacritics } from '@/shared/utils';

import { useRecordsPage } from '../../hooks/useRecords';
import type { MedicalRecord, RecordType } from '../../types';

export type AdminRecordsWebViewProps = {
  title?: string;
  initialStatus?: '' | MedicalRecordStatus;
  canCreate: boolean;
  onNavigateHome: () => void;
  onCreate: () => void;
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

/** Giao diện Quản lý Hồ sơ bệnh án Desktop Web (phía Admin): WebFilterBar + WebDataTable. */
export function AdminRecordsWebView({
  title = 'Quản lý hồ sơ bệnh án',
  initialStatus = '',
  canCreate,
  onNavigateHome,
  onCreate,
  onOpenRecord,
}: AdminRecordsWebViewProps) {
  const [search, setSearch] = useState('');
  const [recordType, setRecordType] = useState<'' | RecordType>('');
  const [status, setStatus] = useState<'' | MedicalRecordStatus>(initialStatus);
  const [page, setPage] = useState(1);

  const isSearching = Boolean(search.trim());
  const queryFilters = {
    status: status || undefined,
    record_type: recordType || undefined,
  };
  const pageQuery = useRecordsPage(queryFilters, {
    page,
    limit: 10,
    enabled: !isSearching,
  });
  const searchQuery = useRecordsPage(queryFilters, {
    page: 1,
    limit: 200,
    enabled: isSearching,
  });

  const filteredSearchItems = useMemo(() => {
    const key = removeDiacritics(search.trim());
    if (!key) return [];
    return searchQuery.items.filter((item) =>
      removeDiacritics(
        [
          `#${item.medical_record_id}`,
          String(item.medical_record_id),
          item.patient_name,
          `#${item.patient_id}`,
          item.initial_clinic_diagnosis,
          item.referral_diagnosis,
          item.template_id,
        ]
          .filter(Boolean)
          .join(' '),
      ).includes(key),
    );
  }, [searchQuery.items, search]);

  const searchPagination = useClientPagination(filteredSearchItems, 10);

  const activeQuery = isSearching ? searchQuery : pageQuery;
  const rows = isSearching ? searchPagination.pageItems : pageQuery.items;
  const totalCount = isSearching ? searchPagination.totalCount : pageQuery.total;
  const pagination = isSearching
    ? searchPagination.pagination
    : {
        page: pageQuery.page,
        totalPages: pageQuery.totalPages,
        pageSize: pageQuery.pageSize,
        onPageChange: setPage,
      };

  const hasFilters = isSearching || Boolean(recordType) || Boolean(status);

  const resetFilters = () => {
    setSearch('');
    setRecordType('');
    setStatus('');
    setPage(1);
    searchPagination.setPage(1);
  };

  const columns = useMemo<readonly WebTableColumn<MedicalRecord>[]>(
    () => [
      {
        key: 'id',
        header: 'Mã BA',
        width: 82,
        render: (item) => (
          <View className="self-start rounded-md bg-surface-2 px-2 py-1">
            <Text variant="caption" weight="bold" tone="primary">
              #{item.medical_record_id}
            </Text>
          </View>
        ),
      },
      {
        key: 'patient',
        header: 'Bệnh nhân',
        flex: 1.35,
        minWidth: 155,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2">
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft">
              <Icon as={UserRound} size={15} color="primary-strong" />
            </View>
            <View className="min-w-0 flex-1">
              <Text variant="caption" weight="semibold" numberOfLines={1}>
                {item.patient_name ?? `Bệnh nhân #${item.patient_id}`}
              </Text>
              <Text variant="tiny" tone="muted" numberOfLines={1}>
                #{item.patient_id}
              </Text>
            </View>
          </View>
        ),
      },
      {
        key: 'type',
        header: 'Phân loại',
        width: 120,
        render: (item) =>
          item.record_type === 'CAP' ? (
            <WebStatusPill label="Mày đay cấp" tone="warning" />
          ) : item.record_type === 'MAN' ? (
            <WebStatusPill label="Mày đay mạn" tone="info" />
          ) : (
            <WebStatusPill label="Chưa rõ" tone="neutral" />
          ),
      },
      {
        key: 'diagnosis',
        header: 'Chẩn đoán',
        flex: 1.35,
        minWidth: 155,
        render: (item) => (
          <View className="w-full min-w-0">
            <Text
              variant="caption"
              tone={item.initial_clinic_diagnosis ? 'default' : 'muted'}
              numberOfLines={1}
            >
              {item.initial_clinic_diagnosis ||
                item.referral_diagnosis ||
                (item.template_id ? 'Theo biểu mẫu động' : 'Hồ sơ lâm sàng')}
            </Text>
            {item.assigned_doctor_name ? (
              <Text variant="tiny" tone="muted" numberOfLines={1}>
                BS: {item.assigned_doctor_name}
              </Text>
            ) : null}
          </View>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 122,
        render: (item) => <WebRecordStatusPill status={item.status} />,
      },
      {
        key: 'created_at',
        header: 'Ngày tạo',
        width: 132,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.created_at ? formatDateTime(item.created_at) : '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 82,
        align: 'right',
        render: (item) => (
          <Button
            title="Xem"
            size="sm"
            variant="soft"
            leftIcon={Eye}
            onPress={(e) => {
              e.stopPropagation();
              onOpenRecord(item.medical_record_id);
            }}
            className="min-h-[32px] px-2.5"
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
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án' },
            ]}
            title={title}
            actions={
              canCreate ? (
                <Button title="Tạo bệnh án" size="sm" leftIcon={Plus} onPress={onCreate} />
              ) : undefined
            }
          />

          <WebFilterBar
            searchValue={search}
            onSearchChange={(v) => {
              setSearch(v);
              searchPagination.setPage(1);
            }}
            searchPlaceholder="Tìm theo mã bệnh án, tên bệnh nhân, chẩn đoán…"
            showReset={hasFilters}
            onReset={resetFilters}
          >
            <WebFilterPill
              label="Tất cả loại"
              active={recordType === ''}
              onPress={() => {
                setRecordType('');
                setPage(1);
                searchPagination.setPage(1);
              }}
            />
            <WebFilterPill
              label="Mày đay cấp"
              active={recordType === 'CAP'}
              onPress={() => {
                setRecordType('CAP');
                setPage(1);
                searchPagination.setPage(1);
              }}
            />
            <WebFilterPill
              label="Mày đay mạn"
              active={recordType === 'MAN'}
              onPress={() => {
                setRecordType('MAN');
                setPage(1);
                searchPagination.setPage(1);
              }}
            />

            <View className="mx-1 h-5 w-[1px] bg-border" />

            {STATUS_FILTERS.map((opt) => (
              <WebFilterPill
                key={opt.value || 'all-status'}
                label={opt.label}
                active={status === opt.value}
                onPress={() => {
                  setStatus(opt.value);
                  setPage(1);
                  searchPagination.setPage(1);
                }}
              />
            ))}
          </WebFilterBar>

          <WebDataTable
            columns={columns}
            data={rows}
            keyExtractor={(item) => String(item.medical_record_id)}
            onRowPress={(item) => onOpenRecord(item.medical_record_id)}
            loading={activeQuery.isInitialLoading}
            error={activeQuery.isErrorOnly}
            errorDescription={activeQuery.errorDescription}
            onRetry={() => void activeQuery.refetch()}
            emptyIcon={ClipboardList}
            emptyTitle={hasFilters ? 'Không tìm thấy bệnh án phù hợp' : 'Chưa có hồ sơ bệnh án'}
            emptyActionLabel={hasFilters ? 'Xóa bộ lọc' : canCreate ? 'Tạo bệnh án' : undefined}
            onEmptyAction={hasFilters ? resetFilters : canCreate ? onCreate : undefined}
            pagination={pagination}
            totalCount={totalCount}
            minTableWidth={780}
          />
        </View>
      </ScrollView>
    </View>
  );
}
