import { CalendarClock, FlaskConical } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { RecordSelector } from '@/features/medical-records';
import {
  Button,
  Card,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebStatusPill,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDateTime, removeDiacritics } from '@/shared/utils';

import type { LabResult } from '../../types';

type LabStatusFilter = '' | 'completed' | 'pending';

export type PatientLabsWebViewProps = {
  recordId: number | null;
  initialRecordId?: number | null;
  onSelectRecord: (id: number) => void;
  labs: readonly LabResult[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onNavigateHome: () => void;
  onNavigateFollowUp: (recordId?: number | null) => void;
};

function isAbnormalResult(resultValue?: string | null, referenceRange?: string | null): boolean {
  if (!resultValue) return false;
  const lower = removeDiacritics(resultValue);
  if (lower.includes('duong tinh') || lower.includes('positive') || lower.includes('cao') || lower.includes('bat thuong')) {
    return true;
  }
  if (!referenceRange) return false;
  const rangeMatch = referenceRange.match(/(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)/);
  const valueMatch = resultValue.match(/(\d+(?:[.,]\d+)?)/);
  if (!rangeMatch || !valueMatch) return false;
  const min = Number(rangeMatch[1].replace(',', '.'));
  const max = Number(rangeMatch[2].replace(',', '.'));
  const val = Number(valueMatch[1].replace(',', '.'));
  if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(val)) return false;
  return val < min || val > max;
}

/**
 * Kết quả xét nghiệm Desktop Web cho Bệnh nhân:
 * - Bộ lọc Chờ kết quả / Đã có kết quả + tìm kiếm + WebDataTable cỡ chữ >= 15px.
 */
export function PatientLabsWebView({
  recordId,
  initialRecordId,
  onSelectRecord,
  labs,
  isLoading,
  isError,
  onRetry,
  onNavigateHome,
  onNavigateFollowUp,
}: PatientLabsWebViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LabStatusFilter>('');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const counts = useMemo(() => {
    let completed = 0;
    let pending = 0;
    for (const item of labs) {
      if (item.result_value) completed++;
      else pending++;
    }
    return { total: labs.length, completed, pending };
  }, [labs]);

  const filteredLabs = useMemo(() => {
    const key = removeDiacritics(search.trim());
    return labs.filter((item) => {
      const hasResult = Boolean(item.result_value);
      if (statusFilter === 'completed' && !hasResult) return false;
      if (statusFilter === 'pending' && hasResult) return false;
      if (!key) return true;
      return removeDiacritics(
        [item.test_name, item.description, item.result_value, item.note].filter(Boolean).join(' '),
      ).includes(key);
    });
  }, [labs, search, statusFilter]);

  const hasFilters = Boolean(search.trim()) || Boolean(statusFilter);
  const totalPages = Math.max(1, Math.ceil(filteredLabs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLabs = useMemo(
    () => filteredLabs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredLabs, safePage],
  );

  const columns = useMemo<readonly WebTableColumn<LabResult>[]>(
    () => [
      {
        key: 'name',
        header: 'Tên xét nghiệm',
        flex: 1.5,
        minWidth: 220,
        render: (item) => (
          <View className="min-w-0">
            <Text weight="bold" className="text-[15.5px] leading-[22px] text-text">
              {item.test_name}
            </Text>
            {item.description ? (
              <Text className="text-[14.5px] leading-[20px] text-muted" numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
          </View>
        ),
      },
      {
        key: 'result',
        header: 'Kết quả',
        flex: 1,
        minWidth: 160,
        render: (item) => {
          const hasResult = Boolean(item.result_value);
          const abnormal = isAbnormalResult(item.result_value, item.reference_range);
          return (
            <View className="flex-row flex-wrap items-center gap-2">
              <Text
                weight={hasResult ? 'bold' : 'regular'}
                className={
                  abnormal
                    ? 'text-[15.5px] text-danger'
                    : hasResult
                      ? 'text-[15.5px] text-text'
                      : 'text-[15px] text-muted'
                }
              >
                {item.result_value || 'Đang chờ kết quả'}
              </Text>
              {abnormal ? <WebStatusPill label="Lưu ý" tone="danger" /> : null}
            </View>
          );
        },
      },
      {
        key: 'reference',
        header: 'Chỉ số tham chiếu',
        width: 170,
        render: (item) => (
          <Text className="text-[15px] leading-[22px] text-muted">
            {item.reference_range || '—'}
          </Text>
        ),
      },
      {
        key: 'status',
        header: 'Trạng thái',
        width: 155,
        render: (item) =>
          item.result_value ? (
            <WebStatusPill label="Đã có kết quả" tone="success" size="md" />
          ) : (
            <WebStatusPill label="Chờ kết quả" tone="warning" size="md" />
          ),
      },
      {
        key: 'note',
        header: 'Ghi chú & Cập nhật',
        flex: 1.1,
        minWidth: 180,
        render: (item) => (
          <View className="min-w-0">
            {item.note ? (
              <Text className="text-[15px] leading-[21px] text-text" numberOfLines={2}>
                {item.note}
              </Text>
            ) : null}
            {item.created_at ? (
              <Text className="text-[13.5px] text-subtle">
                {formatDateTime(item.created_at)}
              </Text>
            ) : !item.note ? (
              <Text className="text-[15px] text-subtle">—</Text>
            ) : null}
          </View>
        ),
      },
    ],
    [],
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
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Kết quả xét nghiệm' },
            ]}
            title="Kết quả xét nghiệm"
            actions={
              <Button
                title="Xem dặn dò & tái khám"
                variant="outline"
                size="sm"
                leftIcon={CalendarClock}
                onPress={() => onNavigateFollowUp(recordId)}
              />
            }
          />

          <Card padding="md">
            <RecordSelector
              value={recordId}
              onChange={onSelectRecord}
              initialRecordId={initialRecordId}
              presentation="dialog"
            />
          </Card>

          {recordId !== null ? (
            <>
              <WebFilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Tìm theo tên xét nghiệm, kết quả hoặc ghi chú…"
                showReset={hasFilters}
                onReset={() => {
                  setSearch('');
                  setStatusFilter('');
                }}
              >
                <WebFilterPill
                  label="Tất cả"
                  count={counts.total}
                  active={statusFilter === ''}
                  onPress={() => setStatusFilter('')}
                />
                <WebFilterPill
                  label="Đã có kết quả"
                  count={counts.completed}
                  active={statusFilter === 'completed'}
                  onPress={() => setStatusFilter('completed')}
                />
                <WebFilterPill
                  label="Chờ kết quả"
                  count={counts.pending}
                  active={statusFilter === 'pending'}
                  onPress={() => setStatusFilter('pending')}
                />
              </WebFilterBar>

              <WebDataTable
                columns={columns}
                data={pagedLabs}
                keyExtractor={(item) => String(item.id)}
                loading={isLoading}
                error={isError}
                onRetry={onRetry}
                emptyIcon={FlaskConical}
                emptyTitle={
                  hasFilters
                    ? 'Không có xét nghiệm phù hợp bộ lọc'
                    : 'Chưa có chỉ định xét nghiệm'
                }
                emptyDescription={
                  hasFilters
                    ? 'Thử xóa bộ lọc để xem toàn bộ xét nghiệm của bệnh án này.'
                    : 'Các xét nghiệm do bác sĩ chỉ định sẽ hiển thị tại đây.'
                }
                emptyActionLabel={hasFilters ? 'Xóa bộ lọc' : undefined}
                onEmptyAction={
                  hasFilters
                    ? () => {
                        setSearch('');
                        setStatusFilter('');
                        setPage(1);
                      }
                    : undefined
                }
                pagination={{
                  page: safePage,
                  totalPages,
                  pageSize: PAGE_SIZE,
                  onPageChange: setPage,
                }}
                totalCount={filteredLabs.length}
                minTableWidth={880}
              />
            </>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
