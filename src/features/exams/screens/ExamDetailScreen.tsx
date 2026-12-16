import { useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, HeartPulse, Plus, Stethoscope, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { api, getErrorMessage } from '@/core/api';
import { SelectField, SwitchField, TextField } from '@/shared/form';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ContentModal,
  Divider,
  ErrorState,
  Icon,
  InfoRow,
  Screen,
  SegmentedControl,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { formatDate, formatDateTime } from '@/shared/utils';
import { useQuery } from '@tanstack/react-query';

import {
  useExamDetail,
  useExamLesionDetails,
  useExamMutations,
  useExamVitals,
  useStimulationSession,
} from '../hooks/useExams';

type ExamTab = 'overview' | 'findings' | 'lesions' | 'stimulation';

function FindingsCard({
  isAcute,
  clinicalFindings,
  saving,
  onSave,
}: {
  isAcute: boolean;
  clinicalFindings?: Record<string, unknown> | null;
  saving: boolean;
  onSave: (payload: {
    hasWheals: boolean;
    hasAngioedema: boolean;
    aas7: string;
    skinSymptoms: string;
    respSymptoms: string;
  }) => void;
}) {
  const cf = clinicalFindings && typeof clinicalFindings === 'object' ? clinicalFindings : null;
  const [hasWheals, setHasWheals] = useState(() =>
    cf ? Boolean(isAcute ? cf.has_wheals : cf.currently_has_wheals) : false,
  );
  const [hasAngioedema, setHasAngioedema] = useState(() =>
    !isAcute && cf ? Boolean(cf.currently_has_angioedema) : false,
  );
  const [aas7, setAas7] = useState(() =>
    !isAcute && cf?.aas7_score != null ? String(cf.aas7_score) : '',
  );
  const [skinSymptoms, setSkinSymptoms] = useState(() => {
    if (!cf) return '';
    const raw = isAcute ? cf.skin_symptoms : cf.follow_up_diagnosis;
    return typeof raw === 'string' ? raw : '';
  });
  const [respSymptoms, setRespSymptoms] = useState(() =>
    isAcute && cf && typeof cf.respiratory_symptoms === 'string' ? cf.respiratory_symptoms : '',
  );

  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-2">
        <Icon as={Stethoscope} size={18} color="primary" />
        <Text variant="h3">
          {isAcute ? 'Khám thực thể (Cấp tính)' : 'Khám thực thể (Mạn tính)'}
        </Text>
      </View>
      {cf && (
        <View className="rounded-lg bg-surface-2 p-3">
          <Text variant="caption" tone="muted">
            Đang hiển thị dữ liệu khám thực thể hiện có. Chỉnh sửa bên dưới để cập nhật.
          </Text>
        </View>
      )}
      <SwitchField label="Hiện tại có sẩn phù" value={hasWheals} onChange={setHasWheals} />
      {!isAcute && (
        <>
          <SwitchField
            label="Hiện tại có phù mạch"
            value={hasAngioedema}
            onChange={setHasAngioedema}
          />
          <TextField label="Điểm AAS7" keyboardType="number-pad" value={aas7} onChange={setAas7} />
        </>
      )}
      <TextField
        label={isAcute ? 'Triệu chứng da & niêm mạc' : 'Chẩn đoán tái khám'}
        multiline
        value={skinSymptoms}
        onChange={setSkinSymptoms}
      />
      {isAcute && (
        <TextField
          label="Triệu chứng hô hấp (nếu có)"
          multiline
          value={respSymptoms}
          onChange={setRespSymptoms}
        />
      )}
      <Button
        title="Lưu khám lâm sàng"
        loading={saving}
        onPress={() => onSave({ hasWheals, hasAngioedema, aas7, skinSymptoms, respSymptoms })}
      />
    </Card>
  );
}

export function ExamDetailScreen() {
  const router = useRouter();
  const { examId: paramId } = useLocalSearchParams<{ examId: string }>();
  const examId = /^[1-9]\d*$/.test(paramId ?? '') ? Number(paramId) : 0;

  const [tab, setTab] = useState<ExamTab>('overview');
  const [vitalModal, setVitalModal] = useState(false);
  const [lesionModal, setLesionModal] = useState(false);
  const [stimModal, setStimModal] = useState(false);

  // Vitals form
  const [hr, setHr] = useState('');
  const [sbp, setSbp] = useState('');
  const [dbp, setDbp] = useState('');
  const [temp, setTemp] = useState('');
  const [spo2, setSpo2] = useState('');
  const [rr, setRr] = useState('');

  // Lesion detail form
  const [lesionLocation, setLesionLocation] = useState('');
  const [lesionType, setLesionType] = useState('');
  const [lesionSizeMm, setLesionSizeMm] = useState('');
  const [whealCount, setWhealCount] = useState('');

  // Stimulation test result form
  const [testTypeId, setTestTypeId] = useState<number | null>(null);
  const [stimResult, setStimResult] = useState('');
  const [stimThreshold, setStimThreshold] = useState('');
  const [stimUnit, setStimUnit] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'lesion'; recordType: string; detailId: number; label: string }
    | { kind: 'stim'; resultId: number; label: string }
    | null
  >(null);

  const examQuery = useExamDetail(examId);
  const exam = examQuery.data;
  const recordId = exam?.record_id;
  const vitalsQuery = useExamVitals(examId);
  const lesionDetailsQuery = useExamLesionDetails(examId);
  const stimQuery = useStimulationSession(recordId, examId);
  const testTypesQuery = useQuery({
    queryKey: ['catalogs', 'test-types'],
    queryFn: ({ signal }) =>
      api.get<{ test_type_id: number; test_type_name: string }[]>('/test-types', { signal }),
    staleTime: 60_000,
  });

  const mutations = useExamMutations(examId, recordId);

  if (!examId) {
    return (
      <Screen header={<AppHeader title="Chi tiết lần khám" onBack={() => router.back()} />}>
        <ErrorState description="Mã lần khám không hợp lệ." />
      </Screen>
    );
  }

  if (examQuery.isLoading) {
    return (
      <Screen header={<AppHeader title={`Lần khám #${examId}`} onBack={() => router.back()} />}>
        <Spinner className="mt-10" />
      </Screen>
    );
  }

  if (examQuery.isError || !exam) {
    return (
      <Screen header={<AppHeader title={`Lần khám #${examId}`} onBack={() => router.back()} />}>
        <ErrorState
          description={examQuery.error ? getErrorMessage(examQuery.error) : 'Không tìm thấy lần khám.'}
          onRetry={() => void examQuery.refetch()}
        />
      </Screen>
    );
  }

  const isAcute = exam.record_type === 'CAP';
  const toNum = (v: string) => (v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);

  const handleSaveVitals = () => {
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
          toast.success('Đã ghi nhận sinh hiệu.');
          setVitalModal(false);
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const handleSaveFindings = ({
    hasWheals,
    hasAngioedema,
    aas7,
    skinSymptoms,
    respSymptoms,
  }: {
    hasWheals: boolean;
    hasAngioedema: boolean;
    aas7: string;
    skinSymptoms: string;
    respSymptoms: string;
  }) => {
    const req = isAcute
      ? mutations.upsertAcuteFindings.mutateAsync({
          co_san_phu: hasWheals,
          trieu_chung_da_niem_mac: Boolean(skinSymptoms.trim()),
          trieu_chung_da_ghi_ro: skinSymptoms.trim() || undefined,
          trieu_chung_ho_hap: Boolean(respSymptoms.trim()),
          trieu_chung_ho_hap_ghi_ro: respSymptoms.trim() || undefined,
        })
      : mutations.upsertChronicFindings.mutateAsync({
          hien_tai_co_san_phu: hasWheals,
          hien_tai_co_phu_mach: hasAngioedema,
          diem_aas7: toNum(aas7),
          chan_doan_tai_kham: skinSymptoms.trim() || undefined,
        });
    void req.then(
      () => toast.success('Đã lưu kết quả khám lâm sàng.'),
      (e) => toast.error(getErrorMessage(e)),
    );
  };

  const handleAddLesion = () => {
    if (!lesionLocation.trim()) return;
    mutations.addLesionDetail.mutate(
      {
        vi_tri_ton_thuong: lesionLocation.trim(),
        vi_tri: lesionLocation.trim(),
        loai_ton_thuong: lesionType.trim() || undefined,
        kich_thuoc_mm: toNum(lesionSizeMm),
        wheal_count: toNum(whealCount),
      },
      {
        onSuccess: () => {
          toast.success('Đã thêm chi tiết tổn thương.');
          setLesionModal(false);
          setLesionLocation('');
          setLesionType('');
          setLesionSizeMm('');
          setWhealCount('');
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const handleAddStimResult = () => {
    if (!testTypeId) return;
    mutations.addStimResult.mutate(
      {
        test_type_id: testTypeId,
        result: stimResult.trim() || undefined,
        numeric_threshold: toNum(stimThreshold),
        unit: stimUnit.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Đã thêm kết quả test kích thích.');
          setStimModal(false);
          setStimResult('');
          setStimThreshold('');
          setStimUnit('');
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  return (
    <Screen
      header={
        <AppHeader
          title={`Lần khám #${exam.visit_number ?? exam.exam_id}`}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/exams'))}
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={examQuery.isRefetching}
          onRefresh={() => {
            void examQuery.refetch();
            void vitalsQuery.refetch();
            void lesionDetailsQuery.refetch();
            void stimQuery.refetch();
          }}
        />
      }
    >
      <View className="gap-4 pb-8">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Sinh hiệu' },
            { value: 'findings', label: 'Lâm sàng' },
            { value: 'lesions', label: 'Sẩn phù' },
            { value: 'stimulation', label: 'Kích thích' },
          ]}
        />

        {tab === 'overview' && (
          <View className="gap-4">
            <Card className="gap-1.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="h3">Thông tin lần khám</Text>
                {exam.record_type && (
                  <Badge
                    label={isAcute ? 'Cấp tính' : 'Mạn tính'}
                    tone="info"
                    dot={false}
                  />
                )}
              </View>
              <InfoRow label="Bệnh án" value={`#${exam.record_id}`} />
              {exam.exam_date && <InfoRow label="Ngày khám" value={formatDate(exam.exam_date)} />}
              {exam.clinic?.clinic_name && (
                <InfoRow label="Phòng khám" value={exam.clinic.clinic_name} />
              )}
              {exam.doctor?.full_name && <InfoRow label="Bác sĩ" value={exam.doctor.full_name} />}
              {exam.visit_summary && <InfoRow label="Tóm tắt" value={exam.visit_summary} />}
              {exam.instructions && <InfoRow label="Dặn dò" value={exam.instructions} />}
            </Card>

            <Card className="gap-3">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon as={HeartPulse} size={18} color="primary" />
                  <Text variant="h3">Dấu hiệu sinh tồn</Text>
                </View>
                <Button title="Đo mới" size="sm" leftIcon={Plus} onPress={() => setVitalModal(true)} />
              </View>
              {vitalsQuery.isLoading ? (
                <Spinner />
              ) : (vitalsQuery.data?.length ?? 0) === 0 ? (
                <Text tone="muted">Chưa có chỉ số sinh hiệu.</Text>
              ) : (
                vitalsQuery.data!.map((v, idx) => (
                  <View key={v.vital_sign_id} className="gap-1">
                    {idx > 0 && <Divider className="my-1" />}
                    {v.measured_at && (
                      <Text variant="caption" tone="muted">
                        Đo lúc {formatDateTime(v.measured_at)}
                      </Text>
                    )}
                    <Text>
                      {[
                        v.heart_rate != null ? `Mạch: ${v.heart_rate} l/p` : null,
                        v.systolic_blood_pressure != null
                          ? `HA: ${v.systolic_blood_pressure}/${v.diastolic_blood_pressure ?? '—'} mmHg`
                          : null,
                        v.temperature != null ? `Nhiệt độ: ${v.temperature}°C` : null,
                        v.oxygen_saturation != null ? `SpO2: ${v.oxygen_saturation}%` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Đã ghi nhận'}
                    </Text>
                  </View>
                ))
              )}
            </Card>
          </View>
        )}

        {tab === 'findings' && (
          <FindingsCard
            key={`${exam.exam_id}-${exam.record_type ?? ''}-${JSON.stringify(exam.clinical_findings ?? null)}`}
            isAcute={isAcute}
            clinicalFindings={exam.clinical_findings}
            saving={mutations.upsertAcuteFindings.isPending || mutations.upsertChronicFindings.isPending}
            onSave={handleSaveFindings}
          />
        )}

        {tab === 'lesions' && (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={Activity} size={18} color="primary" />
                <Text variant="h3">Chi tiết sẩn phù theo vị trí</Text>
              </View>
              <Button title="Thêm" size="sm" leftIcon={Plus} onPress={() => setLesionModal(true)} />
            </View>
            {lesionDetailsQuery.isLoading ? (
              <Spinner />
            ) : (lesionDetailsQuery.data?.length ?? 0) === 0 ? (
              <Text tone="muted">Chưa ghi nhận chi tiết sẩn phù nào.</Text>
            ) : (
              lesionDetailsQuery.data!.map((item, idx) => (
                <View key={item.lesion_detail_id} className="gap-1">
                  {idx > 0 && <Divider className="my-1" />}
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="semibold" className="flex-1">
                      {item.location || 'Vị trí chưa rõ'}
                    </Text>
                    <Button
                      title="Xóa"
                      size="sm"
                      variant="danger-soft"
                      leftIcon={Trash2}
                      onPress={() =>
                        setDeleteTarget({
                          kind: 'lesion',
                          recordType: item.record_type || exam.record_type || 'MAN',
                          detailId: item.lesion_detail_id,
                          label: item.location || `vị trí #${item.lesion_detail_id}`,
                        })
                      }
                    />
                  </View>
                  <Text variant="caption" tone="muted">
                    {[
                      item.lesion_type,
                      item.maximum_size_mm != null ? `KT max ${item.maximum_size_mm}mm` : null,
                      item.wheal_count != null ? `Số lượng ${item.wheal_count}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Không có mô tả thêm'}
                  </Text>
                </View>
              ))
            )}
          </Card>
        )}

        {tab === 'stimulation' && (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text variant="h3">Test kích thích</Text>
              <Button title="Thêm kết quả" size="sm" leftIcon={Plus} onPress={() => setStimModal(true)} />
            </View>
            {stimQuery.isLoading ? (
              <Spinner />
            ) : (stimQuery.data?.results?.length ?? 0) === 0 ? (
              <Text tone="muted">Chưa có kết quả test kích thích trong lần khám này.</Text>
            ) : (
              stimQuery.data!.results.map((r, idx) => (
                <View key={r.stimulation_test_result_id} className="gap-1">
                  {idx > 0 && <Divider className="my-1" />}
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="semibold" className="flex-1">
                      {r.test_type_name || r.other_trigger_name || `Test #${r.test_type_id}`}
                    </Text>
                    <Button
                      title="Xóa"
                      size="sm"
                      variant="danger-soft"
                      leftIcon={Trash2}
                      onPress={() =>
                        setDeleteTarget({
                          kind: 'stim',
                          resultId: r.stimulation_test_result_id,
                          label: r.test_type_name || r.other_trigger_name || `test #${r.stimulation_test_result_id}`,
                        })
                      }
                    />
                  </View>
                  <Text variant="caption" tone="muted">
                    {[
                      r.result,
                      r.numeric_threshold != null ? `Ngưỡng: ${r.numeric_threshold} ${r.unit ?? ''}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Đã ghi nhận'}
                  </Text>
                </View>
              ))
            )}
          </Card>
        )}
      </View>

      <ContentModal visible={vitalModal} title="Ghi nhận sinh hiệu" onClose={() => setVitalModal(false)}>
        <View className="gap-3">
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField label="Mạch (l/p)" keyboardType="number-pad" value={hr} onChange={setHr} />
            </View>
            <View className="flex-1">
              <TextField label="Nhiệt độ (°C)" keyboardType="decimal-pad" value={temp} onChange={setTemp} />
            </View>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField label="HA tâm thu" keyboardType="number-pad" value={sbp} onChange={setSbp} />
            </View>
            <View className="flex-1">
              <TextField label="HA tâm trương" keyboardType="number-pad" value={dbp} onChange={setDbp} />
            </View>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField label="Nhịp thở" keyboardType="number-pad" value={rr} onChange={setRr} />
            </View>
            <View className="flex-1">
              <TextField label="SpO2 (%)" keyboardType="decimal-pad" value={spo2} onChange={setSpo2} />
            </View>
          </View>
          <Button title="Lưu sinh hiệu" loading={mutations.addVitals.isPending} onPress={handleSaveVitals} />
        </View>
      </ContentModal>

      <ContentModal visible={lesionModal} title="Thêm chi tiết sẩn phù" onClose={() => setLesionModal(false)}>
        <View className="gap-3">
          <TextField label="Vị trí tổn thương" required value={lesionLocation} onChange={setLesionLocation} />
          <TextField label="Loại tổn thương" value={lesionType} onChange={setLesionType} />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField
                label="Kích thước (mm)"
                keyboardType="decimal-pad"
                value={lesionSizeMm}
                onChange={setLesionSizeMm}
              />
            </View>
            <View className="flex-1">
              <TextField label="Số lượng" keyboardType="number-pad" value={whealCount} onChange={setWhealCount} />
            </View>
          </View>
          <Button
            title="Thêm sẩn phù"
            disabled={!lesionLocation.trim()}
            loading={mutations.addLesionDetail.isPending}
            onPress={handleAddLesion}
          />
        </View>
      </ContentModal>

      <ContentModal visible={stimModal} title="Thêm kết quả test kích thích" onClose={() => setStimModal(false)}>
        <View className="gap-3">
          <SelectField
            label="Loại test kích thích"
            required
            placeholder="Chọn loại test"
            options={(testTypesQuery.data ?? []).map((t) => ({
              value: t.test_type_id,
              label: t.test_type_name,
            }))}
            value={testTypeId}
            onChange={setTestTypeId}
          />
          <TextField label="Kết quả" placeholder="Dương tính / Âm tính" value={stimResult} onChange={setStimResult} />
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField
                label="Ngưỡng số"
                keyboardType="decimal-pad"
                value={stimThreshold}
                onChange={setStimThreshold}
              />
            </View>
            <View className="flex-1">
              <TextField label="Đơn vị" placeholder="°C, mm, g..." value={stimUnit} onChange={setStimUnit} />
            </View>
          </View>
          <Button
            title="Lưu kết quả test"
            disabled={!testTypeId}
            loading={mutations.addStimResult.isPending}
            onPress={handleAddStimResult}
          />
        </View>
      </ContentModal>

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xác nhận xóa?"
        description={
          deleteTarget
            ? `Bạn chắc chắn muốn xóa ${deleteTarget.label}?`
            : ''
        }
        destructive
        loading={mutations.deleteLesionDetail.isPending || mutations.deleteStimResult.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          if (deleteTarget.kind === 'lesion') {
            mutations.deleteLesionDetail.mutate(
              { recordType: deleteTarget.recordType, detailId: deleteTarget.detailId },
              {
                onSuccess: () => {
                  toast.success('Đã xóa chi tiết tổn thương.');
                  setDeleteTarget(null);
                },
                onError: (e) => toast.error(getErrorMessage(e)),
              },
            );
          } else {
            mutations.deleteStimResult.mutate(deleteTarget.resultId, {
              onSuccess: () => {
                toast.success('Đã xóa kết quả test kích thích.');
                setDeleteTarget(null);
              },
              onError: (e) => toast.error(getErrorMessage(e)),
            });
          }
        }}
      />
    </Screen>
  );
}
