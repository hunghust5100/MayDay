import { useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useUas7History } from '@/features/uas7';
import { Button, ErrorState, Spinner, Text } from '@/shared/ui';
import { formatDate } from '@/shared/utils';

export function PatientDiary({ patientId, recordId }: { patientId: number; recordId: number }) {
  const [count, setCount] = useState(0);
  const history = useUas7History(count ? patientId : undefined);
  const entries = (history.data ?? [])
    .filter((row) => row.medical_record_id === recordId)
    .sort((a, b) => b.score_date.localeCompare(a.score_date));
  return (
    <View className="gap-2">
      <Button
        title={count ? 'Thu gọn nhật ký' : 'Xem nhật ký UAS7 tự khai'}
        variant="soft"
        size="sm"
        onPress={() => setCount(count ? 0 : 7)}
      />
      {count > 0 &&
        (history.isError ? (
          <ErrorState description={getErrorMessage(history.error)} onRetry={() => void history.refetch()} />
        ) : history.isLoading ? (
          <Spinner />
        ) : !entries.length ? (
          <Text tone="muted">Chưa có nhật ký cho bệnh án này.</Text>
        ) : (
          <>
            {entries.slice(0, count).map((entry) => (
              <View key={entry.id} className="rounded-card bg-bg p-3">
                <Text weight="semibold">
                  {formatDate(entry.score_date)} · {entry.daily_score}/6
                </Text>
                <Text>
                  Sẩn phù {entry.hss7}/3 · Ngứa {entry.iss7}/3
                </Text>
                {!!entry.note && <Text tone="muted">{entry.note}</Text>}
              </View>
            ))}
            {count < entries.length && (
              <Button title="Xem thêm" variant="ghost" size="sm" onPress={() => setCount(count + 7)} />
            )}
          </>
        ))}
    </View>
  );
}
