import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarPlus, Stethoscope } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { RecordSelector } from '@/features/medical-records';
import { SwitchField, TextField } from '@/shared/form';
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

import { useCreateExam, useExamsList } from '../hooks/useExams';

export function ExamsListScreen() {
  const router = useRouter();
  const { recordId: paramRecordId } = useLocalSearchParams<{ recordId?: string }>();
  const initialId = paramRecordId && /^[1-9]\d*$/.test(paramRecordId) ? Number(paramRecordId) : null;
  const [recordId, setRecordId] = useState<number | null>(initialId);
  const [createOpen, setCreateOpen] = useState(false);

  const [examDate, setExamDate] = useState(toApiDate(new Date()));
  const [visitSummary, setVisitSummary] = useState('');
  const [instructions, setInstructions] = useState('');
  const [hasFever, setHasFever] = useState(false);

  const examsQuery = useExamsList(recordId);
  const createMutation = useCreateExam(recordId);

  const exams = examsQuery.data ?? [];

  const handleCreate = () => {
    if (!recordId) return;
    createMutation.mutate(
      {
        record_id: recordId,
        exam_date: examDate.trim() || toApiDate(new Date()),
        visit_number: exams.length + 1,
        has_fever: hasFever,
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
          router.push(`/doctor/exams/${created.exam_id}`);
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
            recordId ? (
              <Button
                title="Thêm khám"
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
        <RecordSelector
          value={recordId}
          onChange={setRecordId}
          initialRecordId={initialId}
          preferActive
        />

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
            description="Nhấn Thêm để tạo lần khám lâm sàng đầu tiên."
            actionLabel="Tạo lần khám"
            onAction={() => setCreateOpen(true)}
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
                      <Badge
                        label={exam.record_type === 'CAP' ? 'Cấp' : 'Mạn'}
                        tone="info"
                        dot={false}
                      />
                    ) : undefined
                  }
                  onPress={() => router.push(`/doctor/exams/${exam.exam_id}`)}
                />
              </View>
            ))}
          </Card>
        )}
      </View>

      <ContentModal
        visible={createOpen}
        title="Tạo lần khám mới"
        onClose={() => setCreateOpen(false)}
      >
        <View className="gap-3">
          <TextField
            label="Ngày khám (YYYY-MM-DD)"
            value={examDate}
            onChange={setExamDate}
          />
          <SwitchField label="Có sốt khi khám" value={hasFever} onChange={setHasFever} />
          <TextField
            label="Tóm tắt lần khám"
            multiline
            placeholder="Triệu chứng, diễn tiến..."
            value={visitSummary}
            onChange={setVisitSummary}
          />
          <TextField
            label="Dặn dò bác sĩ"
            multiline
            value={instructions}
            onChange={setInstructions}
          />
          <Button
            title="Tạo lần khám"
            loading={createMutation.isPending}
            onPress={handleCreate}
          />
        </View>
      </ContentModal>
    </Screen>
  );
}
