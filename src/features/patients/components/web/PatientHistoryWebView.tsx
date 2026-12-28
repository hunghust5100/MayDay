import {
  ArrowLeft,
  ClipboardList,
  CreditCard,
  Eye,
  Plus,
  Stethoscope,
  UserRound,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { useRecordsPage, type MedicalRecord } from '@/features/medical-records';
import { occupationLabel } from '@/features/profile';
import { genderLabel, MEDICAL_RECORD_STATUS } from '@/shared/constants';
import type { MedicalRecordStatus } from '@/shared/types';
import {
  Avatar,
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  InfoGrid,
  InfoRow,
  Spinner,
  Text,
  WebDataTable,
  WebDetailLayout,
  WebFilterPill,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDate, formatDateTime, formatPhone, toApiDate } from '@/shared/utils';

import type { Patient } from '../../types';

const STATUS_OPTIONS: { value: '' | MedicalRecordStatus; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'pending', label: MEDICAL_RECORD_STATUS.pending.label },
  { value: 'in_progress', label: MEDICAL_RECORD_STATUS.in_progress.label },
  { value: 'completed', label: MEDICAL_RECORD_STATUS.completed.label },
  { value: 'cancelled', label: MEDICAL_RECORD_STATUS.cancelled.label },
];

export type PatientHistoryWebViewProps = {
  patientId: number;
  patient?: Patient;
  patientLoading: boolean;
  patientError: unknown;
  onRetryPatient: () => void;
  canCreateRecord: boolean;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigatePatients: () => void;
  onCreateRecord: () => void;
  onOpenRecord: (recordId: number) => void;
  onOpenConsultation: (examId: number) => void;
  onOpenExams: (recordId: number) => void;
};

/**
 * Chi tiết Bệnh nhân Desktop Web (2 cột):
 * - Cột chính: Bệnh án hiện tại (chẩn đoán ban đầu / chính / tái khám, UAS7, UCT) + Bảng lịch sử bệnh án (10 dòng/trang).
 * - Cột phụ (luôn hiển thị): Thông tin hành chính & Thông tin BHYT (kèm trạng thái Còn hiệu lực / Hết hạn).
 */
export function PatientHistoryWebView({
  patientId,
  patient,
  patientLoading,
  patientError,
  onRetryPatient,
  canCreateRecord,
  onBack,
  onNavigateHome,
  onNavigatePatients,
  onCreateRecord,
  onOpenRecord,
  onOpenConsultation,
  onOpenExams,
}: PatientHistoryWebViewProps) {
  const [statusFilter, setStatusFilter] = useState<'' | MedicalRecordStatus>('');
  const [page, setPage] = useState(1);

  const recordsQuery = useRecordsPage(
    { patient_id: patientId, status: statusFilter || undefined },
    { page, limit: 10, enabled: patientId > 0 },
  );

  const patientName =
    patient?.full_name ?? recordsQuery.items[0]?.patient_name ?? `Bệnh nhân #${patientId}`;
  const current = patient?.current_record;
  const latest = current?.latest_exam;

  const address = patient
    ? [patient.hamlet_address, patient.commune_address, patient.city_address].filter(Boolean).join(', ')
    : '';
  const todayIso = toApiDate(new Date());
  const bhytValidUntil = patient?.health_insurance_validate ?? null;
  const bhytExpired = bhytValidUntil ? bhytValidUntil.slice(0, 10) < todayIso : false;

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
        key: 'type',
        header: 'Phân loại',
        width: 112,
        render: (item) =>
          item.record_type === 'CAP' ? (
            <WebStatusPill label="Cấp tính" tone="warning" />
          ) : item.record_type === 'MAN' ? (
            <WebStatusPill label="Mạn tính" tone="info" />
          ) : (
            <WebStatusPill label="Chưa rõ" tone="neutral" />
          ),
      },
      {
        key: 'diagnosis',
        header: 'Chẩn đoán ban đầu / tuyến trước',
        flex: 1.5,
        minWidth: 160,
        render: (item) => (
          <Text
            variant="caption"
            tone={item.initial_clinic_diagnosis || item.referral_diagnosis ? 'default' : 'muted'}
            numberOfLines={1}
          >
            {item.initial_clinic_diagnosis || item.referral_diagnosis || '—'}
          </Text>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 120,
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
        width: 162,
        align: 'right',
        render: (item) => (
          <View className="flex-row items-center justify-end gap-1.5">
            <Button
              title="Lần khám"
              size="sm"
              variant="outline"
              onPress={(e) => {
                e.stopPropagation();
                onOpenExams(item.medical_record_id);
              }}
              className="min-h-[30px] px-2.5"
            />
            <Button
              title="Xem"
              size="sm"
              variant="soft"
              leftIcon={Eye}
              onPress={(e) => {
                e.stopPropagation();
                onOpenRecord(item.medical_record_id);
              }}
              className="min-h-[30px] px-2.5"
            />
          </View>
        ),
      },
    ],
    [onOpenExams, onOpenRecord],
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
              { label: 'Bệnh nhân', onPress: onNavigatePatients },
              { label: patientName },
            ]}
            title={patientName}
            actions={
              <>
                <Button
                  title="Quay lại"
                  variant="outline"
                  size="sm"
                  leftIcon={ArrowLeft}
                  onPress={onBack}
                />
                {canCreateRecord ? (
                  <Button
                    title="Tạo bệnh án"
                    size="sm"
                    leftIcon={Plus}
                    onPress={onCreateRecord}
                  />
                ) : null}
              </>
            }
          />

          <WebDetailLayout
            asideWidth={350}
            asidePosition="right"
            main={
              <View className="gap-5">
                {current ? (
                  <Card padding="lg" className="gap-4 border-primary/30">
                    <View className="flex-row flex-wrap items-center justify-between gap-2">
                      <View className="flex-row items-center gap-2">
                        <Icon as={Stethoscope} size={18} color="primary" />
                        <Text variant="h3">Bệnh án hiện tại #{current.record_id}</Text>
                      </View>
                      <View className="flex-row flex-wrap items-center gap-2">
                        {current.latest_uas7?.latest_score != null ? (
                          <WebStatusPill
                            label={`UAS7: ${current.latest_uas7.latest_score}/42`}
                            tone="info"
                          />
                        ) : null}
                        {current.latest_uct?.uct_score != null ? (
                          <WebStatusPill
                            label={`UCT: ${current.latest_uct.uct_score}/16`}
                            tone={current.latest_uct.uct_score >= 12 ? 'success' : 'warning'}
                          />
                        ) : null}
                      </View>
                    </View>

                    <Divider />

                    <InfoGrid
                      columns={2}
                      items={[
                        {
                          label: 'Chẩn đoán ban đầu',
                          value: current.initial_clinic_diagnosis || '—',
                        },
                        {
                          label: 'Chẩn đoán chính',
                          value: current.primary_diagnosis || '—',
                        },
                        {
                          label: 'Chẩn đoán tái khám',
                          value: latest?.follow_up_diagnosis || '—',
                        },
                        {
                          label: 'Lần khám gần nhất',
                          value: latest
                            ? `Lần ${latest.visit_number}${latest.exam_date ? ` · ${formatDate(latest.exam_date)}` : ''}`
                            : 'Chưa có lần khám',
                        },
                      ]}
                    />

                    <View className="flex-row flex-wrap items-center gap-2 pt-1">
                      {latest ? (
                        <Button
                          title={`Mở khám lần ${latest.visit_number}`}
                          size="sm"
                          leftIcon={Stethoscope}
                          onPress={() => onOpenConsultation(latest.exam_id)}
                        />
                      ) : (
                        <Button
                          title="Tạo lần khám mới"
                          size="sm"
                          leftIcon={Stethoscope}
                          onPress={() => onOpenExams(current.record_id)}
                        />
                      )}
                      <Button
                        title="Xem hồ sơ & tự khai"
                        size="sm"
                        variant="soft"
                        leftIcon={ClipboardList}
                        onPress={() => onOpenRecord(current.record_id)}
                      />
                    </View>
                  </Card>
                ) : null}

                <View className="gap-3">
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text variant="h2">Lịch sử bệnh án</Text>
                    <View className="flex-row flex-wrap items-center gap-1.5">
                      {STATUS_OPTIONS.map((opt) => (
                        <WebFilterPill
                          key={opt.value || 'all'}
                          label={opt.label}
                          active={statusFilter === opt.value}
                          onPress={() => {
                            setStatusFilter(opt.value);
                            setPage(1);
                          }}
                        />
                      ))}
                    </View>
                  </View>

                  <WebDataTable
                    columns={columns}
                    data={recordsQuery.items}
                    keyExtractor={(item) => String(item.medical_record_id)}
                    onRowPress={(item) => onOpenRecord(item.medical_record_id)}
                    loading={recordsQuery.isInitialLoading}
                    error={recordsQuery.isErrorOnly}
                    errorDescription={recordsQuery.errorDescription}
                    onRetry={() => void recordsQuery.refetch()}
                    emptyIcon={ClipboardList}
                    emptyTitle="Chưa có hồ sơ bệnh án"
                    emptyActionLabel={canCreateRecord ? 'Tạo bệnh án' : undefined}
                    onEmptyAction={canCreateRecord ? onCreateRecord : undefined}
                    pagination={{
                      page: recordsQuery.page,
                      totalPages: recordsQuery.totalPages,
                      pageSize: recordsQuery.pageSize,
                      onPageChange: setPage,
                    }}
                    totalCount={recordsQuery.total}
                    minTableWidth={700}
                  />
                </View>
              </View>
            }
            aside={
              <View className="gap-4">
                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row items-center gap-3">
                    <Avatar name={patientName} size="md" />
                    <View className="min-w-0 flex-1">
                      <Text variant="h3" numberOfLines={2}>
                        {patientName}
                      </Text>
                      <Text variant="caption" tone="muted">
                        Mã BN #{patientId}
                        {patient?.his_code ? ` · HIS ${patient.his_code}` : ''}
                      </Text>
                    </View>
                  </View>

                  <Divider />

                  {patientLoading && !patient ? (
                    <Spinner className="my-4" />
                  ) : patientError && !patient ? (
                    <ErrorState onRetry={onRetryPatient} />
                  ) : patient ? (
                    <View className="gap-1">
                      <InfoRow label="Số điện thoại" value={formatPhone(patient.phone) || '—'} />
                      <Divider />
                      <InfoRow label="Giới tính" value={genderLabel(patient.gender) ?? '—'} />
                      <Divider />
                      <InfoRow
                        label="Ngày / năm sinh"
                        value={
                          patient.birth_date
                            ? formatDate(patient.birth_date)
                            : patient.year_of_birth != null
                              ? String(patient.year_of_birth)
                              : '—'
                        }
                      />
                      <Divider />
                      <InfoRow
                        label="Nghề nghiệp"
                        value={occupationLabel(patient.career) ?? patient.career ?? '—'}
                      />
                      <Divider />
                      <InfoRow label="Dân tộc" value={patient.ethnic || '—'} />
                      {patient.work_place ? (
                        <>
                          <Divider />
                          <InfoRow label="Nơi làm việc" value={patient.work_place} />
                        </>
                      ) : null}
                      {address ? (
                        <>
                          <Divider />
                          <InfoRow label="Địa chỉ" value={address} layout="stacked" />
                        </>
                      ) : null}
                      {patient.next_of_kin_name || patient.next_of_kin_phone ? (
                        <>
                          <Divider />
                          <InfoRow
                            label="Người nhà"
                            value={patient.next_of_kin_name || '—'}
                            layout="stacked"
                          />
                          {patient.next_of_kin_phone ? (
                            <InfoRow
                              label="SĐT người nhà"
                              value={formatPhone(patient.next_of_kin_phone)}
                            />
                          ) : null}
                        </>
                      ) : null}
                    </View>
                  ) : (
                    <View className="flex-row items-center gap-2 py-2">
                      <Icon as={UserRound} size={16} color="muted" />
                      <Text variant="caption" tone="muted">
                        Không có thông tin chi tiết bệnh nhân.
                      </Text>
                    </View>
                  )}
                </Card>

                <Card padding="lg" className="gap-3">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-row items-center gap-2">
                      <Icon as={CreditCard} size={18} color="primary" />
                      <Text variant="h3">Thông tin BHYT</Text>
                    </View>
                    {bhytValidUntil ? (
                      <WebStatusPill
                        label={bhytExpired ? 'Hết hạn' : 'Còn hiệu lực'}
                        tone={bhytExpired ? 'danger' : 'success'}
                      />
                    ) : null}
                  </View>
                  <Divider />
                  <InfoRow
                    label="Số thẻ BHYT"
                    value={patient?.health_insurance_number || 'Chưa cập nhật'}
                  />
                  <Divider />
                  <InfoRow
                    label="Giá trị đến"
                    value={bhytValidUntil ? formatDate(bhytValidUntil) : 'Chưa cập nhật'}
                  />
                </Card>
              </View>
            }
          />
        </View>
      </ScrollView>
    </View>
  );
}
