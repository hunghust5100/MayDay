import { useQueries, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { api, getErrorMessage } from '@/core/api';
import { recordsApi } from '@/features/medical-records';
import { getRecordStatusMeta } from '@/shared/constants';
import { Badge, Button, Card, ErrorState, Spinner, Text } from '@/shared/ui';

const limit = 6;
export function VisitQueue() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ['medical-records', 'queue', page],
    queryFn: ({ signal }) => recordsApi.all({ page, limit }, signal),
  });
  const records = query.data?.items ?? [];
  const visits = useQueries({
    queries: records.map(({ medical_record_id: id }) => ({
      queryKey: ['exams', 'has-visit', id],
      staleTime: 30000,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const rows = await api.get<unknown[]>('/exams', {
          query: { record_id: id, page: 1, page_size: 1 },
          signal,
        });
        if (!Array.isArray(rows)) throw new Error('Không đọc được lịch sử khám.');
        return rows.length > 0;
      },
    })),
  });
  if (query.isError)
    return <ErrorState description={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Spinner />;
  const pages = Math.max(1, Math.ceil(query.data.total / limit));
  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-4 pb-6">
      <View className="flex-row items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          title="Trước"
          disabled={page === 1}
          onPress={() => setPage(page - 1)}
        />
        <Text tone="muted">
          Trang {page} / {pages}
        </Text>
        <Button
          variant="outline"
          size="sm"
          title="Sau"
          disabled={page >= pages}
          onPress={() => setPage(page + 1)}
        />
      </View>
      {!records.length && <Text>Chưa có bệnh án.</Text>}
      {visits.some((v) => v.isPending) && <Spinner />}
      <View className="gap-4 lg:flex-row lg:items-start">
        {[false, true, undefined].map((kind) => {
          const items = records.filter(
            (_, i) => !visits[i].isPending && (visits[i].isError ? undefined : visits[i].data) === kind,
          );
          if (!items.length) return null;
          return (
            <View key={String(kind)} className="gap-2 min-w-0 lg:flex-1">
              <Text variant="h3">
                {kind === undefined ? 'Chưa rõ lịch sử' : kind ? 'Tái khám' : 'Khám mới'} · {items.length}
              </Text>
              {items.map((r) => {
                const id = String(r.medical_record_id);
                const closed = ['completed', 'cancelled'].includes(r.status);
                return (
                  <Card key={id} className="gap-2">
                    <View className="flex-row flex-wrap gap-2 items-center justify-between">
                      <Text weight="semibold">{r.patient_name || 'Bệnh nhân #' + r.patient_id}</Text>
                      <Badge tone="info" label={getRecordStatusMeta(r.status).label} />
                    </View>
                    <Text tone="muted">
                      Hồ sơ #{id} ·{' '}
                      {r.record_type === 'MAN'
                        ? 'Mạn tính'
                        : r.record_type === 'CAP'
                          ? 'Cấp tính'
                          : 'Chưa phân loại'}
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      {kind === undefined ? (
                        <Button
                          title="Thử lại"
                          size="sm"
                          onPress={() => void visits[records.indexOf(r)].refetch()}
                        />
                      ) : (
                        <Button
                          size="sm"
                          title={closed ? 'Các lần khám' : kind ? 'Tái khám' : 'Khám mới'}
                          onPress={() => router.push({ pathname: '/doctor/exams', params: { recordId: id } })}
                        />
                      )}
                      <Button
                        variant="soft"
                        size="sm"
                        title="Hồ sơ và tự khai"
                        onPress={() => router.push({ pathname: '/doctor/records/[id]', params: { id } })}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Lịch sử"
                        onPress={() => router.push(`/doctor/patients/${r.patient_id}`)}
                      />
                    </View>
                  </Card>
                );
              })}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
