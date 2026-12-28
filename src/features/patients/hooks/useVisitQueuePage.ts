import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { api, getErrorMessage, usePageQuery, WEB_DEFAULT_PAGE_SIZE } from '@/core/api';
import type { ExamItem } from '@/features/exams';
import { recordsApi, type MedicalRecord, type RecordFilters } from '@/features/medical-records';

export type VisitKind = 'new' | 'follow_up' | 'unknown' | 'loading';

export type VisitQueueRow = {
  record: MedicalRecord;
  visitKind: VisitKind;
  latestExamId: number | null;
  latestVisitNumber: number | null;
  onRetryExamCheck: () => void;
};

type ExamBrief = Pick<ExamItem, 'exam_id' | 'visit_number' | 'exam_date' | 'status'>;

async function fetchLatestExamBrief(recordId: number, signal?: AbortSignal): Promise<ExamBrief | null> {
  const res = await api.get<ExamBrief[] | { items?: ExamBrief[]; content?: ExamBrief[] }>('/exams', {
    query: { record_id: recordId, page: 1, page_size: 20 },
    signal,
  });
  const rows = Array.isArray(res) ? res : (res?.items ?? res?.content ?? []);
  if (!Array.isArray(rows)) throw new Error('Không đọc được lịch sử khám.');
  if (rows.length === 0) return null;
  const sorted = [...rows].sort(
    (a, b) =>
      (b.visit_number ?? 0) - (a.visit_number ?? 0) ||
      String(b.exam_date ?? '').localeCompare(String(a.exam_date ?? '')) ||
      b.exam_id - a.exam_id,
  );
  return sorted[0] ?? null;
}

/**
 * Hàng chờ khám bệnh phân trang 10 dòng/trang + nhận diện Khám mới / Tái khám
 * dựa trên dữ liệu thực từ `/medical-records` và `/exams?record_id=...` (cache 60s).
 */
export function useVisitQueuePage(
  filters: RecordFilters,
  options: { page: number; limit?: number; enabled?: boolean },
) {
  const pageSize = options.limit ?? WEB_DEFAULT_PAGE_SIZE;
  const recordsQuery = usePageQuery({
    queryKey: ['medical-records', 'visit-queue-page', filters],
    queryFn: ({ page, limit, signal }) => recordsApi.all({ ...filters, page, limit }, signal),
    page: options.page,
    limit: pageSize,
    enabled: options.enabled,
  });

  const records = recordsQuery.items;
  const enabled = options.enabled ?? true;

  const examQueries = useQueries({
    queries: records.map((record) => ({
      queryKey: ['exams', 'latest-brief', record.medical_record_id],
      staleTime: 60_000,
      retry: false,
      enabled: enabled && record.medical_record_id > 0,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchLatestExamBrief(record.medical_record_id, signal),
    })),
  });

  const rows = useMemo<VisitQueueRow[]>(
    () =>
      records.map((record, idx) => {
        const q = examQueries[idx];
        const visitKind: VisitKind = !q || q.isPending
          ? 'loading'
          : q.isError
            ? 'unknown'
            : q.data
              ? 'follow_up'
              : 'new';
        return {
          record,
          visitKind,
          latestExamId: q?.data?.exam_id ?? null,
          latestVisitNumber: q?.data?.visit_number ?? null,
          onRetryExamCheck: () => {
            void q?.refetch();
          },
        };
      }),
    [examQueries, records],
  );

  const anyExamChecking = examQueries.some((q) => q.isPending);

  return {
    ...recordsQuery,
    rows,
    anyExamChecking,
  };
}

/** Đếm số lượng bệnh án theo từng trạng thái cho Dashboard Bác sĩ (lấy `total` từ `/medical-records`). */
export function useDoctorRecordStats(enabled = true) {
  return useQuery({
    queryKey: ['medical-records', 'doctor-stats'],
    enabled,
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      const [allRes, pendingRes, inProgressRes, completedRes] = await Promise.all([
        recordsApi.all({ page: 1, limit: 1 }, signal),
        recordsApi.all({ page: 1, limit: 1, status: 'pending' }, signal),
        recordsApi.all({ page: 1, limit: 1, status: 'in_progress' }, signal),
        recordsApi.all({ page: 1, limit: 1, status: 'completed' }, signal),
      ]);
      return {
        total: allRes.total,
        pending: pendingRes.total,
        in_progress: inProgressRes.total,
        completed: completedRes.total,
      };
    },
  });
}

export function getVisitQueueError(error: unknown): string | undefined {
  return error ? getErrorMessage(error) : undefined;
}
