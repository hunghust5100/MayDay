import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarPlus, Stethoscope } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { RecordSelector } from '@/features/medical-records';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  Screen,
  Spinner,
} from '@/shared/ui';
import { formatDate } from '@/shared/utils';

import { useVisitAccess } from '../clinical/access';
import { CreateExamSheet } from '../components/mobile/ExamSheets';
import { DoctorExamsListWebView } from '../components/web/DoctorExamsListWebView';
import { useExamsList } from '../hooks/useExams';

export function ExamsListScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { recordId: paramRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const initialId = paramRecordId && /^[1-9]\d*$/.test(paramRecordId) ? Number(paramRecordId) : null;
  const [recordId, setRecordId] = useState<number | null>(initialId);
  const [createOpen, setCreateOpen] = useState(false);

  const examsQuery = useExamsList(isDesktopWeb ? null : recordId);
  const exams = examsQuery.data ?? [];
  const { record, editable } = useVisitAccess(isDesktopWeb ? null : recordId);
  const canCreate = editable && examsQuery.isSuccess;
  const openVisit = (examId: number) =>
    router.push({ pathname: '/doctor/exams/consultation', params: { examId: String(examId) } });

  if (isDesktopWeb) {
    return (
      <DoctorExamsListWebView
        recordId={recordId}
        initialRecordId={initialId}
        onChangeRecordId={setRecordId}
        onNavigateHome={() => router.navigate('/doctor')}
        onOpenConsultation={openVisit}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Các lần khám lâm sàng"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor'))}
          right={
            canCreate ? (
              <Button
                title={exams.length ? 'Tái khám' : 'Khám mới'}
                size="sm"
                leftIcon={CalendarPlus}
                onPress={() => setCreateOpen(true)}
              />
            ) : undefined
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={examsQuery.isRefetching}
          onRefresh={() => {
            void examsQuery.refetch();
          }}
        />
      }
    >
      <View className="gap-4 pb-8">
        <RecordSelector value={recordId} onChange={setRecordId} initialRecordId={initialId} preferActive />

        {recordId && record.isError ? (
          <ErrorState description={getErrorMessage(record.error)} onRetry={() => void record.refetch()} />
        ) : null}
        {!recordId ? (
          <EmptyState icon={Stethoscope} title="Chọn bệnh án để xem các lần khám" />
        ) : examsQuery.isLoading ? (
          <Spinner className="mt-8" />
        ) : examsQuery.isError ? (
          <ErrorState
            description={getErrorMessage(examsQuery.error)}
            onRetry={() => void examsQuery.refetch()}
          />
        ) : exams.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="Chưa có lần khám nào"
            description={canCreate ? undefined : 'Chưa thể tạo lần khám cho hồ sơ này.'}
            actionLabel={canCreate ? 'Khám mới' : undefined}
            onAction={canCreate ? () => setCreateOpen(true) : undefined}
          />
        ) : (
          <Card padding="none" className="px-4">
            {exams.map((exam, idx) => (
              <View key={exam.exam_id}>
                {idx > 0 && <Divider />}
                <ListItem
                  title={`Lần khám #${exam.visit_number ?? exam.exam_id}`}
                  description={
                    [
                      exam.exam_date ? formatDate(exam.exam_date) : null,
                      exam.visit_summary || exam.instructions,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Mở hồ sơ khám lâm sàng'
                  }
                  leading={<Icon as={Stethoscope} size={18} color="primary" />}
                  trailing={
                    <View className="flex-row items-center gap-1.5">
                      <Badge
                        label={exam.status === 'completed' ? 'Hoàn tất' : 'Đang khám'}
                        tone={exam.status === 'completed' ? 'success' : 'warning'}
                        dot={false}
                      />
                      {exam.record_type ? (
                        <Badge label={exam.record_type === 'CAP' ? 'Cấp' : 'Mạn'} tone="info" dot={false} />
                      ) : null}
                    </View>
                  }
                  onPress={() => openVisit(exam.exam_id)}
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      <CreateExamSheet
        visible={createOpen}
        recordId={recordId}
        title={exams.length ? 'Tạo lần tái khám' : 'Tạo lần khám mới'}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => openVisit(created.exam_id)}
      />
    </Screen>
  );
}
