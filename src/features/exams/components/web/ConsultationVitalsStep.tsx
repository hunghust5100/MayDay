import { HeartPulse, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { colors } from '@/shared/theme';
import {
  Button,
  ErrorState,
  Spinner,
  Text,
  WebDataTable,
  toast,
  type WebTableColumn,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { useExamMutations, useExamVitals } from '../../hooks/useExams';
import type { VitalSignsItem } from '../../types';
import { CollapsibleSectionCard, UnitNumberInput } from './ClinicalWebPrimitives';

export type ConsultationVitalsStepProps = {
  examId: number;
  recordId: number;
  editable: boolean;
  sectionNo?: string;
};

/**
 * Dấu hiệu sinh tồn chuẩn Web (Mục 4):
 * - Cặp Huyết áp [tâm thu / tâm trương mmHg], Mạch, Nhiệt độ, Nhịp thở, SpO2 lưu qua POST /vital-signs.
 * - Bảng lịch sử đo sinh hiệu của lần khám.
 */
export function ConsultationVitalsStep({
  examId,
  recordId,
  editable,
  sectionNo,
}: ConsultationVitalsStepProps) {
  const vitalsQuery = useExamVitals(examId);
  const mutations = useExamMutations(examId, recordId);

  const [hr, setHr] = useState('');
  const [sbp, setSbp] = useState('');
  const [dbp, setDbp] = useState('');
  const [temp, setTemp] = useState('');
  const [rr, setRr] = useState('');
  const [spo2, setSpo2] = useState('');

  const toNum = (v: string) => {
    const n = Number(v.trim().replace(',', '.'));
    return v.trim() && Number.isFinite(n) ? n : undefined;
  };

  const hasAnyVital = Boolean(
    hr.trim() || sbp.trim() || dbp.trim() || temp.trim() || rr.trim() || spo2.trim(),
  );

  const handleAdd = () => {
    if (!editable || !hasAnyVital) return;
    mutations.addVitals.mutate(
      {
        exam_id: String(examId),
        thoi_diem_do: new Date().toISOString(),
        mach_lan_phut: toNum(hr),
        huyet_ap_tam_thu: toNum(sbp),
        huyet_ap_tam_truong: toNum(dbp),
        nhip_tho_lan_phut: toNum(rr),
        spo2_phan_tram: toNum(spo2),
        temperature: toNum(temp),
      },
      {
        onSuccess: () => {
          toast.success('Đã ghi nhận dấu hiệu sinh tồn.');
          setHr('');
          setSbp('');
          setDbp('');
          setTemp('');
          setRr('');
          setSpo2('');
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const columns = useMemo<readonly WebTableColumn<VitalSignsItem>[]>(
    () => [
      {
        key: 'time',
        header: 'Thời điểm đo',
        width: 145,
        render: (item) => (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {item.measured_at ? formatDateTime(item.measured_at) : '—'}
          </Text>
        ),
      },
      {
        key: 'hr',
        header: 'Mạch',
        width: 100,
        render: (item) => (
          <Text variant="caption" weight="semibold">
            {item.heart_rate != null ? `${item.heart_rate} l/p` : '—'}
          </Text>
        ),
      },
      {
        key: 'bp',
        header: 'Huyết áp',
        width: 130,
        render: (item) => (
          <Text variant="caption" weight="semibold">
            {item.systolic_blood_pressure != null
              ? `${item.systolic_blood_pressure}/${item.diastolic_blood_pressure ?? '—'} mmHg`
              : '—'}
          </Text>
        ),
      },
      {
        key: 'temp',
        header: 'Nhiệt độ',
        width: 96,
        render: (item) => (
          <Text variant="caption">{item.temperature != null ? `${item.temperature} °C` : '—'}</Text>
        ),
      },
      {
        key: 'rr',
        header: 'Nhịp thở',
        width: 96,
        render: (item) => (
          <Text variant="caption">
            {item.respiratory_rate != null ? `${item.respiratory_rate} l/p` : '—'}
          </Text>
        ),
      },
      {
        key: 'spo2',
        header: 'SpO2',
        width: 82,
        render: (item) => (
          <Text variant="caption">
            {item.oxygen_saturation != null ? `${item.oxygen_saturation}%` : '—'}
          </Text>
        ),
      },
    ],
    [],
  );

  const rows = vitalsQuery.data ?? [];

  return (
    <CollapsibleSectionCard
      no={sectionNo}
      title="Dấu hiệu sinh tồn"
      filled={rows.length > 0 ? rows.length : undefined}
      total={rows.length > 0 ? rows.length : undefined}
    >
      {editable ? (
        <View className="gap-3 rounded-card border border-border bg-bg/60 p-4">
          <View className="flex-row flex-wrap gap-3">
            <View className="min-w-[140px] flex-1">
              <UnitNumberInput
                label="Mạch"
                unit="lần/phút"
                min={30}
                max={220}
                value={hr}
                onChange={setHr}
                placeholder="80"
              />
            </View>
            <View className="min-w-[210px] flex-[1.4] gap-1">
              <Text variant="caption" weight="semibold" tone="muted">
                Huyết áp
              </Text>
              <View className="flex-row items-stretch overflow-hidden rounded-input border border-border bg-surface">
                <TextInput
                  value={sbp}
                  onChangeText={setSbp}
                  placeholder="120"
                  placeholderTextColor={colors.subtle}
                  keyboardType="number-pad"
                  className="min-h-[38px] min-w-0 flex-1 px-2.5 py-2 text-center font-sans text-sm text-text"
                />
                <View className="justify-center border-x border-border bg-surface-2/80 px-2">
                  <Text variant="caption" tone="muted">
                    /
                  </Text>
                </View>
                <TextInput
                  value={dbp}
                  onChangeText={setDbp}
                  placeholder="80"
                  placeholderTextColor={colors.subtle}
                  keyboardType="number-pad"
                  className="min-h-[38px] min-w-0 flex-1 px-2.5 py-2 text-center font-sans text-sm text-text"
                />
                <View className="justify-center border-l border-border bg-surface-2/80 px-2.5">
                  <Text variant="tiny" tone="muted" weight="medium">
                    mmHg
                  </Text>
                </View>
              </View>
            </View>
            <View className="min-w-[130px] flex-1">
              <UnitNumberInput
                label="Nhiệt độ"
                unit="°C"
                decimal
                min={30}
                max={45}
                value={temp}
                onChange={setTemp}
                placeholder="36.8"
              />
            </View>
            <View className="min-w-[130px] flex-1">
              <UnitNumberInput
                label="Nhịp thở"
                unit="lần/phút"
                min={5}
                max={80}
                value={rr}
                onChange={setRr}
                placeholder="18"
              />
            </View>
            <View className="min-w-[115px] flex-1">
              <UnitNumberInput
                label="SpO2"
                unit="%"
                decimal
                min={50}
                max={100}
                value={spo2}
                onChange={setSpo2}
                placeholder="98"
              />
            </View>
          </View>
          <View className="flex-row justify-end">
            <Button
              title="Ghi nhận sinh hiệu"
              size="sm"
              leftIcon={Plus}
              disabled={!hasAnyVital}
              loading={mutations.addVitals.isPending}
              onPress={handleAdd}
            />
          </View>
        </View>
      ) : null}

      {vitalsQuery.isLoading ? (
        <Spinner className="my-4" />
      ) : vitalsQuery.isError ? (
        <ErrorState
          description={getErrorMessage(vitalsQuery.error)}
          onRetry={() => void vitalsQuery.refetch()}
        />
      ) : (
        <WebDataTable
          columns={columns}
          data={rows}
          keyExtractor={(item) => String(item.vital_sign_id)}
          emptyIcon={HeartPulse}
          emptyTitle="Chưa ghi nhận sinh hiệu"
          minTableWidth={560}
        />
      )}
    </CollapsibleSectionCard>
  );
}
