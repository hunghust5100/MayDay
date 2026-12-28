import { useLocalSearchParams, useRouter } from 'expo-router';
import { Activity, HeartPulse, Plus, Stethoscope, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { ApiError, getErrorMessage } from '@/core/api';
import { SwitchField, TextField } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ConfirmDialog,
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

import { useVisitAccess } from '../clinical/access';
import { AddLesionSheet, AddStimResultSheet, AddVitalsSheet } from '../components/mobile/ExamSheets';
import { PreVisitReportCard } from '../components/PreVisitReportCard';
import { DoctorExamDetailWebView } from '../components/web/DoctorExamDetailWebView';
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
  const [aas7, setAas7] = useState(() => (!isAcute && cf?.aas7_score != null ? String(cf.aas7_score) : ''));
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
        <Text variant="h3">{isAcute ? 'Khám thực thể (Cấp tính)' : 'Khám thực thể (Mạn tính)'}</Text>
      </View>
      <SwitchField label="Hiện tại có sẩn phù" value={hasWheals} onChange={setHasWheals} />
      {!isAcute ? (
        <>
          <SwitchField label="Hiện tại có phù mạch" value={hasAngioedema} onChange={setHasAngioedema} />
          <TextField label="Điểm AAS7" keyboardType="number-pad" value={aas7} onChange={setAas7} />
        </>
      ) : null}
      <TextField
        label={isAcute ? 'Triệu chứng da & niêm mạc' : 'Chẩn đoán tái khám'}
        multiline
        value={skinSymptoms}
        onChange={setSkinSymptoms}
      />
      {isAcute ? (
        <TextField
          label="Triệu chứng hô hấp (nếu có)"
          multiline
          value={respSymptoms}
          onChange={setRespSymptoms}
        />
      ) : null}
      <Button
        title="Lưu khám lâm sàng"
        loading={saving}
        onPress={() => onSave({ hasWheals, hasAngioedema, aas7, skinSymptoms, respSymptoms })}
      />
    </Card>
  );
}

export function ExamDetailScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { examId: paramId, part } = useLocalSearchParams<{ examId: string; part?: string }>();
  const examId = /^[1-9]\d*$/.test(paramId ?? '') ? Number(paramId) : 0;

  const [tab, setTab] = useState<ExamTab>(
    part === 'stimulation' || part === 'lesions' || part === 'findings' ? part : 'overview',
  );
  const [vitalSheet, setVitalSheet] = useState(false);
  const [lesionSheet, setLesionSheet] = useState(false);
  const [stimSheet, setStimSheet] = useState(false);
  const [days, setDays] = useState(['', '']);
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
  const { editable } = useVisitAccess(recordId);
  const stimQuery = useStimulationSession(
    tab === 'stimulation' && exam?.record_type === 'MAN' ? recordId : undefined,
    examId,
  );
  const missingSession = stimQuery.error instanceof ApiError && stimQuery.error.httpStatus === 404;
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

  if (isDesktopWeb) {
    return (
      <DoctorExamDetailWebView
        exam={exam}
        initialTab={part}
        editable={editable}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/exams'))}
        onNavigateHome={() => router.navigate('/doctor')}
        onNavigateExams={() => router.navigate('/doctor/exams')}
        onOpenConsultation={() =>
          router.push({
            pathname: '/doctor/exams/consultation',
            params: { examId: String(exam.exam_id) },
          })
        }
      />
    );
  }

  const isAcute = exam.record_type === 'CAP';
  const toNum = (v: string) => (v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);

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

  return (
    <Screen
      header={
        <AppHeader
          title={`Lần khám #${exam.visit_number ?? exam.exam_id}`}
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/doctor/exams'))}
          right={
            <Button
              title="Mở khám"
              size="sm"
              variant="soft"
              onPress={() =>
                router.push({
                  pathname: '/doctor/exams/consultation',
                  params: { examId: String(examId) },
                })
              }
            />
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={examQuery.isRefetching}
          onRefresh={() => {
            void examQuery.refetch();
            void vitalsQuery.refetch();
            void lesionDetailsQuery.refetch();
            if (!isAcute && tab === 'stimulation') void stimQuery.refetch();
          }}
        />
      }
    >
      <View className="gap-4 pb-8">
        <SegmentedControl
          wrap
          value={tab}
          onChange={setTab}
          options={[
            { value: 'overview', label: 'Sinh hiệu' },
            { value: 'findings', label: 'Lâm sàng' },
            { value: 'lesions', label: 'Sẩn phù' },
            ...(!isAcute ? [{ value: 'stimulation' as const, label: 'Kích thích' }] : []),
          ]}
        />

        {tab === 'overview' ? (
          <View className="gap-4">
            <Card className="gap-1.5">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="h3">Thông tin lần khám</Text>
                <View className="flex-row items-center gap-1.5">
                  <Badge
                    label={exam.status === 'completed' ? 'Hoàn tất' : 'Đang khám'}
                    tone={exam.status === 'completed' ? 'success' : 'warning'}
                    dot={false}
                  />
                  {exam.record_type ? (
                    <Badge label={isAcute ? 'Cấp tính' : 'Mạn tính'} tone="info" dot={false} />
                  ) : null}
                </View>
              </View>
              <InfoRow label="Bệnh án" value={`#${exam.record_id}`} />
              {exam.exam_date ? <InfoRow label="Ngày khám" value={formatDate(exam.exam_date)} /> : null}
              {exam.follow_up_date ? (
                <InfoRow label="Hẹn tái khám" value={formatDate(exam.follow_up_date)} />
              ) : null}
              {exam.clinic?.clinic_name ? (
                <InfoRow label="Phòng khám" value={exam.clinic.clinic_name} />
              ) : null}
              {exam.doctor?.doctor_name || exam.doctor?.full_name ? (
                <InfoRow label="Bác sĩ" value={exam.doctor.doctor_name || exam.doctor.full_name || ''} />
              ) : null}
              {exam.visit_summary ? (
                <InfoRow label="Tóm tắt" value={exam.visit_summary} layout="stacked" />
              ) : null}
              {exam.instructions ? (
                <InfoRow label="Dặn dò" value={exam.instructions} layout="stacked" />
              ) : null}
            </Card>

            {!isAcute ? <PreVisitReportCard examId={exam.exam_id} /> : null}

            <Card className="gap-3">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-2">
                  <Icon as={HeartPulse} size={18} color="primary" />
                  <Text variant="h3">Dấu hiệu sinh tồn</Text>
                </View>
                <Button
                  disabled={!editable}
                  title="Đo mới"
                  size="sm"
                  leftIcon={Plus}
                  onPress={() => setVitalSheet(true)}
                />
              </View>
              {vitalsQuery.isLoading ? (
                <Spinner />
              ) : (vitalsQuery.data?.length ?? 0) === 0 ? (
                <Text tone="muted">Chưa có chỉ số sinh hiệu.</Text>
              ) : (
                vitalsQuery.data!.map((v, idx) => (
                  <View key={v.vital_sign_id} className="gap-1">
                    {idx > 0 ? <Divider className="my-1" /> : null}
                    {v.measured_at ? (
                      <Text variant="caption" tone="muted">
                        Đo lúc {formatDateTime(v.measured_at)}
                      </Text>
                    ) : null}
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
        ) : null}

        {tab === 'findings' ? (
          !isAcute || !editable ? (
            <Button
              title="Mở giao diện khám chi tiết"
              onPress={() =>
                router.push({ pathname: '/doctor/exams/consultation', params: { examId: String(examId) } })
              }
            />
          ) : (
            <FindingsCard
              key={`${exam.exam_id}-${exam.record_type ?? ''}-${JSON.stringify(exam.clinical_findings ?? null)}`}
              isAcute={isAcute}
              clinicalFindings={exam.clinical_findings}
              saving={mutations.upsertAcuteFindings.isPending || mutations.upsertChronicFindings.isPending}
              onSave={handleSaveFindings}
            />
          )
        ) : null}

        {tab === 'lesions' ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Icon as={Activity} size={18} color="primary" />
                <Text variant="h3">Chi tiết sẩn phù theo vị trí</Text>
              </View>
              <Button
                disabled={!editable}
                title="Thêm"
                size="sm"
                leftIcon={Plus}
                onPress={() => setLesionSheet(true)}
              />
            </View>
            {lesionDetailsQuery.isLoading ? (
              <Spinner />
            ) : (lesionDetailsQuery.data?.length ?? 0) === 0 ? (
              <Text tone="muted">Chưa ghi nhận chi tiết sẩn phù nào.</Text>
            ) : (
              lesionDetailsQuery.data!.map((item, idx) => (
                <View key={item.lesion_detail_id} className="gap-1">
                  {idx > 0 ? <Divider className="my-1" /> : null}
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="semibold" className="flex-1">
                      {item.location || 'Vị trí chưa rõ'}
                    </Text>
                    <Button
                      title="Xóa"
                      size="sm"
                      variant="danger-soft"
                      disabled={!editable}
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
                      item.wheal_characteristic_name,
                      item.lesion_type,
                      item.medication_status,
                      item.size != null ? `KT ${item.size} mm` : null,
                      item.quantity != null ? `SL ${item.quantity}` : null,
                      item.duration != null ? `Tồn tại ${item.duration} giờ` : null,
                      item.maximum_size_mm != null && item.size == null
                        ? `KT max ${item.maximum_size_mm} mm`
                        : null,
                      item.wheal_count != null && item.quantity == null ? `SL ${item.wheal_count}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Không có mô tả thêm'}
                  </Text>
                </View>
              ))
            )}
          </Card>
        ) : null}

        {tab === 'stimulation' ? (
          <Card className="gap-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text variant="h3">Test kích thích</Text>
              {editable && stimQuery.data ? (
                <Button title="Thêm" size="sm" leftIcon={Plus} onPress={() => setStimSheet(true)} />
              ) : null}
            </View>
            {missingSession && editable ? (
              <View className="gap-3">
                <Text variant="caption" tone="muted">
                  Nhập 0 nếu chưa ngừng thuốc.
                </Text>
                {['Kháng histamine', 'Corticosteroid'].map((label, i) => (
                  <TextField
                    key={label}
                    label={label + ' · Số ngày đã ngừng'}
                    keyboardType="number-pad"
                    value={days[i]}
                    onChange={(v) => setDays((prev) => prev.map((d, j) => (i === j ? v : d)))}
                  />
                ))}
                <Button
                  title="Tạo phiên test"
                  loading={mutations.upsertStimSession.isPending}
                  disabled={days.some((d) => !/^\d{1,3}$/.test(d))}
                  onPress={() =>
                    mutations.upsertStimSession.mutate({
                      antihistamine_discontinued: +days[0] > 0,
                      antihistamine_discontinuation_days: +days[0] || undefined,
                      corticosteroid_discontinued: +days[1] > 0,
                      corticosteroid_discontinuation_days: +days[1] || undefined,
                    })
                  }
                />
              </View>
            ) : stimQuery.isError && !missingSession ? (
              <ErrorState
                description={getErrorMessage(stimQuery.error)}
                onRetry={() => void stimQuery.refetch()}
              />
            ) : stimQuery.isLoading ? (
              <Spinner />
            ) : (stimQuery.data?.results?.length ?? 0) === 0 ? (
              <Text tone="muted">Chưa có kết quả test kích thích trong lần khám này.</Text>
            ) : (
              stimQuery.data!.results.map((r, idx) => (
                <View key={r.stimulation_test_result_id} className="gap-1">
                  {idx > 0 ? <Divider className="my-1" /> : null}
                  <View className="flex-row items-center justify-between gap-2">
                    <Text weight="semibold" className="flex-1">
                      {r.test_type_name || r.other_trigger_name || `Test #${r.test_type_id}`}
                    </Text>
                    <Button
                      title="Xóa"
                      size="sm"
                      variant="danger-soft"
                      leftIcon={Trash2}
                      disabled={!editable}
                      onPress={() =>
                        setDeleteTarget({
                          kind: 'stim',
                          resultId: r.stimulation_test_result_id,
                          label:
                            r.test_type_name ||
                            r.other_trigger_name ||
                            `test #${r.stimulation_test_result_id}`,
                        })
                      }
                    />
                  </View>
                  <Text variant="caption" tone="muted">
                    {[
                      r.result === 'Duong tinh'
                        ? 'Dương tính'
                        : r.result === 'Am tinh'
                          ? 'Âm tính'
                          : r.result,
                      r.other_trigger_name,
                      r.itch_nrs_score != null ? 'Ngứa ' + r.itch_nrs_score : null,
                      r.pain_nrs_score != null ? 'Đau ' + r.pain_nrs_score : null,
                      r.burning_nrs_score != null ? 'Rát ' + r.burning_nrs_score : null,
                      r.text_threshold ? `Ngưỡng ${r.text_threshold} ${r.unit ?? ''}`.trim() : null,
                      r.numeric_threshold != null
                        ? `Ngưỡng ${r.numeric_threshold} ${r.unit ?? ''}`.trim()
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Đã ghi nhận'}
                  </Text>
                </View>
              ))
            )}
          </Card>
        ) : null}
      </View>

      <AddVitalsSheet
        visible={vitalSheet}
        examId={examId}
        recordId={recordId}
        onClose={() => setVitalSheet(false)}
      />

      <AddLesionSheet
        visible={lesionSheet}
        examId={examId}
        recordId={recordId}
        isAcute={isAcute}
        onClose={() => setLesionSheet(false)}
      />

      <AddStimResultSheet
        visible={stimSheet}
        examId={examId}
        recordId={recordId}
        onClose={() => setStimSheet(false)}
      />

      <ConfirmDialog
        visible={deleteTarget !== null}
        title="Xác nhận xóa?"
        description={deleteTarget ? `Bạn chắc chắn muốn xóa ${deleteTarget.label}?` : ''}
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
