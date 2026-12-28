import { CalendarClock, CalendarPlus, Eye } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { usePrescriptions, useStopInstructions } from '@/features/prescriptions';
import { DateField, SwitchField, TextField } from '@/shared/form';
import {
  Button,
  EmptyState,
  ErrorState,
  InfoRow,
  Spinner,
  Text,
  WebDataTable,
  WebModal,
  WebStatusPill,
  toast,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDate, parseApiDate, startOfDay, toApiDate } from '@/shared/utils';

import { useCreateExam } from '../../hooks/useExams';
import type { ExamItem } from '../../types';
import { PreVisitReportCard } from '../PreVisitReportCard';
import { CollapsibleSectionCard } from './ClinicalWebPrimitives';

function daysFromTodayLabel(dateStr?: string | null): string {
  const target = parseApiDate(dateStr);
  if (!target) return '';
  const diff = Math.round(
    (startOfDay(target).getTime() - startOfDay(new Date()).getTime()) / 86400000,
  );
  if (diff === 0) return 'hôm nay';
  return diff > 0 ? `sau ${diff} ngày` : `${Math.abs(diff)} ngày trước`;
}

export type ConsultationTabFollowUpProps = {
  recordId: number;
  currentExam: ExamItem;
  isChronic: boolean;
  editable: boolean;
  followUpDate: string;
  visits: readonly ExamItem[];
  visitsLoading: boolean;
  visitsError: unknown;
  onRetryVisits: () => void;
  onOpenExam: (examId: number) => void;
  onGoToScheduleStep: () => void;
};

/**
 * Tab C — Tái khám:
 * - Card Lịch hẹn tiếp theo & thuốc cần ngừng thực tế từ đơn thuốc.
 * - Báo cáo trước tái khám (B.9).
 * - Bảng lịch sử các lần khám & tạo lần tái khám mới.
 */
export function ConsultationTabFollowUp({
  recordId,
  currentExam,
  isChronic,
  editable,
  followUpDate,
  visits,
  visitsLoading,
  visitsError,
  onRetryVisits,
  onOpenExam,
  onGoToScheduleStep,
}: ConsultationTabFollowUpProps) {
  const rxQuery = usePrescriptions(recordId);
  const latestRx = rxQuery.data?.[0] ?? null;
  const stopQuery = useStopInstructions(latestRx?.id ?? null);
  const createExam = useCreateExam(recordId);

  const [createOpen, setCreateOpen] = useState(false);
  const [examDate, setExamDate] = useState(toApiDate(new Date()));
  const [hasFever, setHasFever] = useState(false);
  const [temperature, setTemperature] = useState('');
  const [visitSummary, setVisitSummary] = useState('');
  const [instructions, setInstructions] = useState('');

  const tempNum = Number(temperature.replace(',', '.'));
  const validTemp =
    !hasFever || (/^\d{2}([.,]\d)?$/.test(temperature) && tempNum >= 30 && tempNum <= 45);

  const stopSummary = (stopQuery.data?.instructions ?? [])
    .map((s) => `${s.medication_to_stop}${s.duration_off_days ? ` (${s.duration_off_days} ngày)` : ''}`)
    .join(', ');

  const sortedVisits = useMemo(
    () =>
      [...visits].sort(
        (a, b) =>
          (b.visit_number ?? 0) - (a.visit_number ?? 0) ||
          String(b.exam_date ?? '').localeCompare(String(a.exam_date ?? '')),
      ),
    [visits],
  );

  const handleCreateFollowUp = () => {
    if (!editable || !examDate || !validTemp) return;
    createExam.mutate(
      {
        record_id: recordId,
        exam_date: examDate,
        has_fever: hasFever,
        fever_temperature_c: hasFever ? tempNum : undefined,
        visit_summary: visitSummary.trim() || undefined,
        instructions: instructions.trim() || undefined,
      },
      {
        onSuccess: (created) => {
          toast.success('Đã tạo lần tái khám mới.');
          setCreateOpen(false);
          setVisitSummary('');
          setInstructions('');
          setHasFever(false);
          setTemperature('');
          onOpenExam(created.exam_id);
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
        width: 120,
        render: (item) => (
          <View className="flex-row items-center gap-1.5">
            <Text variant="caption" weight="bold" tone={item.exam_id === currentExam.exam_id ? 'primary' : 'default'}>
              Lần {item.visit_number ?? item.exam_id}
            </Text>
            {item.exam_id === currentExam.exam_id ? (
              <WebStatusPill label="Đang mở" tone="primary" />
            ) : null}
          </View>
        ),
      },
      {
        key: 'date',
        header: 'Ngày khám',
        width: 112,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.exam_date ? formatDate(item.exam_date) : '—'}
          </Text>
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
        header: 'Tóm tắt / Chẩn đoán',
        flex: 1.5,
        minWidth: 160,
        render: (item) => (
          <Text variant="caption" tone={item.visit_summary ? 'default' : 'muted'} numberOfLines={2}>
            {item.visit_summary || String(item.clinical_findings?.follow_up_diagnosis || '—')}
          </Text>
        ),
      },
      {
        key: 'followup',
        header: 'Hẹn tái khám',
        width: 112,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.follow_up_date ? formatDate(item.follow_up_date) : '—'}
          </Text>
        ),
      },
      {
        key: 'doctor',
        header: 'Bác sĩ',
        width: 140,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.doctor?.doctor_name || item.doctor?.full_name || '—'}
          </Text>
        ),
      },
      {
        key: 'actions',
        header: 'Thao tác',
        width: 88,
        align: 'right',
        render: (item) =>
          item.exam_id === currentExam.exam_id ? null : (
            <Button
              title="Mở"
              size="sm"
              variant="soft"
              leftIcon={Eye}
              onPress={(e) => {
                e.stopPropagation();
                onOpenExam(item.exam_id);
              }}
              className="min-h-[30px] px-2.5"
            />
          ),
      },
    ],
    [currentExam.exam_id, onOpenExam],
  );

  return (
    <View className="gap-4">
      <CollapsibleSectionCard
        title="Lịch hẹn tiếp theo"
        right={
          editable ? (
            <Button
              title="Tạo lần tái khám"
              size="sm"
              leftIcon={CalendarPlus}
              onPress={() => setCreateOpen(true)}
            />
          ) : undefined
        }
      >
        {followUpDate ? (
          <View className="gap-1">
            <InfoRow
              label="Ngày hẹn tái khám"
              value={`${formatDate(followUpDate)} (${daysFromTodayLabel(followUpDate)})`}
            />
            {stopSummary ? <InfoRow label="Thuốc cần ngừng" value={stopSummary} /> : null}
          </View>
        ) : (
          <EmptyState
            icon={CalendarClock}
            title="Chưa đặt lịch hẹn tái khám"
            actionLabel={editable ? 'Đặt lịch hẹn (Mục 8)' : undefined}
            onAction={editable ? onGoToScheduleStep : undefined}
          />
        )}
      </CollapsibleSectionCard>

      {isChronic ? <PreVisitReportCard examId={currentExam.exam_id} /> : null}

      <CollapsibleSectionCard title="Các lần khám của bệnh án">
        {visitsLoading ? (
          <Spinner className="my-6" />
        ) : visitsError ? (
          <ErrorState
            description={getErrorMessage(visitsError)}
            onRetry={onRetryVisits}
          />
        ) : (
          <WebDataTable
            columns={columns}
            data={sortedVisits}
            keyExtractor={(item) => String(item.exam_id)}
            onRowPress={(item) => {
              if (item.exam_id !== currentExam.exam_id) onOpenExam(item.exam_id);
            }}
            emptyIcon={CalendarClock}
            emptyTitle="Chưa có lịch sử lần khám"
            minTableWidth={720}
          />
        )}
      </CollapsibleSectionCard>

      <WebModal
        visible={createOpen}
        title="Tạo lần tái khám mới"
        size="md"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button
              title="Hủy"
              size="sm"
              variant="ghost"
              disabled={createExam.isPending}
              onPress={() => setCreateOpen(false)}
            />
            <Button
              title="Tạo lần khám"
              size="sm"
              disabled={!examDate || !validTemp}
              loading={createExam.isPending}
              onPress={handleCreateFollowUp}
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
              error={temperature && !validTemp ? 'Nhập nhiệt độ từ 30 đến 45 °C.' : undefined}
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
