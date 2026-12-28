import { Eye, Search, Stethoscope, UserPlus, UserRound, UsersRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { GENDER_OPTIONS, genderLabel, MEDICAL_RECORD_STATUS } from '@/shared/constants';
import { useClientPagination } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import type { Gender, MedicalRecordStatus } from '@/shared/types';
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
import { cn, formatPhone, removeDiacritics } from '@/shared/utils';

import type { RecordType } from '@/features/medical-records';
import { usePatientsPage } from '../../hooks/usePatients';
import { useVisitQueuePage, type VisitQueueRow } from '../../hooks/useVisitQueuePage';
import type { Patient } from '../../types';

type PatientsWebTab = 'queue' | 'search';
type QueueKindFilter = 'all' | 'new' | 'follow_up';

const QUEUE_STATUS_FILTERS: { value: '' | MedicalRecordStatus; label: string }[] = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'pending', label: MEDICAL_RECORD_STATUS.pending.label },
  { value: 'in_progress', label: MEDICAL_RECORD_STATUS.in_progress.label },
  { value: 'completed', label: MEDICAL_RECORD_STATUS.completed.label },
];

export type DoctorPatientsWebViewProps = {
  canCreatePatient: boolean;
  onNavigateHome: () => void;
  onCreatePatient: () => void;
  onOpenPatient: (patient: Patient) => void;
  onOpenPatientById: (patientId: number) => void;
  onOpenRecord: (recordId: number) => void;
  onOpenExams: (recordId: number) => void;
  onOpenConsultation: (examId: number) => void;
};

/**
 * Danh sách bệnh nhân Desktop Web cho Bác sĩ:
 * - Tab 1: Hàng chờ khám (Khám mới / Tái khám) — bảng 10 dòng/trang, lọc trực tiếp.
 * - Tab 2: Tra cứu bệnh nhân & Dữ liệu tự khai — tìm theo tên/SĐT, lọc giới tính & năm sinh inline (không BottomSheet).
 */
export function DoctorPatientsWebView({
  canCreatePatient,
  onNavigateHome,
  onCreatePatient,
  onOpenPatient,
  onOpenPatientById,
  onOpenRecord,
  onOpenExams,
  onOpenConsultation,
}: DoctorPatientsWebViewProps) {
  const [activeTab, setActiveTab] = useState<PatientsWebTab>('queue');

  // --- Tab 1: Hàng chờ khám ---
  const [queueSearch, setQueueSearch] = useState('');
  const [queueKind, setQueueKind] = useState<QueueKindFilter>('all');
  const [queueRecordType, setQueueRecordType] = useState<'' | RecordType>('');
  const [queueStatus, setQueueStatus] = useState<'' | MedicalRecordStatus>('');
  const [queuePage, setQueuePage] = useState(1);

  const isQueueSearching = Boolean(queueSearch.trim());
  const queueFilters = {
    status: queueStatus || undefined,
    record_type: queueRecordType || undefined,
  };
  const queuePagedQuery = useVisitQueuePage(queueFilters, {
    page: queuePage,
    limit: 10,
    enabled: activeTab === 'queue' && !isQueueSearching,
  });
  const queueSearchQuery = useVisitQueuePage(queueFilters, {
    page: 1,
    limit: 50,
    enabled: activeTab === 'queue' && isQueueSearching,
  });

  const activeQueueQuery = isQueueSearching ? queueSearchQuery : queuePagedQuery;
  const filteredQueueRows = useMemo(() => {
    const key = removeDiacritics(queueSearch.trim());
    return activeQueueQuery.rows.filter((row) => {
      if (queueKind !== 'all' && row.visitKind !== queueKind) return false;
      if (!key) return true;
      return removeDiacritics(
        [
          row.record.patient_name,
          `#${row.record.patient_id}`,
          `#${row.record.medical_record_id}`,
          row.record.initial_clinic_diagnosis,
        ]
          .filter(Boolean)
          .join(' '),
      ).includes(key);
    });
  }, [activeQueueQuery.rows, queueKind, queueSearch]);

  const queueClientPage = useClientPagination(filteredQueueRows, 10);
  const queueRows = isQueueSearching ? queueClientPage.pageItems : filteredQueueRows;
  const queuePagination = isQueueSearching
    ? queueClientPage.pagination
    : {
        page: queuePagedQuery.page,
        totalPages: queuePagedQuery.totalPages,
        pageSize: queuePagedQuery.pageSize,
        onPageChange: setQueuePage,
      };
  const queueTotal = isQueueSearching ? queueClientPage.totalCount : queuePagedQuery.total;
  const hasQueueFilters =
    isQueueSearching || queueKind !== 'all' || Boolean(queueRecordType) || Boolean(queueStatus);

  const resetQueueFilters = () => {
    setQueueSearch('');
    setQueueKind('all');
    setQueueRecordType('');
    setQueueStatus('');
    setQueuePage(1);
    queueClientPage.setPage(1);
  };

  // --- Tab 2: Tra cứu bệnh nhân ---
  const [patientSearch, setPatientSearch] = useState('');
  const [patientGender, setPatientGender] = useState<'' | Gender>('');
  const [minYearText, setMinYearText] = useState('');
  const [maxYearText, setMaxYearText] = useState('');
  const [patientPage, setPatientPage] = useState(1);

  const parsedMin = /^\d{4}$/.test(minYearText.trim()) ? Number(minYearText.trim()) : undefined;
  const parsedMax = /^\d{4}$/.test(maxYearText.trim()) ? Number(maxYearText.trim()) : undefined;
  const yearRangeError =
    parsedMin != null && parsedMax != null && parsedMin > parsedMax
      ? 'Năm bắt đầu phải nhỏ hơn hoặc bằng năm kết thúc'
      : undefined;

  const patientsQuery = usePatientsPage(
    {
      keyword: patientSearch.trim() || undefined,
      gender: patientGender || undefined,
      min_year: yearRangeError ? undefined : parsedMin,
      max_year: yearRangeError ? undefined : parsedMax,
    },
    {
      page: patientPage,
      limit: 10,
      enabled: activeTab === 'search' && !yearRangeError,
    },
  );

  const hasPatientFilters =
    Boolean(patientSearch.trim()) ||
    Boolean(patientGender) ||
    Boolean(minYearText.trim()) ||
    Boolean(maxYearText.trim());

  const resetPatientFilters = () => {
    setPatientSearch('');
    setPatientGender('');
    setMinYearText('');
    setMaxYearText('');
    setPatientPage(1);
  };

  const queueColumns = useMemo<readonly WebTableColumn<VisitQueueRow>[]>(
    () => [
      {
        key: 'recordId',
        header: 'Mã BA',
        width: 82,
        render: ({ record }) => (
          <View className="self-start rounded-md bg-surface-2 px-2 py-1">
            <Text variant="caption" weight="bold" tone="primary">
              #{record.medical_record_id}
            </Text>
          </View>
        ),
      },
      {
        key: 'patient',
        header: 'Bệnh nhân',
        flex: 1.5,
        minWidth: 165,
        render: ({ record }) => (
          <View className="w-full min-w-0 flex-row items-center gap-2">
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft">
              <Icon as={UserRound} size={15} color="primary-strong" />
            </View>
            <View className="min-w-0 flex-1">
              <Text variant="caption" weight="semibold" numberOfLines={1}>
                {record.patient_name || `Bệnh nhân #${record.patient_id}`}
              </Text>
              <Text variant="tiny" tone="muted" numberOfLines={1}>
                Mã BN #{record.patient_id}
              </Text>
            </View>
          </View>
        ),
      },
      {
        key: 'type',
        header: 'Phân loại',
        width: 112,
        render: ({ record }) =>
          record.record_type === 'CAP' ? (
            <WebStatusPill label="Cấp tính" tone="warning" />
          ) : record.record_type === 'MAN' ? (
            <WebStatusPill label="Mạn tính" tone="info" />
          ) : (
            <WebStatusPill label="Chưa rõ" tone="neutral" />
          ),
      },
      {
        key: 'visitKind',
        header: 'Hình thức khám',
        width: 122,
        render: ({ visitKind, latestVisitNumber }) =>
          visitKind === 'loading' ? (
            <WebStatusPill label="Đang kiểm tra…" tone="neutral" />
          ) : visitKind === 'unknown' ? (
            <WebStatusPill label="Chưa rõ" tone="neutral" />
          ) : visitKind === 'new' ? (
            <WebStatusPill label="Khám mới" tone="info" />
          ) : (
            <WebStatusPill
              label={latestVisitNumber ? `Tái khám · L${latestVisitNumber}` : 'Tái khám'}
              tone="primary"
            />
          ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 120,
        render: ({ record }) => <WebRecordStatusPill status={record.status} />,
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 215,
        align: 'right',
        render: ({ record, visitKind, latestExamId, onRetryExamCheck }) => {
          const closed = ['completed', 'cancelled'].includes(record.status);
          return (
            <View className="flex-row items-center justify-end gap-1.5">
              {visitKind === 'unknown' ? (
                <Button
                  title="Thử lại"
                  size="sm"
                  variant="outline"
                  onPress={(e) => {
                    e.stopPropagation();
                    onRetryExamCheck();
                  }}
                  className="min-h-[30px] px-2.5"
                />
              ) : latestExamId && !closed ? (
                <Button
                  title="Mở khám"
                  size="sm"
                  onPress={(e) => {
                    e.stopPropagation();
                    onOpenConsultation(latestExamId);
                  }}
                  className="min-h-[30px] px-2.5"
                />
              ) : (
                <Button
                  title={closed ? 'Lần khám' : visitKind === 'follow_up' ? 'Tái khám' : 'Khám mới'}
                  size="sm"
                  variant={closed ? 'soft' : 'primary'}
                  onPress={(e) => {
                    e.stopPropagation();
                    onOpenExams(record.medical_record_id);
                  }}
                  className="min-h-[30px] px-2.5"
                />
              )}
              <Button
                title="Hồ sơ"
                size="sm"
                variant="soft"
                onPress={(e) => {
                  e.stopPropagation();
                  onOpenRecord(record.medical_record_id);
                }}
                className="min-h-[30px] px-2.5"
              />
            </View>
          );
        },
      },
    ],
    [onOpenConsultation, onOpenExams, onOpenRecord],
  );

  const patientColumns = useMemo<readonly WebTableColumn<Patient>[]>(
    () => [
      {
        key: 'id',
        header: 'Mã BN',
        width: 88,
        render: (item) => (
          <Text variant="caption" weight="semibold" tone="muted" numberOfLines={1}>
            #{item.user_id}
          </Text>
        ),
      },
      {
        key: 'name',
        header: 'Họ và tên',
        flex: 1.6,
        minWidth: 180,
        render: (item) => (
          <View className="w-full min-w-0 flex-row items-center gap-2.5">
            <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft">
              <Icon as={UserRound} size={15} color="primary-strong" />
            </View>
            <Text variant="caption" weight="semibold" numberOfLines={1} className="min-w-0 flex-1">
              {item.full_name}
            </Text>
          </View>
        ),
      },
      {
        key: 'phone',
        header: 'Số điện thoại',
        width: 140,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {formatPhone(item.phone) || '—'}
          </Text>
        ),
      },
      {
        key: 'gender',
        header: 'Giới tính',
        width: 110,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {genderLabel(item.gender) ?? '—'}
          </Text>
        ),
      },
      {
        key: 'yob',
        header: 'Năm sinh',
        width: 100,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.year_of_birth ?? '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 138,
        align: 'right',
        render: (item) => (
          <Button
            title="Hồ sơ & Tự khai"
            size="sm"
            variant="soft"
            leftIcon={Eye}
            onPress={(e) => {
              e.stopPropagation();
              onOpenPatient(item);
            }}
            className="min-h-[30px] px-2.5"
          />
        ),
      },
    ],
    [onOpenPatient],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-4">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Bệnh nhân' },
            ]}
            title="Bệnh nhân"
            actions={
              canCreatePatient ? (
                <Button
                  title="Thêm bệnh nhân"
                  size="sm"
                  leftIcon={UserPlus}
                  onPress={onCreatePatient}
                />
              ) : undefined
            }
          />

          {/* Thanh chuyển chế độ: Hàng chờ khám vs Tra cứu bệnh nhân */}
          <View className="flex-row items-center gap-2 border-b border-border">
            {(
              [
                { key: 'queue', label: 'Hàng chờ khám (Khám mới / Tái khám)', icon: Stethoscope },
                { key: 'search', label: 'Tra cứu bệnh nhân & Tự khai', icon: Search },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setActiveTab(tab.key)}
                  className={cn(
                    '-mb-[1px] flex-row items-center gap-2 border-b-2 px-4 py-2.5',
                    active ? 'border-primary' : 'border-transparent hover:border-border',
                  )}
                >
                  <Icon as={tab.icon} size={16} color={active ? 'primary' : 'muted'} />
                  <Text
                    variant="caption"
                    weight={active ? 'bold' : 'semibold'}
                    tone={active ? 'primary' : 'muted'}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeTab === 'queue' ? (
            <>
              <WebFilterBar
                searchValue={queueSearch}
                onSearchChange={(v) => {
                  setQueueSearch(v);
                  queueClientPage.setPage(1);
                }}
                searchPlaceholder="Tìm theo tên bệnh nhân, mã bệnh án…"
                showReset={hasQueueFilters}
                onReset={resetQueueFilters}
              >
                <WebFilterPill
                  label="Tất cả"
                  active={queueKind === 'all'}
                  onPress={() => setQueueKind('all')}
                />
                <WebFilterPill
                  label="Khám mới"
                  active={queueKind === 'new'}
                  onPress={() => setQueueKind('new')}
                />
                <WebFilterPill
                  label="Tái khám"
                  active={queueKind === 'follow_up'}
                  onPress={() => setQueueKind('follow_up')}
                />
                <View className="mx-1 h-5 w-[1px] bg-border" />
                <WebFilterPill
                  label="Tất cả loại"
                  active={queueRecordType === ''}
                  onPress={() => {
                    setQueueRecordType('');
                    setQueuePage(1);
                  }}
                />
                <WebFilterPill
                  label="Mạn tính"
                  active={queueRecordType === 'MAN'}
                  onPress={() => {
                    setQueueRecordType('MAN');
                    setQueuePage(1);
                  }}
                />
                <WebFilterPill
                  label="Cấp tính"
                  active={queueRecordType === 'CAP'}
                  onPress={() => {
                    setQueueRecordType('CAP');
                    setQueuePage(1);
                  }}
                />
                <View className="mx-1 h-5 w-[1px] bg-border" />
                {QUEUE_STATUS_FILTERS.map((opt) => (
                  <WebFilterPill
                    key={opt.value || 'all-status'}
                    label={opt.label}
                    active={queueStatus === opt.value}
                    onPress={() => {
                      setQueueStatus(opt.value);
                      setQueuePage(1);
                    }}
                  />
                ))}
              </WebFilterBar>

              <WebDataTable
                columns={queueColumns}
                data={queueRows}
                keyExtractor={(item) => String(item.record.medical_record_id)}
                onRowPress={({ record }) => onOpenPatientById(record.patient_id)}
                loading={activeQueueQuery.isInitialLoading}
                error={activeQueueQuery.isErrorOnly}
                errorDescription={activeQueueQuery.errorDescription}
                onRetry={() => void activeQueueQuery.refetch()}
                emptyIcon={Stethoscope}
                emptyTitle={
                  hasQueueFilters ? 'Không có hồ sơ phù hợp bộ lọc' : 'Chưa có bệnh án nào'
                }
                emptyActionLabel={hasQueueFilters ? 'Xóa bộ lọc' : undefined}
                onEmptyAction={hasQueueFilters ? resetQueueFilters : undefined}
                pagination={queuePagination}
                totalCount={queueTotal}
                minTableWidth={820}
              />
            </>
          ) : (
            <>
              <WebFilterBar
                searchValue={patientSearch}
                onSearchChange={(v) => {
                  setPatientSearch(v);
                  setPatientPage(1);
                }}
                searchPlaceholder="Tìm theo họ tên hoặc số điện thoại bệnh nhân…"
                showReset={hasPatientFilters}
                onReset={resetPatientFilters}
              >
                <WebFilterPill
                  label="Tất cả giới tính"
                  active={patientGender === ''}
                  onPress={() => {
                    setPatientGender('');
                    setPatientPage(1);
                  }}
                />
                {GENDER_OPTIONS.map((opt) => (
                  <WebFilterPill
                    key={opt.value}
                    label={opt.label}
                    active={patientGender === opt.value}
                    onPress={() => {
                      setPatientGender(opt.value);
                      setPatientPage(1);
                    }}
                  />
                ))}
                <View className="mx-1 h-5 w-[1px] bg-border" />
                <View className="flex-row items-center gap-1.5">
                  <Text variant="tiny" tone="muted">
                    Năm sinh:
                  </Text>
                  <TextInput
                    value={minYearText}
                    onChangeText={(v) => {
                      setMinYearText(v.replace(/[^0-9]/g, '').slice(0, 4));
                      setPatientPage(1);
                    }}
                    placeholder="Từ"
                    placeholderTextColor={colors.subtle}
                    keyboardType="number-pad"
                    className="h-8 w-[72px] rounded-input border border-border bg-bg px-2 text-center font-sans text-xs text-text"
                  />
                  <Text variant="tiny" tone="muted">
                    –
                  </Text>
                  <TextInput
                    value={maxYearText}
                    onChangeText={(v) => {
                      setMaxYearText(v.replace(/[^0-9]/g, '').slice(0, 4));
                      setPatientPage(1);
                    }}
                    placeholder="Đến"
                    placeholderTextColor={colors.subtle}
                    keyboardType="number-pad"
                    className="h-8 w-[72px] rounded-input border border-border bg-bg px-2 text-center font-sans text-xs text-text"
                  />
                </View>
              </WebFilterBar>

              {yearRangeError ? (
                <Text variant="caption" tone="danger">
                  {yearRangeError}
                </Text>
              ) : null}

              <WebDataTable
                columns={patientColumns}
                data={patientsQuery.items}
                keyExtractor={(item) => String(item.user_id)}
                onRowPress={onOpenPatient}
                loading={patientsQuery.isInitialLoading}
                error={patientsQuery.isErrorOnly}
                errorDescription={patientsQuery.errorDescription}
                onRetry={() => void patientsQuery.refetch()}
                emptyIcon={UsersRound}
                emptyTitle={
                  hasPatientFilters ? 'Không tìm thấy bệnh nhân phù hợp' : 'Chưa có bệnh nhân'
                }
                emptyActionLabel={
                  hasPatientFilters
                    ? 'Xóa bộ lọc'
                    : canCreatePatient
                      ? 'Thêm bệnh nhân'
                      : undefined
                }
                onEmptyAction={
                  hasPatientFilters
                    ? resetPatientFilters
                    : canCreatePatient
                      ? onCreatePatient
                      : undefined
                }
                pagination={{
                  page: patientsQuery.page,
                  totalPages: patientsQuery.totalPages,
                  pageSize: patientsQuery.pageSize,
                  onPageChange: setPatientPage,
                }}
                totalCount={patientsQuery.total}
                minTableWidth={760}
              />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
