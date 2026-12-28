import { CalendarPlus, Eye, Stethoscope } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { RecordSelector } from '@/features/medical-records';
import { DateField, SwitchField, TextField } from '@/shared/form';
import { useClientPagination } from '@/shared/hooks';
import {
  Button,
  Card,
  ErrorState,
  Text,
  WebDataTable,
  WebModal,
  WebPageHeader,
  WebStatusPill,
  toast,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDate, toApiDate } from '@/shared/utils';

import { useVisitAccess } from '../../clinical/access';
import { useCreateExam, useExamsList } from '../../hooks/useExams';
import type { ExamItem } from '../../types';

export type DoctorExamsListWebViewProps = {
  recordId: number | null;
  initialRecordId: number | null;
  onChangeRecordId: (id: number) => void;
  onNavigateHome: () => void;
  onOpenConsultation: (examId: number) => void;
};

/** Danh sách các lần khám Desktop Web cho Bác sĩ: RecordSelector dialog + WebDataTable 10 dòng/trang + WebModal tạo lần khám. */
export function DoctorExamsListWebView({
  recordId,
  initialRecordId,
  onChangeRecordId,
  onNavigateHome,
  onOpenConsultation,
}: DoctorExamsListWebViewProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [examDate, setExamDate] = useState(toApiDate(new Date()));
  const [hasFever, setHasFever] = useState(false);
  const [temperature, setTemperature] = useState('');
  const [visitSummary, setVisitSummary] = useState('');
  const [instructions, setInstructions] = useState('');

  const examsQuery = useExamsList(recordId);
  const createMutation = useCreateExam(recordId);
  const { record, editable } = useVisitAccess(recordId);

  const exams = useMemo(
    () =>
      [...(examsQuery.data ?? [])].sort(
        (a, b) =>
          (b.visit_number ?? 0) - (a.visit_number ?? 0) ||
          String(b.exam_date ?? '').localeCompare(String(a.exam_date ?? '')),
      ),
    [examsQuery.data],
  );
  const { pageItems, pagination, totalCount } = useClientPagination(exams, 10);

  const canCreate = editable && examsQuery.isSuccess;
  const temp = Number(temperature.replace(',', '.'));
  const validTemperature =
    !hasFever || (/^\d{2}([.,]\d)?$/.test(temperature) && temp >= 30 && temp <= 45);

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
          onOpenConsultation(created.exam_id);
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const columns = useMemo<readonly WebTableColumn<ExamItem>[]>(
    () => [
      {
        key: 'visit',
        header: 'Lần khám',
        width: 112,
        render: (item) => (
          <View className="self-start rounded-md bg-surface-2 px-2 py-1">
            <Text variant="caption" weight="bold" tone="primary">
              Lần #{item.visit_number ?? item.exam_id}
            </Text>
          </View>
        ),
      },
      {
        key: 'date',
        header: 'Ngày khám',
        width: 118,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.exam_date ? formatDate(item.exam_date) : '—'}
          </Text>
        ),
      },
      {
        key: 'type',
        header: 'Loại bệnh án',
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
        key: 'status',
        header: 'Trạng thái',
        width: 120,
        render: (item) => (
          <WebStatusPill
            label={item.status === 'completed' ? 'Đã hoàn tất' : 'Đang khám'}
            tone={item.status === 'completed' ? 'success' : 'warning'}
          />
        ),
      },
      {
        key: 'summary',
        header: 'Tóm tắt / Dặn dò',
        flex: 1.5,
        minWidth: 180,
        render: (item) => (
          <Text
            variant="caption"
            tone={item.visit_summary || item.instructions ? 'default' : 'muted'}
            numberOfLines={2}
          >
            {item.visit_summary || item.instructions || 'Chưa có tóm tắt'}
          </Text>
        ),
      },
      {
        key: 'followup',
        header: 'Hẹn tái khám',
        width: 118,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.follow_up_date ? formatDate(item.follow_up_date) : '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 118,
        align: 'right',
        render: (item) => (
          <Button
            title="Mở khám"
            size="sm"
            variant="soft"
            leftIcon={Eye}
            onPress={(e) => {
              e.stopPropagation();
              onOpenConsultation(item.exam_id);
            }}
            className="min-h-[30px] px-2.5"
          />
        ),
      },
    ],
    [onOpenConsultation],
  );

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Lần khám' },
            ]}
            title="Các lần khám lâm sàng"
            actions={
              canCreate ? (
                <Button
                  title={exams.length ? 'Tạo lần tái khám' : 'Tạo khám mới'}
                  size="sm"
                  leftIcon={CalendarPlus}
                  onPress={() => setCreateOpen(true)}
                />
              ) : undefined
            }
          />

          <Card padding="md">
            <RecordSelector
              presentation="dialog"
              value={recordId}
              onChange={onChangeRecordId}
              initialRecordId={initialRecordId}
              preferActive
            />
          </Card>

          {recordId && record.isError ? (
            <ErrorState
              description={getErrorMessage(record.error)}
              onRetry={() => void record.refetch()}
            />
          ) : null}

          {recordId ? (
            <WebDataTable
              columns={columns}
              data={pageItems}
              keyExtractor={(item) => String(item.exam_id)}
              onRowPress={(item) => onOpenConsultation(item.exam_id)}
              loading={examsQuery.isLoading}
              error={examsQuery.isError}
              errorDescription={examsQuery.error ? getErrorMessage(examsQuery.error) : undefined}
              onRetry={() => void examsQuery.refetch()}
              emptyIcon={Stethoscope}
              emptyTitle="Chưa có lần khám nào"
              emptyActionLabel={canCreate ? 'Tạo khám mới' : undefined}
              onEmptyAction={canCreate ? () => setCreateOpen(true) : undefined}
              pagination={pagination}
              totalCount={totalCount}
              minTableWidth={780}
            />
          ) : null}
        </View>
      </ScrollView>

      <WebModal
        visible={createOpen}
        title={exams.length ? 'Tạo lần tái khám mới' : 'Tạo lần khám mới'}
        size="md"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={createMutation.isPending}
              onPress={() => setCreateOpen(false)}
            />
            <Button
              title="Tạo lần khám"
              size="sm"
              disabled={!canCreate || !examDate || !validTemperature}
              loading={createMutation.isPending}
              onPress={handleCreate}
            />
          </>
        }
      >
        <View className="gap-4">
          <DateField maxDate={new Date()} label="Ngày khám" value={examDate} onChange={setExamDate} />
          <SwitchField label="Có sốt khi khám" value={hasFever} onChange={setHasFever} />
          {hasFever ? (
            <TextField
              label="Nhiệt độ (°C)"
              keyboardType="decimal-pad"
              value={temperature}
              onChange={setTemperature}
              error={
                temperature && !validTemperature ? 'Nhập nhiệt độ từ 30 đến 45 °C.' : undefined
              }
            />
          ) : null}
          <TextField
            label="Tóm tắt lần khám"
            multiline
            placeholder="Triệu chứng, diễn tiến..."
            value={visitSummary}
            onChange={setVisitSummary}
          />
          <TextField
            label="Dặn dò bệnh nhân"
            multiline
            value={instructions}
            onChange={setInstructions}
          />
        </View>
      </WebModal>
    </View>
  );
}
