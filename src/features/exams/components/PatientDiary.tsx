import { useState } from 'react';
import { View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { useAas7History, useUas7History } from '@/features/uas7';
import { Button, ErrorState, Spinner, Text } from '@/shared/ui';
import { formatDate } from '@/shared/utils';

export function PatientDiary({ patientId, recordId }: { patientId: number; recordId: number }) {
  const [count, setCount] = useState(0);
  const [aasCount, setAasCount] = useState(0);
  const history = useUas7History(count ? patientId : undefined);
  const aasHistory = useAas7History(aasCount ? patientId : undefined);

  const entries = (history.data ?? [])
    .filter((row) => row.medical_record_id === recordId)
    .sort((a, b) => b.score_date.localeCompare(a.score_date));

  const aasEntries = (aasHistory.data ?? [])
    .filter((row) => row.medical_record_id == null || row.medical_record_id === recordId)
    .sort((a, b) => b.tracking_date.localeCompare(a.tracking_date));

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap gap-2">
        <Button
          title={count ? 'Thu gọn UAS7' : 'Xem nhật ký UAS7 tự khai'}
          variant="soft"
          size="sm"
          onPress={() => setCount(count ? 0 : 7)}
        />
        <Button
          title={aasCount ? 'Thu gọn AAS7' : 'Xem nhật ký AAS7 tự khai'}
          variant="soft"
          size="sm"
          onPress={() => setAasCount(aasCount ? 0 : 7)}
        />
      </View>

      {count > 0 &&
        (history.isError ? (
          <ErrorState description={getErrorMessage(history.error)} onRetry={() => void history.refetch()} />
        ) : history.isLoading ? (
          <Spinner />
        ) : !entries.length ? (
          <Text tone="muted">Chưa có nhật ký UAS7 cho bệnh án này.</Text>
        ) : (
          <>
            {entries.slice(0, count).map((entry) => (
              <View key={entry.id} className="rounded-card bg-bg p-3">
                <Text weight="semibold">
                  UAS7 · {formatDate(entry.score_date)} · {entry.daily_score}/6
                </Text>
                <Text>
                  Sẩn phù {entry.hss7}/3 · Ngứa {entry.iss7}/3
                </Text>
                {!!entry.note && <Text tone="muted">{entry.note}</Text>}
              </View>
            ))}
            {count < entries.length && (
              <Button title="Xem thêm UAS7" variant="ghost" size="sm" onPress={() => setCount(count + 7)} />
            )}
          </>
        ))}

      {aasCount > 0 &&
        (aasHistory.isError ? (
          <ErrorState description={getErrorMessage(aasHistory.error)} onRetry={() => void aasHistory.refetch()} />
        ) : aasHistory.isLoading ? (
          <Spinner />
        ) : !aasEntries.length ? (
          <Text tone="muted">Chưa có nhật ký AAS7 cho bệnh án này.</Text>
        ) : (
          <>
            {aasEntries.slice(0, aasCount).map((entry) => (
              <View key={entry.id} className="rounded-card bg-bg p-3">
                <Text weight="semibold">
                  AAS7 · {formatDate(entry.tracking_date)} · {entry.daily_aas_score}/12
                </Text>
                <Text>
                  {entry.has_swelling_episode
                    ? `Có đợt phù mạch${entry.onset_at ? ` (${entry.onset_at})` : ''}`
                    : 'Không có đợt phù mạch'}
                </Text>
                {entry.has_swelling_episode && (
                  <Text tone="muted">
                    Khó chịu {entry.discomfort_level ?? '—'}/3 · Hoạt động {entry.activity_limitation ?? '—'}/3 ·
                    Ngoại hình {entry.appearance_impact ?? '—'}/3 · Mức độ {entry.overall_severity ?? '—'}/3
                  </Text>
                )}
              </View>
            ))}
            {aasCount < aasEntries.length && (
              <Button title="Xem thêm AAS7" variant="ghost" size="sm" onPress={() => setAasCount(aasCount + 7)} />
            )}
          </>
        ))}
    </View>
  );
}
