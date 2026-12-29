import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pill, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { canEditClinicalRecord, isPatientUser, useSession } from '@/core/auth';
import { useExamsList } from '@/features/exams';
import { RecordSelector, useRecordDetail } from '@/features/medical-records';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  InfoRow,
  Screen,
  SectionHeader,
  Spinner,
  Text,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { CreatePrescriptionSheet, StopInstructionsSheet } from '../components/PrescriptionSheets';
import { DoctorPrescriptionsWebView } from '../components/web/DoctorPrescriptionsWebView';
import { PatientPrescriptionsWebView } from '../components/web/PatientPrescriptionsWebView';
import { usePrescriptions } from '../hooks/usePrescriptions';

function parseRecordId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
}

/** Đơn thuốc — xem đơn thuốc theo bệnh án (bệnh nhân & bác sĩ) hoặc kê đơn mới (bác sĩ). */
export function PrescriptionsScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { recordId: paramRecordId, examId } = useLocalSearchParams<{
    recordId?: string;
    examId?: string;
  }>();
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const isPatient = isPatientUser(user);
  const prescribingRole = user ? canEditClinicalRecord(user.role_id, user.role_name) : false;

  const [recordId, setRecordId] = useState<number | null>(() => parseRecordId(paramRecordId));
  const [createOpen, setCreateOpen] = useState(false);
  const [stopTargetId, setStopTargetId] = useState<number | null>(null);

  const detail = useRecordDetail(prescribingRole && recordId ? recordId : 0);
  const canPrescribe =
    prescribingRole &&
    detail.isSuccess &&
    !['completed', 'cancelled'].includes(detail.data.status) &&
    (!detail.data.assigned_doctor_id ||
      detail.data.assigned_doctor_id === (user?.person_id ?? user?.user_id));
  const visits = useExamsList(canPrescribe && !isDesktopWeb ? recordId : null);
  const listQuery = usePrescriptions(recordId);

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (isDesktopWeb && !isPatientUser(user)) {
    return (
      <DoctorPrescriptionsWebView
        recordId={recordId}
        examId={parseRecordId(examId)}
        initialRecordId={parseRecordId(paramRecordId)}
        onSelectRecord={setRecordId}
        editable={Boolean(canPrescribe)}
        detailError={detail.isError}
        onRetryDetail={() => void detail.refetch()}
        onNavigateHome={() => router.navigate('/doctor')}
      />
    );
  }

  if (isDesktopWeb && isPatientUser(user)) {
    return (
      <PatientPrescriptionsWebView
        recordId={recordId}
        initialRecordId={parseRecordId(paramRecordId)}
        onSelectRecord={setRecordId}
        prescriptions={listQuery.data ?? []}
        isLoading={listQuery.isLoading}
        isError={listQuery.isError}
        onRetry={() => void listQuery.refetch()}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateFollowUp={(id) =>
          router.push(
            id
              ? ({
                  pathname: '/patient/follow-up' as '/patient/follow-up',
                  params: { recordId: String(id) },
                } as never)
              : ('/patient/follow-up' as never),
          )
        }
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Đơn thuốc"
          onBack={onBack}
          right={
            recordId !== null && canPrescribe ? (
              <Button
                title="Kê đơn"
                size="sm"
                leftIcon={Plus}
                onPress={() => setCreateOpen(true)}
              />
            ) : undefined
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={listQuery.isRefetching}
          onRefresh={() => {
            void listQuery.refetch();
            if (canPrescribe) void visits.refetch();
          }}
        />
      }
    >
      <View className="gap-3.5 pb-8">
        <RecordSelector
          value={recordId}
          onChange={setRecordId}
          initialRecordId={parseRecordId(paramRecordId)}
        />

        {detail.isError ? <ErrorState onRetry={() => void detail.refetch()} /> : null}

        {recordId !== null ? (
          <Card padding="lg" className="gap-3">
            <SectionHeader title="Đơn thuốc đã kê" className="mb-0 mt-0" />
            {listQuery.isLoading ? (
              <Spinner />
            ) : listQuery.isError ? (
              <ErrorState onRetry={() => void listQuery.refetch()} />
            ) : (listQuery.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={Pill}
                title="Chưa có đơn thuốc"
                actionLabel={canPrescribe ? 'Kê đơn mới' : undefined}
                onAction={canPrescribe ? () => setCreateOpen(true) : undefined}
              />
            ) : (
              <View className="gap-3.5">
                {listQuery.data!.map((rx, rxIndex) => (
                  <View key={rx.id} className="gap-2">
                    {rxIndex > 0 ? <Divider className="mb-1.5" /> : null}
                    <View className="flex-row items-center justify-between gap-2">
                      <Badge
                        label={isPatient ? `Đơn thuốc ${rxIndex + 1}` : `Đơn #${rx.id}`}
                        tone="primary"
                        dot={false}
                      />
                      <Text variant="caption" tone="muted">
                        {!isPatient && rx.exam_id ? `Lần khám #${rx.exam_id} · ` : ''}
                        {formatDateTime(rx.created_at)}
                      </Text>
                    </View>
                    {rx.doctor_name ? <InfoRow label="Bác sĩ kê đơn" value={rx.doctor_name} /> : null}
                    {rx.items.map((item, idx) => (
                      <View
                        key={item.id ?? `${rx.id}-${item.medicine_name}-${idx}`}
                        className="rounded-input border border-border bg-bg p-3"
                      >
                        <Text weight="bold">{item.medicine_name}</Text>
                        <Text variant="caption" tone="muted" className="mt-0.5">
                          {[item.dosage, item.frequency, item.duration].filter(Boolean).join(' · ') ||
                            'Chưa ghi liều dùng'}
                        </Text>
                        {item.instruction ? (
                          <Text variant="caption" className="mt-1">
                            Hướng dẫn: {item.instruction}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                    {rx.note ? (
                      <Text variant="caption" tone="muted">
                        Ghi chú: {rx.note}
                      </Text>
                    ) : null}
                    {rx.medications_to_stop_before_follow_up ? (
                      <Text variant="caption" tone="warning">
                        Ngưng trước tái khám: {rx.medications_to_stop_before_follow_up}
                      </Text>
                    ) : null}
                    {canPrescribe ? (
                      <Button
                        title="Hướng dẫn ngưng thuốc"
                        variant="outline"
                        size="sm"
                        className="self-start"
                        onPress={() => setStopTargetId(rx.id)}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </Card>
        ) : (
          <EmptyState icon={Pill} title="Chọn bệnh án để xem đơn thuốc" />
        )}
      </View>

      <CreatePrescriptionSheet
        visible={createOpen}
        recordId={recordId}
        lockedExamId={parseRecordId(examId)}
        exams={visits.data}
        examsLoading={visits.isLoading}
        examsError={visits.isError}
        onRetryExams={() => void visits.refetch()}
        onCreateExamFirst={
          recordId
            ? () => router.push({ pathname: '/doctor/exams', params: { recordId: String(recordId) } })
            : undefined
        }
        onClose={() => setCreateOpen(false)}
      />

      <StopInstructionsSheet
        visible={stopTargetId !== null}
        recordId={recordId}
        prescriptionId={stopTargetId}
        onClose={() => setStopTargetId(null)}
      />
    </Screen>
  );
}
