import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarPlus, Stethoscope } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { RecordSelector } from '@/features/medical-records';
import { DateField, SwitchField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ContentModal,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ListItem,
  Screen,
  Spinner,
  toast,
} from '@/shared/ui';
import { formatDate, toApiDate } from '@/shared/utils';

import { useVisitAccess } from '../clinical/access';
import { DoctorExamsListWebView } from '../components/web/DoctorExamsListWebView';
import { useCreateExam, useExamsList } from '../hooks/useExams';

export function ExamsListScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { recordId: paramRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const initialId = paramRecordId && /^[1-9]\d*$/.test(paramRecordId) ? Number(paramRecordId) : null;
  const [recordId, setRecordId] = useState<number | null>(initialId);
  const [createOpen, setCreateOpen] = useState(false);

  const [examDate, setExamDate] = useState(toApiDate(new Date()));
  const [visitSummary, setVisitSummary] = useState('');
  const [instructions, setInstructions] = useState('');
  const [hasFever, setHasFever] = useState(false);
  const [temperature, setTemperature] = useState('');
  const temp = Number(temperature.replace(',', '.'));
  const validTemperature = !hasFever || (/^\d{2}([.,]\d)?$/.test(temperature) && temp >= 30 && temp <= 45);

  const examsQuery = useExamsList(isDesktopWeb ? null : recordId);
  const createMutation = useCreateExam(recordId);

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

  const handleCreate = () => {
    if (!recordId || !canCreate || !examDate || !validTemperature) return;
    createMutation.mutate(
      {
        record_id: recordId,
        exam_date: examDate.trim() || toApiDate(new Date()),

        has_fever: hasFever,
        fever_temperature_c: hasFever ? temp : undefined,
        visit_summary: visitSummary.trim() || undefined,
        instructions: instructions.trim() || undefined,
      },
      {
        onSuccess: (created) => {
          toast.success('Đã tạo lần khám mới.');
          setCreateOpen(false);
          setVisitSummary('');
          setInstructions('');
          setHasFever(false);
          setTemperature('');
          openVisit(created.exam_id);
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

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

        {recordId && record.isError && (
          <ErrorState description={getErrorMessage(record.error)} onRetry={() => void record.refetch()} />
        )}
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
                      .join(' · ') || 'Nhấn để ghi nhận sinh hiệu & lâm sàng'
                  }
                  leading={<Icon as={Stethoscope} size={18} color="primary" />}
                  trailing={
                    exam.record_type ? (
                      <Badge label={exam.record_type === 'CAP' ? 'Cấp' : 'Mạn'} tone="info" dot={false} />
                    ) : undefined
                  }
                  onPress={() => openVisit(exam.exam_id)}
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      <ContentModal visible={createOpen} title="Tạo lần khám mới" onClose={() => setCreateOpen(false)}>
        <View className="gap-3">
          <DateField maxDate={new Date()} label="Ngày khám" value={examDate} onChange={setExamDate} />
          <SwitchField label="Có sốt khi khám" value={hasFever} onChange={setHasFever} />
          {hasFever && (
            <TextField
              label="Nhiệt độ (°C)"
              keyboardType="decimal-pad"
              value={temperature}
              onChange={setTemperature}
              error={temperature && !validTemperature ? 'Nhập nhiệt độ từ 30 đến 45 °C.' : undefined}
            />
          )}
          <TextField
            label="Tóm tắt lần khám"
            multiline
            placeholder="Triệu chứng, diễn tiến..."
            value={visitSummary}
            onChange={setVisitSummary}
          />
          <TextField label="Dặn dò bệnh nhân" multiline value={instructions} onChange={setInstructions} />
          <Button
            title="Tạo lần khám"
            disabled={!canCreate || !examDate || !validTemperature}
            loading={createMutation.isPending}
            onPress={handleCreate}
          />
        </View>
      </ContentModal>
    </Screen>
  );
}
