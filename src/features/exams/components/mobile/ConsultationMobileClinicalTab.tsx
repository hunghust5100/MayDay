import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  HeartPulse,
  Pill,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { ApiError, getErrorMessage } from '@/core/api';
import { catalogsApi } from '@/features/catalogs';
import type { MedicalRecord } from '@/features/medical-records';
import {
  CreatePrescriptionSheet,
  StopInstructionsSheet,
  usePrescriptions,
} from '@/features/prescriptions';
import { DateField, SelectField, TextField } from '@/shared/form';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  InfoRow,
  SegmentedControl,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { formatDate, formatDateTime, parseApiDate, startOfDay, toApiDate } from '@/shared/utils';

import { diagnosisLabels, type Values } from '../../clinical/sections';
import {
  useExamLesionDetails,
  useExamMutations,
  useExamVitals,
  useStimulationSession,
} from '../../hooks/useExams';
import type { ExamItem } from '../../types';
import { PatientDiary } from '../PatientDiary';
import {
  ClinicalCheckChip,
  ClinicalRadioChips,
  ClinicalSeverityPill,
  CollapsibleSectionCard,
  ConditionalSubBox,
  interpretAect,
  interpretDlqi,
  interpretUas7,
  interpretUct,
  LAB_REFERENCE_RANGES,
  ManifestationCards,
  UnitNumberInput,
} from '../web/ClinicalWebPrimitives';
import type { ClinicalStepId, ClinicalStepMeta } from '../web/ConsultationTabClinical';
import { AddLesionSheet, AddStimResultSheet, AddVitalsSheet } from './ExamSheets';

const YN = [
  { value: 'true', label: 'Có' },
  { value: 'false', label: 'Không' },
];
const YNU = [
  { value: 'CO', label: 'Có' },
  { value: 'KHONG', label: 'Không' },
  { value: 'KHONG_RO', label: 'Không rõ' },
];
const LAB_3 = [
  { value: 'Duong tinh', label: 'Dương tính' },
  { value: 'Am tinh', label: 'Âm tính' },
  { value: 'Chua lam', label: 'Chưa làm' },
];
const LAB_2 = [
  { value: 'Duong tinh', label: 'Dương tính' },
  { value: 'Am tinh', label: 'Âm tính' },
];
const ANGIO_DURATIONS = [
  { value: '<1 h', label: 'Dưới 1 giờ' },
  { value: '1-16 hrs', label: '1–16 giờ' },
  { value: '6-12', label: '6–12 giờ' },
  { value: '12-24', label: '12–24 giờ' },
  { value: '24-48', label: '24–48 giờ' },
  { value: '48-72', label: '48–72 giờ' },
  { value: '>72', label: 'Trên 72 giờ' },
  { value: 'khong xuat hien', label: 'Không xuất hiện' },
];
const QUICK_FOLLOWUP_DAYS = [
  { label: '+2 tuần', days: 14 },
  { label: '+4 tuần', days: 28 },
  { label: '+8 tuần', days: 56 },
  { label: '+3 tháng', days: 90 },
] as const;

type RegimenKey = 'without_medication' | 'with_regular_medication' | 'with_irregular_medication';

function addDaysIso(baseDateStr: string | undefined, days: number): string {
  const base = parseApiDate(baseDateStr) ?? new Date();
  return toApiDate(new Date(base.getTime() + days * 86400000));
}

function daysUntilLabel(dateStr?: string): string {
  const target = parseApiDate(dateStr);
  if (!target) return '';
  const diff = Math.round(
    (startOfDay(target).getTime() - startOfDay(new Date()).getTime()) / 86400000,
  );
  if (diff === 0) return 'Hôm nay';
  return diff > 0 ? `Sau ${diff} ngày` : `${Math.abs(diff)} ngày trước`;
}

function labResultShort(v?: string): string {
  if (v === 'Duong tinh') return '(+)';
  if (v === 'Am tinh') return '(−)';
  if (v === 'Chua lam') return 'Chưa làm';
  return '—';
}

export function ConsultationMobileClinicalTab({
  record,
  exam,
  doctorName,
  isChronic,
  editable,
  saving,
  activeStep,
  currentMeta,
  onSelectStep,
  getValues,
  isSectionDirty,
  onChangeField,
  onSaveSection,
  remoteState,
  positiveStimTests,
  hasStopInstructions,
  onRequestAutoSummary,
  onOpenRecordDetail,
}: {
  record: MedicalRecord;
  exam: ExamItem;
  doctorName: string;
  isChronic: boolean;
  editable: boolean;
  saving: boolean;
  activeStep: ClinicalStepId;
  currentMeta: ClinicalStepMeta;
  onSelectStep: (step: ClinicalStepId) => void;
  getValues: (section: string) => Values;
  isSectionDirty: (section: string) => boolean;
  onChangeField: (section: string, key: string, value: string) => void;
  onSaveSection: (section: string) => void;
  remoteState: {
    activity: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => void };
    proms: {
      isLoading: boolean;
      isError: boolean;
      error: unknown;
      refetch: () => void;
      actLegacyScore?: unknown;
    };
    labs: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => void };
  };
  positiveStimTests: readonly string[];
  hasStopInstructions: boolean;
  onRequestAutoSummary: () => void;
  onOpenRecordDetail: () => void;
}) {
  const [regimenTab, setRegimenTab] = useState<RegimenKey>('without_medication');
  const [lesionMedFilter, setLesionMedFilter] = useState<'all' | 'Không dùng thuốc' | 'Có dùng thuốc'>('all');
  const [lesionSheetOpen, setLesionSheetOpen] = useState(false);
  const [vitalsSheetOpen, setVitalsSheetOpen] = useState(false);
  const [stimSheetOpen, setStimSheetOpen] = useState(false);
  const [rxSheetOpen, setRxSheetOpen] = useState(false);
  const [stopTargetRxId, setStopTargetRxId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'lesion'; recordType: string; detailId: number; label: string }
    | { kind: 'stim'; resultId: number; label: string }
    | null
  >(null);
  const [prepDraft, setPrepDraft] = useState<{
    ahDisc?: string;
    ahDays?: string;
    csDisc?: string;
    csDays?: string;
  }>({});

  const examId = exam.exam_id;
  const recordId = record.medical_record_id;
  const mutations = useExamMutations(examId, recordId);

  const lesionsQuery = useExamLesionDetails(activeStep === 's22' || (!isChronic && activeStep === 's4') ? examId : 0);
  const vitalsQuery = useExamVitals(activeStep === 's4' ? examId : 0);
  const stimQuery = useStimulationSession(
    activeStep === 's24' && isChronic ? recordId : undefined,
    examId,
  );
  const testTypesQuery = useQuery({
    queryKey: ['catalogs', 'test-types'],
    queryFn: ({ signal }) => catalogsApi.testTypes(signal),
    enabled: activeStep === 's24' && isChronic,
    staleTime: 60_000,
  });
  const rxQuery = usePrescriptions(activeStep === 's7' ? recordId : null);

  const lesionItems = useMemo(() => lesionsQuery.data ?? [], [lesionsQuery.data]);
  const filteredLesions = useMemo(
    () =>
      lesionMedFilter === 'all'
        ? lesionItems
        : lesionItems.filter((item) => item.medication_status === lesionMedFilter),
    [lesionItems, lesionMedFilter],
  );
  const typeById = useMemo(
    () => new Map((testTypesQuery.data ?? []).map((t) => [t.test_type_id, t])),
    [testTypesQuery.data],
  );

  const visit = getValues('visit');
  const rec = getValues('record');
  const diag = getValues('diagnosis');
  const findings = getValues('findings');
  const activity = getValues('activity');
  const proms = getValues('proms');
  const episodes = getValues('episodes');
  const history = getValues('history');
  const labs = getValues('labs');
  const acuteFindings = getValues('acute_findings');
  const acuteDiag = getValues('acute_diagnosis');
  const allergy = getValues('allergy');
  const infection = getValues('infection');

  const sectionSaveBtn = (section: string, label = 'Lưu') =>
    editable ? (
      <Button
        title={label}
        size="sm"
        variant={isSectionDirty(section) ? 'primary' : 'soft'}
        leftIcon={Save}
        disabled={!isSectionDirty(section) || saving}
        loading={saving}
        onPress={() => onSaveSection(section)}
      />
    ) : undefined;

  const missingSession = stimQuery.error instanceof ApiError && stimQuery.error.httpStatus === 404;
  const stimSession = stimQuery.data;
  const ahDisc =
    prepDraft.ahDisc ??
    (stimSession?.antihistamine_discontinued != null
      ? stimSession.antihistamine_discontinued
        ? 'true'
        : 'false'
      : '');
  const ahDays =
    prepDraft.ahDays ??
    (stimSession?.antihistamine_discontinuation_days != null
      ? String(stimSession.antihistamine_discontinuation_days)
      : '');
  const csDisc =
    prepDraft.csDisc ??
    (stimSession?.corticosteroid_discontinued != null
      ? stimSession.corticosteroid_discontinued
        ? 'true'
        : 'false'
      : '');
  const csDays =
    prepDraft.csDays ??
    (stimSession?.corticosteroid_discontinuation_days != null
      ? String(stimSession.corticosteroid_discontinuation_days)
      : '');

  const saveStimPrep = () => {
    if (!editable) return;
    const ahNum = ahDisc === 'true' ? Number(ahDays) : 0;
    const csNum = csDisc === 'true' ? Number(csDays) : 0;
    if (ahDisc === 'true' && (!/^\d{1,3}$/.test(ahDays) || ahNum < 1)) {
      toast.error('Nhập số ngày ngừng kháng histamine hợp lệ.');
      return;
    }
    if (csDisc === 'true' && (!/^\d{1,3}$/.test(csDays) || csNum < 1)) {
      toast.error('Nhập số ngày ngừng corticoid hợp lệ.');
      return;
    }
    mutations.upsertStimSession.mutate(
      {
        antihistamine_discontinued: ahDisc === 'true',
        antihistamine_discontinuation_days: ahDisc === 'true' ? ahNum : undefined,
        corticosteroid_discontinued: csDisc === 'true',
        corticosteroid_discontinuation_days: csDisc === 'true' ? csNum : undefined,
      },
      {
        onSuccess: () => {
          toast.success('Đã lưu chuẩn bị phiên test.');
          setPrepDraft({});
        },
        onError: (e) => toast.error(getErrorMessage(e)),
      },
    );
  };

  const renderLesionsCard = (sectionNo: string) => (
    <CollapsibleSectionCard
      no={sectionNo}
      title="Chi tiết sẩn phù theo vị trí"
      filled={lesionItems.length > 0 ? lesionItems.length : undefined}
      total={lesionItems.length > 0 ? lesionItems.length : undefined}
      right={
        editable ? (
          <Button
            title="Thêm"
            size="sm"
            leftIcon={Plus}
            onPress={() => setLesionSheetOpen(true)}
          />
        ) : undefined
      }
    >
      {isChronic ? (
        <SegmentedControl
          value={lesionMedFilter}
          onChange={setLesionMedFilter}
          options={[
            { value: 'all', label: `Tất cả (${lesionItems.length})` },
            { value: 'Không dùng thuốc', label: 'Không thuốc' },
            { value: 'Có dùng thuốc', label: 'Dùng thuốc' },
          ]}
        />
      ) : null}

      {lesionsQuery.isLoading ? (
        <Spinner />
      ) : lesionsQuery.isError ? (
        <ErrorState
          description={getErrorMessage(lesionsQuery.error)}
          onRetry={() => void lesionsQuery.refetch()}
        />
      ) : filteredLesions.length === 0 ? (
        <EmptyState icon={Activity} title="Chưa ghi nhận chi tiết sẩn phù" />
      ) : (
        <View className="gap-2.5">
          {filteredLesions.map((item, idx) => (
            <View key={item.lesion_detail_id}>
              {idx > 0 ? <Divider className="mb-2.5" /> : null}
              <View className="flex-row items-start justify-between gap-2">
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text weight="semibold">{item.location || 'Vị trí chưa rõ'}</Text>
                  <Text variant="caption" tone="muted">
                    {[
                      item.wheal_characteristic_name,
                      item.lesion_type,
                      item.medication_status,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Không có mô tả thêm'}
                  </Text>
                  <Text variant="tiny" tone="subtle">
                    {[
                      item.size != null ? `KT ${item.size} mm` : null,
                      item.maximum_size_mm != null && item.size == null
                        ? `Max ${item.maximum_size_mm} mm`
                        : null,
                      item.quantity != null ? `SL ${item.quantity}` : null,
                      item.wheal_count != null && item.quantity == null
                        ? `SL ${item.wheal_count}`
                        : null,
                      item.duration != null ? `${item.duration} giờ` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                {editable ? (
                  <Button
                    title="Xóa"
                    size="sm"
                    variant="danger-soft"
                    leftIcon={Trash2}
                    onPress={() =>
                      setDeleteTarget({
                        kind: 'lesion',
                        recordType: item.record_type || (isChronic ? 'MAN' : 'CAP'),
                        detailId: item.lesion_detail_id,
                        label: item.location || `sẩn phù #${item.lesion_detail_id}`,
                      })
                    }
                  />
                ) : null}
              </View>
            </View>
          ))}
        </View>
      )}
    </CollapsibleSectionCard>
  );

  const renderBody = () => {
    if (currentMeta.skipped) {
      return (
        <Card className="items-center gap-3 py-8">
          <Text variant="h3">Mục này được bỏ qua</Text>
          <Text variant="caption" tone="muted" className="text-center">
            {currentMeta.skipReason || 'Không áp dụng theo biểu hiện đã chọn ở mục 2.1.'}
          </Text>
          <Button title="Về mục 2.1" size="sm" variant="soft" onPress={() => onSelectStep('s21')} />
        </Card>
      );
    }

    switch (activeStep) {
      case 's1':
        return (
          <CollapsibleSectionCard
            no={currentMeta.no}
            title="Phần lưu trữ lần khám"
            right={sectionSaveBtn('visit')}
          >
            <DateField
              label="Ngày khám"
              disabled={!editable}
              value={visit.exam_date || null}
              onChange={(v) => onChangeField('visit', 'exam_date', v)}
            />
            <InfoRow label="Bác sĩ khám" value={doctorName} />
            {exam.clinic?.clinic_name ? (
              <InfoRow label="Phòng khám" value={exam.clinic.clinic_name} />
            ) : null}
            <ClinicalRadioChips
              label="Lưu mẫu huyết thanh"
              disabled={!editable}
              value={visit.serum_sample_collected ?? ''}
              onChange={(v) => onChangeField('visit', 'serum_sample_collected', v)}
              options={YN}
            />
            <ClinicalRadioChips
              label="Trạng thái phiên khám"
              disabled={!editable}
              allowDeselect={false}
              value={visit.status || 'draft'}
              onChange={(v) => onChangeField('visit', 'status', v)}
              options={[
                { value: 'draft', label: 'Đang khám (nháp)' },
                { value: 'completed', label: 'Đã hoàn tất' },
              ]}
            />
          </CollapsibleSectionCard>
        );

      case 's21': {
        const onsetNum = Number(rec.thoi_gian_khoi_phat_tuan);
        const hasOnset = Boolean(rec.thoi_gian_khoi_phat_tuan?.trim()) && Number.isFinite(onsetNum);
        return (
          <View className="gap-3.5">
            <CollapsibleSectionCard
              no="2.1a"
              title="Khởi phát & điều trị trước khám"
              right={sectionSaveBtn('record')}
            >
              <UnitNumberInput
                label="Thời gian từ khởi phát"
                unit="tuần"
                min={0}
                max={9999}
                disabled={!editable}
                value={rec.thoi_gian_khoi_phat_tuan ?? ''}
                onChange={(v) => onChangeField('record', 'thoi_gian_khoi_phat_tuan', v)}
              />
              {hasOnset ? (
                <ClinicalSeverityPill
                  label={onsetNum >= 6 ? '≥ 6 tuần · Hướng mày đay mạn' : '< 6 tuần · Cân nhắc cấp tính'}
                  tone={onsetNum >= 6 ? 'info' : 'warning'}
                />
              ) : null}
              <ClinicalRadioChips
                label="Đã điều trị trước lần khám đầu"
                disabled={!editable}
                value={rec.da_dieu_tri_truoc_kham ?? ''}
                onChange={(v) => onChangeField('record', 'da_dieu_tri_truoc_kham', v)}
                options={YN}
              />
            </CollapsibleSectionCard>

            <CollapsibleSectionCard
              no="2.1b"
              title="Biểu hiện trong quá trình bệnh"
              right={sectionSaveBtn('diagnosis')}
            >
              <ManifestationCards
                value={diag.bieu_hien_qua_trinh_benh ?? ''}
                disabled={!editable}
                onChange={(v) => onChangeField('diagnosis', 'bieu_hien_qua_trinh_benh', v)}
              />
            </CollapsibleSectionCard>
          </View>
        );
      }

      case 's22': {
        const hVal = activity[`hss7_wheal_${regimenTab}`] ?? '';
        const iVal = activity[`iss7_itch_${regimenTab}`] ?? '';
        const hNum = /^\d+$/.test(hVal) && Number(hVal) <= 21 ? Number(hVal) : null;
        const iNum = /^\d+$/.test(iVal) && Number(iVal) <= 21 ? Number(iVal) : null;
        const sumUas = hNum != null && iNum != null ? hNum + iNum : null;
        const uasInterp = interpretUas7(sumUas);

        return (
          <View className="gap-3.5">
            <CollapsibleSectionCard
              no="2.2a"
              title="Mức độ hoạt động bệnh (UAS7)"
              right={sectionSaveBtn('activity')}
            >
              <PatientDiary patientId={record.patient_id} recordId={recordId} />
              {remoteState.activity.isLoading ? (
                <Spinner />
              ) : remoteState.activity.isError ? (
                <ErrorState
                  description={getErrorMessage(remoteState.activity.error)}
                  onRetry={remoteState.activity.refetch}
                />
              ) : (
                <View className="gap-3">
                  <ClinicalRadioChips
                    label="Đủ dữ liệu nhật ký 7 ngày"
                    disabled={!editable}
                    value={activity.has_seven_days_data ?? ''}
                    onChange={(v) => onChangeField('activity', 'has_seven_days_data', v)}
                    options={YN}
                  />

                  <SegmentedControl
                    value={regimenTab}
                    onChange={setRegimenTab}
                    options={[
                      { value: 'without_medication', label: 'Không thuốc' },
                      { value: 'with_regular_medication', label: 'Dùng đều' },
                      { value: 'with_irregular_medication', label: 'Không đều' },
                    ]}
                  />

                  <View className="flex-row gap-2.5">
                    <View className="min-w-0 flex-1">
                      <UnitNumberInput
                        label="HSS7 (Sẩn phù)"
                        unit="/21"
                        min={0}
                        max={21}
                        disabled={!editable}
                        value={hVal}
                        onChange={(v) => onChangeField('activity', `hss7_wheal_${regimenTab}`, v)}
                      />
                    </View>
                    <View className="min-w-0 flex-1">
                      <UnitNumberInput
                        label="ISS7 (Ngứa)"
                        unit="/21"
                        min={0}
                        max={21}
                        disabled={!editable}
                        value={iVal}
                        onChange={(v) => onChangeField('activity', `iss7_itch_${regimenTab}`, v)}
                      />
                    </View>
                  </View>

                  <View className="flex-row items-center justify-between rounded-input border border-border bg-bg px-3 py-2.5">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Tổng UAS7
                    </Text>
                    <View className="flex-row items-center gap-2">
                      <Text weight="bold">
                        {sumUas != null ? `${sumUas} / 42` : '—'}
                      </Text>
                      {uasInterp ? (
                        <ClinicalSeverityPill label={uasInterp.label} tone={uasInterp.tone} />
                      ) : null}
                    </View>
                  </View>

                  <TextField
                    label="Ghi chú đánh giá hoạt động bệnh"
                    multiline
                    disabled={!editable}
                    value={activity.notes ?? ''}
                    onChange={(v) => onChangeField('activity', 'notes', v)}
                  />
                </View>
              )}
            </CollapsibleSectionCard>

            <CollapsibleSectionCard
              no="2.2b"
              title="Đặc điểm xuất hiện sẩn phù"
              right={sectionSaveBtn('findings')}
            >
              <ClinicalRadioChips
                label="Hiện tại có sẩn phù"
                disabled={!editable}
                value={findings.hien_tai_co_san_phu ?? ''}
                onChange={(v) => onChangeField('findings', 'hien_tai_co_san_phu', v)}
                options={YN}
              />
              <View className="flex-row flex-wrap gap-2">
                <ClinicalCheckChip
                  label="Tự phát chiếm ưu thế"
                  disabled={!editable}
                  checked={findings.uu_the_ngau_nhien === 'true'}
                  onChange={(c) => onChangeField('findings', 'uu_the_ngau_nhien', c ? 'true' : 'false')}
                />
                <ClinicalCheckChip
                  label="Cảm ứng chiếm ưu thế"
                  disabled={!editable}
                  checked={findings.inducible_urticaria_predominant === 'true'}
                  onChange={(c) =>
                    onChangeField('findings', 'inducible_urticaria_predominant', c ? 'true' : 'false')
                  }
                />
                <ClinicalCheckChip
                  label="Hai thể tương đương"
                  disabled={!editable}
                  checked={findings.equivalent_urticaria_pattern === 'true'}
                  onChange={(c) =>
                    onChangeField('findings', 'equivalent_urticaria_pattern', c ? 'true' : 'false')
                  }
                />
                <ClinicalCheckChip
                  label="Chưa xác định"
                  disabled={!editable}
                  checked={findings.urticaria_pattern_unknown === 'true'}
                  onChange={(c) =>
                    onChangeField('findings', 'urticaria_pattern_unknown', c ? 'true' : 'false')
                  }
                />
              </View>
              {findings.uu_the_ngau_nhien === 'true' ? (
                <UnitNumberInput
                  label="Thời gian thể tự phát"
                  unit="tuần"
                  decimal
                  min={0}
                  max={9999}
                  disabled={!editable}
                  value={findings.spontaneous_urticaria_duration_weeks ?? ''}
                  onChange={(v) => onChangeField('findings', 'spontaneous_urticaria_duration_weeks', v)}
                />
              ) : null}
              {findings.inducible_urticaria_predominant === 'true' ? (
                <UnitNumberInput
                  label="Thời gian thể cảm ứng"
                  unit="tuần"
                  decimal
                  min={0}
                  max={9999}
                  disabled={!editable}
                  value={findings.inducible_urticaria_duration_weeks ?? ''}
                  onChange={(v) => onChangeField('findings', 'inducible_urticaria_duration_weeks', v)}
                />
              ) : null}
              <TextField
                label="Hoàn cảnh xuất hiện"
                multiline
                disabled={!editable}
                value={findings.wheal_occurrence_context ?? ''}
                onChange={(v) => onChangeField('findings', 'wheal_occurrence_context', v)}
              />
              <TextField
                label="Vị trí thường gặp"
                multiline
                disabled={!editable}
                value={findings.wheal_locations ?? ''}
                onChange={(v) => onChangeField('findings', 'wheal_locations', v)}
              />
              <TextField
                label="Yếu tố làm nặng"
                multiline
                disabled={!editable}
                value={findings.wheal_exacerbating_factors ?? ''}
                onChange={(v) => onChangeField('findings', 'wheal_exacerbating_factors', v)}
              />
            </CollapsibleSectionCard>

            {renderLesionsCard('2.2c')}
          </View>
        );
      }

      case 's23': {
        const hasAngio =
          findings.trong_dot_co_phu_mach === 'true' || findings.hien_tai_co_phu_mach === 'true';
        const laryngeal = findings.phu_vi_tri_thanh_quan === 'true';
        const angioSites: [string, string][] = [
          ['phu_vi_tri_mat', 'Mi mắt'],
          ['phu_vi_tri_moi', 'Môi'],
          ['phu_vi_tri_luoi', 'Lưỡi'],
          ['phu_vi_tri_thanh_quan', 'Thanh quản'],
          ['other_facial_swelling', 'Vùng mặt khác'],
          ['hand_swelling', 'Bàn tay'],
          ['foot_swelling', 'Bàn chân'],
          ['phu_vi_tri_bo_phan_sinh_duc', 'Sinh dục'],
          ['phu_vi_tri_khac', 'Vị trí khác'],
        ];

        return (
          <CollapsibleSectionCard
            no="2.3"
            title="Đánh giá phù mạch & AAS7"
            right={sectionSaveBtn('findings')}
          >
            <ClinicalRadioChips
              label="Phù mạch trong đợt bệnh"
              disabled={!editable}
              value={findings.trong_dot_co_phu_mach ?? ''}
              onChange={(v) => onChangeField('findings', 'trong_dot_co_phu_mach', v)}
              options={YN}
            />
            <ClinicalRadioChips
              label="Hiện tại có phù mạch"
              disabled={!editable}
              value={findings.hien_tai_co_phu_mach ?? ''}
              onChange={(v) => onChangeField('findings', 'hien_tai_co_phu_mach', v)}
              options={YN}
            />

            {hasAngio ? (
              <ConditionalSubBox>
                {laryngeal ? (
                  <View className="flex-row items-start gap-2 rounded-input border border-danger/40 bg-danger-soft px-3 py-2.5">
                    <Icon as={AlertTriangle} size={16} color="danger" />
                    <Text variant="caption" weight="semibold" tone="danger" className="min-w-0 flex-1">
                      Cảnh báo phù thanh quản — Cần đánh giá nguy cơ đường thở và xử trí khẩn cấp!
                    </Text>
                  </View>
                ) : null}

                <View className="gap-1.5">
                  <Text variant="caption" weight="semibold" tone="muted">
                    Vị trí phù mạch
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {angioSites.map(([key, label]) => (
                      <ClinicalCheckChip
                        key={key}
                        compact
                        label={label}
                        disabled={!editable}
                        checked={findings[key] === 'true'}
                        onChange={(c) => onChangeField('findings', key, c ? 'true' : 'false')}
                      />
                    ))}
                  </View>
                </View>

                {findings.phu_vi_tri_khac === 'true' ? (
                  <TextField
                    label="Ghi rõ vị trí phù khác"
                    required
                    disabled={!editable}
                    value={findings.phu_vi_tri_khac_ghi_ro ?? ''}
                    onChange={(v) => onChangeField('findings', 'phu_vi_tri_khac_ghi_ro', v)}
                  />
                ) : null}

                <View className="flex-row gap-2.5">
                  <View className="min-w-0 flex-1">
                    <UnitNumberInput
                      label="Điểm AAS7"
                      unit="/105"
                      min={0}
                      max={105}
                      disabled={!editable}
                      value={findings.diem_aas7 ?? ''}
                      onChange={(v) => onChangeField('findings', 'diem_aas7', v)}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <UnitNumberInput
                      label="Số đợt phù mạch"
                      min={0}
                      max={9999}
                      disabled={!editable}
                      value={findings.angioedema_episode_count ?? ''}
                      onChange={(v) => onChangeField('findings', 'angioedema_episode_count', v)}
                    />
                  </View>
                </View>

                <UnitNumberInput
                  label="Số lần nhập viện vì phù mạch"
                  min={0}
                  max={9999}
                  disabled={!editable}
                  value={findings.severe_angioedema_hospitalization_count ?? ''}
                  onChange={(v) =>
                    onChangeField('findings', 'severe_angioedema_hospitalization_count', v)
                  }
                />

                <ClinicalRadioChips
                  label="Có phù mạch trong tuần qua"
                  compact
                  disabled={!editable}
                  value={findings.angioedema_within_last_week ?? ''}
                  onChange={(v) => onChangeField('findings', 'angioedema_within_last_week', v)}
                  options={YN}
                />

                <SelectField
                  label="Thời gian phù khi không dùng thuốc"
                  disabled={!editable}
                  value={findings.thoi_gian_ton_tai_phu_mach || null}
                  onChange={(v) => onChangeField('findings', 'thoi_gian_ton_tai_phu_mach', v)}
                  options={ANGIO_DURATIONS}
                />
                <SelectField
                  label="Thời gian phù khi dùng thuốc"
                  disabled={!editable}
                  value={findings.angioedema_duration_with_medication || null}
                  onChange={(v) => onChangeField('findings', 'angioedema_duration_with_medication', v)}
                  options={ANGIO_DURATIONS}
                />
                <TextField
                  label="Hoàn cảnh xuất hiện phù mạch"
                  multiline
                  disabled={!editable}
                  value={findings.angioedema_occurrence_context ?? ''}
                  onChange={(v) => onChangeField('findings', 'angioedema_occurrence_context', v)}
                />
              </ConditionalSubBox>
            ) : null}
          </CollapsibleSectionCard>
        );
      }

      case 's24': {
        const stimResults = stimSession?.results ?? [];
        return (
          <View className="gap-3.5">
            <CollapsibleSectionCard
              no="2.4a"
              title="Chuẩn bị trước test kích thích"
              right={
                editable ? (
                  <Button
                    title={missingSession ? 'Tạo phiên' : 'Lưu'}
                    size="sm"
                    variant="soft"
                    leftIcon={Save}
                    loading={mutations.upsertStimSession.isPending}
                    onPress={saveStimPrep}
                  />
                ) : undefined
              }
            >
              {stimQuery.isLoading ? (
                <Spinner />
              ) : stimQuery.isError && !missingSession ? (
                <ErrorState
                  description={getErrorMessage(stimQuery.error)}
                  onRetry={() => void stimQuery.refetch()}
                />
              ) : (
                <View className="gap-3">
                  <ClinicalRadioChips
                    label="Ngừng kháng histamine trước test"
                    disabled={!editable}
                    value={ahDisc}
                    onChange={(v) => setPrepDraft((prev) => ({ ...prev, ahDisc: v }))}
                    options={YN}
                  />
                  {ahDisc === 'true' ? (
                    <ConditionalSubBox>
                      <UnitNumberInput
                        label="Số ngày đã ngừng"
                        unit="ngày"
                        min={1}
                        max={365}
                        disabled={!editable}
                        value={ahDays}
                        onChange={(v) => setPrepDraft((prev) => ({ ...prev, ahDays: v }))}
                      />
                    </ConditionalSubBox>
                  ) : null}

                  <ClinicalRadioChips
                    label="Ngừng corticoid trước test"
                    disabled={!editable}
                    value={csDisc}
                    onChange={(v) => setPrepDraft((prev) => ({ ...prev, csDisc: v }))}
                    options={YN}
                  />
                  {csDisc === 'true' ? (
                    <ConditionalSubBox>
                      <UnitNumberInput
                        label="Số ngày đã ngừng"
                        unit="ngày"
                        min={1}
                        max={365}
                        disabled={!editable}
                        value={csDays}
                        onChange={(v) => setPrepDraft((prev) => ({ ...prev, csDays: v }))}
                      />
                    </ConditionalSubBox>
                  ) : null}
                </View>
              )}
            </CollapsibleSectionCard>

            <CollapsibleSectionCard
              no="2.4b"
              title="Kết quả test kích thích CIndU"
              filled={stimResults.length > 0 ? stimResults.length : undefined}
              total={stimResults.length > 0 ? stimResults.length : undefined}
              right={
                editable && stimSession ? (
                  <Button
                    title="Thêm"
                    size="sm"
                    leftIcon={Plus}
                    onPress={() => setStimSheetOpen(true)}
                  />
                ) : undefined
              }
            >
              {missingSession ? (
                <EmptyState
                  icon={FlaskConical}
                  title="Chưa tạo phiên test kích thích"
                  description="Lưu thông tin ngừng thuốc ở mục 2.4a để bắt đầu thêm kết quả test."
                />
              ) : stimQuery.isLoading ? (
                <Spinner />
              ) : stimResults.length === 0 ? (
                <EmptyState icon={FlaskConical} title="Chưa có kết quả test" />
              ) : (
                <View className="gap-2.5">
                  {stimResults.map((r, idx) => {
                    const meta = typeById.get(r.test_type_id);
                    const isPos = r.result === 'Duong tinh';
                    return (
                      <View key={r.stimulation_test_result_id}>
                        {idx > 0 ? <Divider className="mb-2.5" /> : null}
                        <View className="flex-row items-start justify-between gap-2">
                          <View className="min-w-0 flex-1 gap-1">
                            <View className="flex-row flex-wrap items-center gap-1.5">
                              <Text weight="semibold">
                                {r.test_type_name || r.other_trigger_name || `Test #${r.test_type_id}`}
                              </Text>
                              <ClinicalSeverityPill
                                label={isPos ? 'Dương tính (+)' : 'Âm tính (−)'}
                                tone={isPos ? 'danger' : 'success'}
                              />
                            </View>
                            {meta?.procedure_method ? (
                              <Text variant="tiny" tone="muted">
                                {meta.procedure_method}
                                {meta.standard_duration ? ` · ${meta.standard_duration}` : ''}
                              </Text>
                            ) : null}
                            <Text variant="caption" tone="muted">
                              {[
                                r.other_trigger_name ? `Tác nhân: ${r.other_trigger_name}` : null,
                                r.numeric_threshold != null
                                  ? `Ngưỡng: ${r.numeric_threshold} ${r.unit ?? ''}`.trim()
                                  : r.text_threshold
                                    ? `Ngưỡng: ${r.text_threshold} ${r.unit ?? ''}`.trim()
                                    : null,
                                r.itch_nrs_score != null ? `Ngứa ${r.itch_nrs_score}` : null,
                                r.pain_nrs_score != null ? `Đau ${r.pain_nrs_score}` : null,
                                r.burning_nrs_score != null ? `Rát ${r.burning_nrs_score}` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                          </View>
                          {editable ? (
                            <Button
                              title="Xóa"
                              size="sm"
                              variant="danger-soft"
                              leftIcon={Trash2}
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
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </CollapsibleSectionCard>
          </View>
        );
      }

      case 's25': {
        const uctVal = proms.uct_score ? Number(proms.uct_score) : null;
        const aectVal = proms.aect_score ? Number(proms.aect_score) : null;
        const dlqiVal = proms.dlqi_score ? Number(proms.dlqi_score) : null;
        const uctInterp = interpretUct(uctVal);
        const aectInterp = interpretAect(aectVal);
        const dlqiInterp = interpretDlqi(dlqiVal);

        return (
          <CollapsibleSectionCard
            no="2.5"
            title="Điểm thang đo (PROMs)"
            right={sectionSaveBtn('proms')}
          >
            {remoteState.proms.isLoading ? (
              <Spinner />
            ) : remoteState.proms.isError ? (
              <ErrorState
                description={getErrorMessage(remoteState.proms.error)}
                onRetry={remoteState.proms.refetch}
              />
            ) : (
              <View className="gap-3.5">
                {remoteState.proms.actLegacyScore != null ? (
                  <InfoRow label="ACT (lịch sử)" value={String(remoteState.proms.actLegacyScore)} />
                ) : null}
                <View className="flex-row gap-2.5">
                  <View className="min-w-0 flex-1 gap-1.5">
                    <UnitNumberInput
                      label="UCT"
                      unit="/16"
                      min={0}
                      max={16}
                      disabled={!editable}
                      value={proms.uct_score ?? ''}
                      onChange={(v) => onChangeField('proms', 'uct_score', v)}
                    />
                    {uctInterp ? <ClinicalSeverityPill label={uctInterp.label} tone={uctInterp.tone} /> : null}
                  </View>
                  <View className="min-w-0 flex-1 gap-1.5">
                    <UnitNumberInput
                      label="AECT"
                      unit="/16"
                      min={0}
                      max={16}
                      disabled={!editable}
                      value={proms.aect_score ?? ''}
                      onChange={(v) => onChangeField('proms', 'aect_score', v)}
                    />
                    {aectInterp ? (
                      <ClinicalSeverityPill label={aectInterp.label} tone={aectInterp.tone} />
                    ) : null}
                  </View>
                </View>

                <View className="flex-row gap-2.5">
                  <View className="min-w-0 flex-1 gap-1.5">
                    <UnitNumberInput
                      label="DLQI"
                      unit="/30"
                      min={0}
                      max={30}
                      disabled={!editable}
                      value={proms.dlqi_score ?? ''}
                      onChange={(v) => onChangeField('proms', 'dlqi_score', v)}
                    />
                    {dlqiInterp ? (
                      <ClinicalSeverityPill label={dlqiInterp.label} tone={dlqiInterp.tone} />
                    ) : null}
                  </View>
                  <View className="min-w-0 flex-1">
                    <UnitNumberInput
                      label="CU-Q2oL"
                      decimal
                      min={0}
                      max={999.99}
                      disabled={!editable}
                      value={proms.cu_q2ol_score ?? ''}
                      onChange={(v) => onChangeField('proms', 'cu_q2ol_score', v)}
                    />
                  </View>
                </View>
              </View>
            )}
          </CollapsibleSectionCard>
        );
      }

      case 's3': {
        const selfBoolItems: [string, string, string][] = [
          ['tien_su_tuyen_giap', 'Bệnh tuyến giáp', 'tien_su_tuyen_giap_ghi_ro'],
          ['tien_su_tu_mien', 'Bệnh tự miễn', 'tien_su_tu_mien_ghi_ro'],
          ['tien_su_phan_ve', 'Phản vệ', 'tien_su_phan_ve_ghi_ro'],
          ['tien_su_viem_nhiem_man', 'Viêm nhiễm mạn', 'tien_su_viem_nhiem_man_ghi_ro'],
          ['tien_su_benh_khac', 'Bệnh khác', 'tien_su_benh_khac_ghi_ro'],
        ];

        return (
          <View className="gap-3.5">
            {isChronic ? (
              <CollapsibleSectionCard
                no="3.1"
                title="Các đợt bệnh trước"
                right={sectionSaveBtn('episodes')}
              >
                <ClinicalRadioChips
                  label="Đã từng có đợt tương tự trước đây"
                  disabled={!editable}
                  value={episodes.had_similar_previous_episodes ?? ''}
                  onChange={(v) => onChangeField('episodes', 'had_similar_previous_episodes', v)}
                  options={YN}
                />
                {episodes.had_similar_previous_episodes === 'true' ? (
                  <ConditionalSubBox>
                    <View className="flex-row gap-2.5">
                      <View className="min-w-0 flex-1">
                        <UnitNumberInput
                          label="Tuổi khởi phát"
                          unit="tuổi"
                          min={0}
                          max={130}
                          disabled={!editable}
                          value={episodes.age_at_onset ?? ''}
                          onChange={(v) => onChangeField('episodes', 'age_at_onset', v)}
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <UnitNumberInput
                          label="Số đợt trước"
                          min={0}
                          max={9999}
                          disabled={!editable}
                          value={episodes.previous_episode_count ?? ''}
                          onChange={(v) => onChangeField('episodes', 'previous_episode_count', v)}
                        />
                      </View>
                    </View>

                    <ClinicalRadioChips
                      label="Kiểu diễn tiến"
                      compact
                      disabled={!editable}
                      value={episodes.episode_course ?? ''}
                      onChange={(v) => onChangeField('episodes', 'episode_course', v)}
                      options={[
                        { value: 'Liên tục', label: 'Liên tục' },
                        { value: 'Từng đợt', label: 'Từng đợt' },
                        { value: 'Không rõ', label: 'Không rõ' },
                      ]}
                    />

                    <View className="flex-row flex-wrap gap-2">
                      <ClinicalCheckChip
                        compact
                        label="Sẩn phù"
                        disabled={!editable}
                        checked={episodes.wheal_manifestation === 'true'}
                        onChange={(c) =>
                          onChangeField('episodes', 'wheal_manifestation', c ? 'true' : 'false')
                        }
                      />
                      <ClinicalCheckChip
                        compact
                        label="Phù mạch"
                        disabled={!editable}
                        checked={episodes.angioedema_manifestation === 'true'}
                        onChange={(c) =>
                          onChangeField('episodes', 'angioedema_manifestation', c ? 'true' : 'false')
                        }
                      />
                    </View>

                    <ClinicalRadioChips
                      label="Đã từng cấp cứu / nhập viện"
                      compact
                      disabled={!editable}
                      value={episodes.previous_hospitalization ?? ''}
                      onChange={(v) => onChangeField('episodes', 'previous_hospitalization', v)}
                      options={[
                        { value: 'Có', label: 'Có' },
                        { value: 'Không', label: 'Không' },
                        { value: 'Không rõ', label: 'Không rõ' },
                      ]}
                    />
                    {episodes.previous_hospitalization === 'Có' ? (
                      <UnitNumberInput
                        label="Số lần nhập viện"
                        min={1}
                        max={9999}
                        disabled={!editable}
                        value={episodes.hospitalization_count ?? ''}
                        onChange={(v) => onChangeField('episodes', 'hospitalization_count', v)}
                      />
                    ) : null}

                    <TextField
                      label="Diễn biến các đợt trước"
                      multiline
                      disabled={!editable}
                      value={episodes.previous_episode_course ?? ''}
                      onChange={(v) => onChangeField('episodes', 'previous_episode_course', v)}
                    />
                  </ConditionalSubBox>
                ) : null}
              </CollapsibleSectionCard>
            ) : (
              <>
                <CollapsibleSectionCard
                  no="2.1"
                  title="Bối cảnh dị ứng"
                  right={sectionSaveBtn('allergy')}
                >
                  <TextField
                    label="Thức ăn nghi ngờ"
                    multiline
                    disabled={!editable}
                    value={allergy.suspected_food ?? ''}
                    onChange={(v) => onChangeField('allergy', 'suspected_food', v)}
                  />
                  <TextField
                    label="Thuốc nghi ngờ"
                    multiline
                    disabled={!editable}
                    value={allergy.suspected_medication ?? ''}
                    onChange={(v) => onChangeField('allergy', 'suspected_medication', v)}
                  />
                  <TextField
                    label="Côn trùng nghi ngờ"
                    disabled={!editable}
                    value={allergy.suspected_insect ?? ''}
                    onChange={(v) => onChangeField('allergy', 'suspected_insect', v)}
                  />
                  <TextField
                    label="Yếu tố nghi ngờ khác"
                    multiline
                    disabled={!editable}
                    value={allergy.other_suspected_trigger ?? ''}
                    onChange={(v) => onChangeField('allergy', 'other_suspected_trigger', v)}
                  />
                </CollapsibleSectionCard>

                <CollapsibleSectionCard
                  no="2.2"
                  title="Tình trạng nhiễm trùng"
                  right={sectionSaveBtn('infection')}
                >
                  <View className="flex-row flex-wrap gap-2">
                    {(
                      [
                        ['cough', 'Ho'],
                        ['sore_throat', 'Đau họng'],
                        ['sneezing', 'Hắt hơi'],
                        ['runny_nose', 'Chảy nước mũi'],
                        ['painful_urination', 'Tiểu buốt'],
                        ['burning_urination', 'Tiểu rắt'],
                        ['acne', 'Mụn nhọt'],
                        ['skin_abscess', 'Áp xe da'],
                      ] as const
                    ).map(([k, label]) => (
                      <ClinicalCheckChip
                        key={k}
                        compact
                        label={label}
                        disabled={!editable}
                        checked={infection[k] === 'true'}
                        onChange={(c) => onChangeField('infection', k, c ? 'true' : 'false')}
                      />
                    ))}
                  </View>
                  <UnitNumberInput
                    label="Thời gian triệu chứng hô hấp"
                    unit="ngày"
                    decimal
                    min={0}
                    max={999}
                    disabled={!editable}
                    value={infection.respiratory_symptom_duration ?? ''}
                    onChange={(v) => onChangeField('infection', 'respiratory_symptom_duration', v)}
                  />
                  <TextField
                    label="Chi tiết nhiễm trùng khác"
                    multiline
                    disabled={!editable}
                    value={infection.other_infection_details ?? ''}
                    onChange={(v) => onChangeField('infection', 'other_infection_details', v)}
                  />
                </CollapsibleSectionCard>
              </>
            )}

            <CollapsibleSectionCard
              no={isChronic ? '3.2' : '2.3'}
              title="Tiền sử bản thân"
              right={sectionSaveBtn('history')}
            >
              <ClinicalRadioChips
                label="Tiền sử cơ địa"
                disabled={!editable}
                value={history.tien_su_co_dia ?? ''}
                onChange={(v) => onChangeField('history', 'tien_su_co_dia', v)}
                options={YNU}
              />
              {history.tien_su_co_dia === 'CO' ? (
                <ConditionalSubBox>
                  <View className="flex-row flex-wrap gap-2">
                    {(
                      [
                        ['co_dia_viem_da_co_dia', 'Viêm da cơ địa'],
                        ['co_dia_hen', 'Hen phế quản'],
                        ['co_dia_viem_mui_di_ung', 'Viêm mũi dị ứng'],
                        ['co_dia_khac', 'Cơ địa khác'],
                      ] as const
                    ).map(([k, label]) => (
                      <ClinicalCheckChip
                        key={k}
                        compact
                        label={label}
                        disabled={!editable}
                        checked={history[k] === 'true'}
                        onChange={(c) => onChangeField('history', k, c ? 'true' : 'false')}
                      />
                    ))}
                  </View>
                  {history.co_dia_khac === 'true' ? (
                    <TextField
                      label="Ghi rõ cơ địa khác"
                      required
                      disabled={!editable}
                      value={history.co_dia_khac_ghi_ro ?? ''}
                      onChange={(v) => onChangeField('history', 'co_dia_khac_ghi_ro', v)}
                    />
                  ) : null}
                </ConditionalSubBox>
              ) : null}

              <ClinicalRadioChips
                label="Tiền sử dị ứng"
                disabled={!editable}
                value={history.tien_su_di_ung ?? ''}
                onChange={(v) => onChangeField('history', 'tien_su_di_ung', v)}
                options={YNU}
              />
              {history.tien_su_di_ung === 'CO' ? (
                <ConditionalSubBox>
                  {(
                    [
                      ['di_ung_thuoc', 'Dị ứng thuốc', 'di_ung_thuoc_ghi_ro'],
                      ['di_ung_thuc_an', 'Dị ứng thức ăn', 'di_ung_thuc_an_ghi_ro'],
                      ['di_ung_di_nguyen_khac', 'Dị nguyên khác', 'di_ung_di_nguyen_khac_ghi_ro'],
                    ] as const
                  ).map(([k, label, detailKey]) => (
                    <View key={k} className="gap-2">
                      <ClinicalCheckChip
                        compact
                        label={label}
                        disabled={!editable}
                        checked={history[k] === 'true'}
                        onChange={(c) => onChangeField('history', k, c ? 'true' : 'false')}
                      />
                      {history[k] === 'true' ? (
                        <TextField
                          label={`Ghi rõ ${label.toLowerCase()}`}
                          required
                          disabled={!editable}
                          value={history[detailKey] ?? ''}
                          onChange={(v) => onChangeField('history', detailKey, v)}
                        />
                      ) : null}
                    </View>
                  ))}
                </ConditionalSubBox>
              ) : null}

              <Divider />

              <View className="gap-2.5">
                {selfBoolItems.map(([k, label, detailKey]) => (
                  <View key={k} className="gap-2">
                    <ClinicalCheckChip
                      label={label}
                      disabled={!editable}
                      checked={history[k] === 'true'}
                      onChange={(c) => onChangeField('history', k, c ? 'true' : 'false')}
                    />
                    {history[k] === 'true' ? (
                      <TextField
                        label={`Ghi rõ ${label.toLowerCase()}`}
                        required
                        disabled={!editable}
                        value={history[detailKey] ?? ''}
                        onChange={(v) => onChangeField('history', detailKey, v)}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            </CollapsibleSectionCard>

            <CollapsibleSectionCard
              no={isChronic ? '3.3' : '2.4'}
              title="Tiền sử gia đình"
              right={sectionSaveBtn('record')}
            >
              <ClinicalRadioChips
                label="Người thân mắc bệnh mày đay / dị ứng"
                disabled={!editable}
                value={rec.tien_su_gia_dinh ?? ''}
                onChange={(v) => onChangeField('record', 'tien_su_gia_dinh', v)}
                options={[
                  { value: 'Co', label: 'Có' },
                  { value: 'Khong', label: 'Không' },
                  { value: 'Khong ro', label: 'Không rõ' },
                ]}
              />
              {rec.tien_su_gia_dinh === 'Co' ? (
                <TextField
                  label="Thành viên, bệnh lý và diễn biến"
                  required
                  multiline
                  disabled={!editable}
                  value={rec.tien_su_gia_dinh_ghi_ro ?? ''}
                  onChange={(v) => onChangeField('record', 'tien_su_gia_dinh_ghi_ro', v)}
                />
              ) : null}
            </CollapsibleSectionCard>
          </View>
        );
      }

      case 's4':
        return (
          <View className="gap-3.5">
            <CollapsibleSectionCard
              no={isChronic ? '4.1' : '3.1'}
              title="Dấu hiệu sinh tồn & sốt"
              right={
                <View className="flex-row items-center gap-2">
                  {sectionSaveBtn('visit')}
                  {editable ? (
                    <Button
                      title="Đo mới"
                      size="sm"
                      leftIcon={Plus}
                      onPress={() => setVitalsSheetOpen(true)}
                    />
                  ) : null}
                </View>
              }
            >
              <ClinicalRadioChips
                label="Có sốt khi khám"
                disabled={!editable}
                value={visit.has_fever ?? ''}
                onChange={(v) => onChangeField('visit', 'has_fever', v)}
                options={YN}
              />
              {visit.has_fever === 'true' ? (
                <ConditionalSubBox>
                  <UnitNumberInput
                    label="Nhiệt độ đo được"
                    unit="°C"
                    decimal
                    min={30}
                    max={45}
                    disabled={!editable}
                    value={visit.fever_temperature_c ?? ''}
                    onChange={(v) => onChangeField('visit', 'fever_temperature_c', v)}
                  />
                </ConditionalSubBox>
              ) : null}

              <Divider />

              {vitalsQuery.isLoading ? (
                <Spinner />
              ) : (vitalsQuery.data?.length ?? 0) === 0 ? (
                <EmptyState icon={HeartPulse} title="Chưa có chỉ số sinh hiệu" />
              ) : (
                <View className="gap-2">
                  {vitalsQuery.data!.map((v, idx) => (
                    <View key={v.vital_sign_id} className="gap-0.5">
                      {idx > 0 ? <Divider className="mb-1.5" /> : null}
                      {v.measured_at ? (
                        <Text variant="tiny" tone="muted">
                          {formatDateTime(v.measured_at)}
                        </Text>
                      ) : null}
                      <Text variant="caption" weight="medium">
                        {[
                          v.heart_rate != null ? `Mạch ${v.heart_rate} l/p` : null,
                          v.systolic_blood_pressure != null
                            ? `HA ${v.systolic_blood_pressure}/${v.diastolic_blood_pressure ?? '—'} mmHg`
                            : null,
                          v.temperature != null ? `Nhiệt ${v.temperature}°C` : null,
                          v.respiratory_rate != null ? `Thở ${v.respiratory_rate} l/p` : null,
                          v.oxygen_saturation != null ? `SpO2 ${v.oxygen_saturation}%` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Đã ghi nhận'}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </CollapsibleSectionCard>

            {isChronic ? (
              <CollapsibleSectionCard
                no="4.2"
                title="Khám cơ quan & thực thể"
                right={sectionSaveBtn('findings')}
              >
                <ClinicalRadioChips
                  label="Bất thường cơ quan khác"
                  disabled={!editable}
                  value={findings.other_organ_abnormalities ?? ''}
                  onChange={(v) => onChangeField('findings', 'other_organ_abnormalities', v)}
                  options={YN}
                />
                {findings.other_organ_abnormalities === 'true' ? (
                  <TextField
                    label="Mô tả bất thường cơ quan khác"
                    required
                    multiline
                    disabled={!editable}
                    value={findings.other_organ_abnormality_details ?? ''}
                    onChange={(v) => onChangeField('findings', 'other_organ_abnormality_details', v)}
                  />
                ) : null}
                <TextField
                  label="Chẩn đoán tái khám"
                  multiline
                  disabled={!editable}
                  value={findings.chan_doan_tai_kham ?? ''}
                  onChange={(v) => onChangeField('findings', 'chan_doan_tai_kham', v)}
                />
              </CollapsibleSectionCard>
            ) : (
              <>
                <CollapsibleSectionCard
                  no="3.2"
                  title="Khám thực thể cấp tính"
                  right={sectionSaveBtn('acute_findings')}
                >
                  <ClinicalRadioChips
                    label="Hiện tại có sẩn phù"
                    disabled={!editable}
                    value={acuteFindings.co_san_phu ?? ''}
                    onChange={(v) => onChangeField('acute_findings', 'co_san_phu', v)}
                    options={YN}
                  />
                  {(
                    [
                      ['trieu_chung_da_niem_mac', 'Triệu chứng da & niêm mạc', 'trieu_chung_da_ghi_ro'],
                      ['trieu_chung_ho_hap', 'Triệu chứng hô hấp', 'trieu_chung_ho_hap_ghi_ro'],
                      ['trieu_chung_tuan_hoan', 'Triệu chứng tuần hoàn', 'trieu_chung_tuan_hoan_ghi_ro'],
                      ['trieu_chung_tieu_hoa', 'Triệu chứng tiêu hóa', 'trieu_chung_tieu_hoa_ghi_ro'],
                    ] as const
                  ).map(([flagKey, label, detailKey]) => (
                    <View key={flagKey} className="gap-2">
                      <ClinicalCheckChip
                        label={label}
                        disabled={!editable}
                        checked={acuteFindings[flagKey] === 'true'}
                        onChange={(c) =>
                          onChangeField('acute_findings', flagKey, c ? 'true' : 'false')
                        }
                      />
                      {acuteFindings[flagKey] === 'true' ? (
                        <ConditionalSubBox>
                          <TextField
                            label={`Mô tả ${label.toLowerCase()}`}
                            multiline
                            disabled={!editable}
                            value={acuteFindings[detailKey] ?? ''}
                            onChange={(v) => onChangeField('acute_findings', detailKey, v)}
                          />
                          {flagKey === 'trieu_chung_tieu_hoa' ? (
                            <UnitNumberInput
                              label="Số lần nôn"
                              min={0}
                              max={100}
                              disabled={!editable}
                              value={acuteFindings.so_lan_non ?? ''}
                              onChange={(v) => onChangeField('acute_findings', 'so_lan_non', v)}
                            />
                          ) : null}
                        </ConditionalSubBox>
                      ) : null}
                    </View>
                  ))}
                  <TextField
                    label="Triệu chứng khác"
                    multiline
                    disabled={!editable}
                    value={acuteFindings.trieu_chung_khac ?? ''}
                    onChange={(v) => onChangeField('acute_findings', 'trieu_chung_khac', v)}
                  />
                </CollapsibleSectionCard>
                {renderLesionsCard('3.3')}
              </>
            )}
          </View>
        );

      case 's5': {
        const numericLabs: [string, string, string][] = [
          ['wbc', 'WBC', 'G/L'],
          ['crp', 'CRP', 'mg/L'],
          ['total_ige', 'IgE toàn phần', 'IU/mL'],
          ['anti_tpo', 'Anti-TPO', 'IU/mL'],
          ['eosinophils', 'Eosinophils', 'G/L'],
          ['basophils', 'Basophils', 'G/L'],
          ['neutrophils', 'Neutrophils', '%'],
          ['lymphocytes', 'Lymphocytes', '%'],
          ['platelets', 'Tiểu cầu', 'G/L'],
          ['tsh', 'TSH', 'mIU/L'],
          ['ft4', 'FT4', 'pmol/L'],
          ['ft3', 'FT3', 'pmol/L'],
          ['esr_1h', 'Máu lắng 1h', 'mm'],
          ['esr_2h', 'Máu lắng 2h', 'mm'],
          ['acute_tryptase', 'Tryptase cấp', 'µg/L'],
          ['baseline_tryptase', 'Tryptase nền', 'µg/L'],
        ];

        return remoteState.labs.isLoading ? (
          <Spinner />
        ) : remoteState.labs.isError ? (
          <ErrorState
            description={getErrorMessage(remoteState.labs.error)}
            onRetry={remoteState.labs.refetch}
          />
        ) : (
          <View className="gap-3.5">
            <CollapsibleSectionCard
              no="5.1"
              title="Xét nghiệm tự miễn"
              right={sectionSaveBtn('labs')}
            >
              <ClinicalRadioChips
                label="Test huyết thanh tự thân (ASST)"
                compact
                disabled={!editable}
                value={labs.autologous_serum_skin_test_result ?? ''}
                onChange={(v) => onChangeField('labs', 'autologous_serum_skin_test_result', v)}
                options={LAB_3}
              />
              {labs.autologous_serum_skin_test_result === 'Duong tinh' ? (
                <ConditionalSubBox>
                  <UnitNumberInput
                    label="Đường kính sẩn ASST"
                    unit="mm"
                    decimal
                    min={0}
                    max={999}
                    disabled={!editable}
                    value={labs.asst_wheal_diameter_mm ?? ''}
                    onChange={(v) => onChangeField('labs', 'asst_wheal_diameter_mm', v)}
                  />
                </ConditionalSubBox>
              ) : null}

              <ClinicalRadioChips
                label="Hoạt hóa bạch cầu ái kiềm (BAT)"
                compact
                disabled={!editable}
                value={labs.basophil_activation_test_result ?? ''}
                onChange={(v) => onChangeField('labs', 'basophil_activation_test_result', v)}
                options={LAB_3}
              />
              <ClinicalRadioChips
                label="IgE kháng TPO"
                compact
                disabled={!editable}
                value={labs.anti_tpo_ige_result ?? ''}
                onChange={(v) => onChangeField('labs', 'anti_tpo_ige_result', v)}
                options={LAB_3}
              />
              <ClinicalRadioChips
                label="IgE kháng IL-24"
                compact
                disabled={!editable}
                value={labs.anti_il24_ige_result ?? ''}
                onChange={(v) => onChangeField('labs', 'anti_il24_ige_result', v)}
                options={LAB_3}
              />
              <ClinicalRadioChips
                label="ANA HEp-2"
                compact
                disabled={!editable}
                value={labs.ana_hep2_result ?? ''}
                onChange={(v) => onChangeField('labs', 'ana_hep2_result', v)}
                options={LAB_2}
              />
            </CollapsibleSectionCard>

            <CollapsibleSectionCard
              no="5.2"
              title="Huyết học, sinh hóa & tuyến giáp"
              right={sectionSaveBtn('labs')}
            >
              <View className="flex-row flex-wrap gap-2.5">
                {numericLabs.map(([key, label, unit]) => (
                  <View key={key} className="w-[48%]">
                    <UnitNumberInput
                      label={label}
                      unit={unit}
                      decimal
                      min={0}
                      max={999999}
                      refRange={LAB_REFERENCE_RANGES[key]}
                      disabled={!editable}
                      value={labs[key] ?? ''}
                      onChange={(v) => onChangeField('labs', key, v)}
                    />
                  </View>
                ))}
              </View>
              <TextField
                label="Siêu âm tuyến giáp"
                multiline
                disabled={!editable}
                value={labs.thyroid_ultrasound ?? ''}
                onChange={(v) => onChangeField('labs', 'thyroid_ultrasound', v)}
              />
              <TextField
                label="Xét nghiệm khác"
                multiline
                disabled={!editable}
                value={labs.other_tests ?? ''}
                onChange={(v) => onChangeField('labs', 'other_tests', v)}
              />
              <TextField
                label="Ghi chú cận lâm sàng"
                multiline
                disabled={!editable}
                value={labs.other_lab_notes ?? ''}
                onChange={(v) => onChangeField('labs', 'other_lab_notes', v)}
              />
            </CollapsibleSectionCard>
          </View>
        );
      }

      case 's6': {
        if (!isChronic) {
          return (
            <CollapsibleSectionCard
              no={currentMeta.no}
              title="Chẩn đoán mày đay cấp"
              right={sectionSaveBtn('acute_diagnosis')}
            >
              <ClinicalRadioChips
                label="Cần nhập viện"
                disabled={!editable}
                value={acuteDiag.nhap_vien ?? ''}
                onChange={(v) => onChangeField('acute_diagnosis', 'nhap_vien', v)}
                options={YN}
              />
              <View className="flex-row flex-wrap gap-2">
                {(
                  [
                    ['cd_soc_phan_ve', 'Sốc phản vệ'],
                    ['cd_phan_ve', 'Phản vệ'],
                    ['cd_may_day_cap_nang', 'Mày đay cấp nặng'],
                    ['cd_may_day_cap_thong_thuong', 'Mày đay cấp thông thường'],
                  ] as const
                ).map(([k, label]) => (
                  <ClinicalCheckChip
                    key={k}
                    label={label}
                    disabled={!editable}
                    checked={acuteDiag[k] === 'true'}
                    onChange={(c) => onChangeField('acute_diagnosis', k, c ? 'true' : 'false')}
                  />
                ))}
              </View>
              <ClinicalRadioChips
                label="Có yếu tố nghi ngờ đợt này"
                disabled={!editable}
                value={acuteDiag.co_nghi_ngo_dot_nay ?? ''}
                onChange={(v) => onChangeField('acute_diagnosis', 'co_nghi_ngo_dot_nay', v)}
                options={YN}
              />
              {acuteDiag.co_nghi_ngo_dot_nay === 'true' ? (
                <ConditionalSubBox>
                  <TextField
                    label="Nhóm yếu tố nghi ngờ"
                    disabled={!editable}
                    value={acuteDiag.nhom_yeu_to_nghi_ngo ?? ''}
                    onChange={(v) => onChangeField('acute_diagnosis', 'nhom_yeu_to_nghi_ngo', v)}
                  />
                  <TextField
                    label="Tên yếu tố nghi ngờ"
                    multiline
                    disabled={!editable}
                    value={acuteDiag.ten_yeu_to_nghi_ngo ?? ''}
                    onChange={(v) => onChangeField('acute_diagnosis', 'ten_yeu_to_nghi_ngo', v)}
                  />
                </ConditionalSubBox>
              ) : null}
              <TextField
                label="Bệnh phụ kèm theo"
                multiline
                disabled={!editable}
                value={acuteDiag.benh_phu ?? ''}
                onChange={(v) => onChangeField('acute_diagnosis', 'benh_phu', v)}
              />
            </CollapsibleSectionCard>
          );
        }

        const hasCsu = Boolean(diag.chan_doan_chinh?.includes('CSU'));
        const hasCindu = Boolean(diag.chan_doan_chinh?.includes('CIndU'));

        return (
          <CollapsibleSectionCard
            no="6"
            title="Chẩn đoán xác định"
            right={sectionSaveBtn('diagnosis')}
          >
            {(labs.autologous_serum_skin_test_result || labs.total_ige || labs.anti_tpo) ? (
              <View className="gap-1 rounded-input border border-border bg-bg p-3">
                <Text variant="tiny" weight="semibold" tone="muted">
                  Gợi ý từ cận lâm sàng (Mục 5):
                </Text>
                <Text variant="caption">
                  {[
                    labs.autologous_serum_skin_test_result
                      ? `ASST ${labResultShort(labs.autologous_serum_skin_test_result)}`
                      : null,
                    labs.total_ige ? `IgE ${labs.total_ige} IU/mL` : null,
                    labs.anti_tpo ? `Anti-TPO ${labs.anti_tpo} IU/mL` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            ) : null}

            {positiveStimTests.length > 0 ? (
              <View className="flex-row items-start gap-2 rounded-input border border-primary/30 bg-primary-soft/60 px-3 py-2.5">
                <Icon as={CheckCircle2} size={16} color="primary" />
                <Text variant="caption" className="min-w-0 flex-1 text-primary-strong">
                  Test kích thích dương tính (Mục 2.4): {positiveStimTests.join(', ')}
                </Text>
              </View>
            ) : null}

            <ClinicalRadioChips
              label="Chẩn đoán chính"
              disabled={!editable}
              value={diag.chan_doan_chinh ?? ''}
              onChange={(v) => onChangeField('diagnosis', 'chan_doan_chinh', v)}
              options={Object.entries(diagnosisLabels).map(([value, label]) => ({ value, label }))}
            />

            {hasCsu ? (
              <ConditionalSubBox>
                <ClinicalRadioChips
                  label="Phân nhóm CSU"
                  compact
                  disabled={!editable}
                  value={diag.phan_nhom_csu ?? ''}
                  onChange={(v) => onChangeField('diagnosis', 'phan_nhom_csu', v)}
                  options={[
                    { value: 'CSU Type I', label: 'Type I' },
                    { value: 'CSU Type IIb', label: 'Type IIb' },
                    { value: 'Chong lap Type I + Type IIb', label: 'Chồng lấp I + IIb' },
                    { value: 'Khong xac dinh', label: 'Không xác định' },
                  ]}
                />
              </ConditionalSubBox>
            ) : null}

            {hasCindu ? (
              <ConditionalSubBox>
                <Text variant="caption" weight="semibold" tone="muted">
                  Phân loại CIndU
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {(
                    [
                      ['chung_da_ve_noi', 'Da vẽ nổi'],
                      ['may_day_cholinergic', 'Cholinergic'],
                      ['may_day_do_lanh', 'Do lạnh'],
                      ['may_day_adrenergic', 'Adrenergic'],
                      ['may_day_do_nuoc', 'Do nước'],
                      ['may_day_do_anh_sang', 'Do ánh sáng'],
                      ['may_day_cam_ung_khac', 'Cảm ứng khác'],
                    ] as const
                  ).map(([k, label]) => (
                    <ClinicalCheckChip
                      key={k}
                      compact
                      label={label}
                      disabled={!editable}
                      checked={diag[k] === 'true'}
                      onChange={(c) => onChangeField('diagnosis', k, c ? 'true' : 'false')}
                    />
                  ))}
                </View>
                {diag.may_day_cam_ung_khac === 'true' ? (
                  <TextField
                    label="Ghi rõ mày đay cảm ứng khác"
                    required
                    disabled={!editable}
                    value={diag.may_day_cam_ung_khac_ghi_ro ?? ''}
                    onChange={(v) => onChangeField('diagnosis', 'may_day_cam_ung_khac_ghi_ro', v)}
                  />
                ) : null}
              </ConditionalSubBox>
            ) : null}
          </CollapsibleSectionCard>
        );
      }

      case 's7': {
        const rxList = rxQuery.data ?? [];
        return (
          <CollapsibleSectionCard
            no={currentMeta.no}
            title="Điều trị & ngừng thuốc"
            filled={rxList.length > 0 ? rxList.length : undefined}
            total={rxList.length > 0 ? rxList.length : undefined}
            right={
              editable ? (
                <Button
                  title="Kê đơn"
                  size="sm"
                  leftIcon={Plus}
                  onPress={() => setRxSheetOpen(true)}
                />
              ) : undefined
            }
          >
            {rxQuery.isLoading ? (
              <Spinner />
            ) : rxQuery.isError ? (
              <ErrorState onRetry={() => void rxQuery.refetch()} />
            ) : rxList.length === 0 ? (
              <EmptyState
                icon={Pill}
                title="Chưa có đơn thuốc"
                actionLabel={editable ? 'Kê đơn ngay' : undefined}
                onAction={editable ? () => setRxSheetOpen(true) : undefined}
              />
            ) : (
              <View className="gap-3">
                {rxList.map((rx, idx) => (
                  <View key={rx.id} className="gap-2">
                    {idx > 0 ? <Divider className="mb-1" /> : null}
                    <View className="flex-row items-center justify-between gap-2">
                      <Badge label={`Đơn #${rx.id}`} tone="primary" dot={false} />
                      <Text variant="tiny" tone="muted">
                        {formatDateTime(rx.created_at)}
                      </Text>
                    </View>
                    {rx.items.map((item, i) => (
                      <View
                        key={item.id ?? `${rx.id}-${i}`}
                        className="rounded-input border border-border bg-bg p-2.5"
                      >
                        <Text weight="semibold">{item.medicine_name}</Text>
                        <Text variant="caption" tone="muted">
                          {[item.dosage, item.frequency, item.duration].filter(Boolean).join(' · ')}
                        </Text>
                        {item.instruction ? (
                          <Text variant="tiny" tone="muted">
                            {item.instruction}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                    {rx.medications_to_stop_before_follow_up ? (
                      <Text variant="caption" tone="warning">
                        Ngưng trước tái khám: {rx.medications_to_stop_before_follow_up}
                      </Text>
                    ) : null}
                    {editable ? (
                      <Button
                        title="Hướng dẫn ngưng thuốc"
                        size="sm"
                        variant="outline"
                        className="self-start"
                        onPress={() => setStopTargetRxId(rx.id)}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </CollapsibleSectionCard>
        );
      }

      case 's8':
        return (
          <CollapsibleSectionCard
            no={currentMeta.no}
            title="Hẹn khám lại"
            right={sectionSaveBtn('visit')}
          >
            <DateField
              label="Ngày hẹn tái khám"
              disabled={!editable}
              value={visit.follow_up_date || null}
              onChange={(v) => onChangeField('visit', 'follow_up_date', v)}
              minDate={parseApiDate(visit.exam_date) ?? undefined}
            />
            {editable ? (
              <View className="flex-row flex-wrap gap-2">
                {QUICK_FOLLOWUP_DAYS.map((q) => (
                  <Button
                    key={q.label}
                    title={q.label}
                    size="sm"
                    variant="soft"
                    onPress={() =>
                      onChangeField('visit', 'follow_up_date', addDaysIso(visit.exam_date, q.days))
                    }
                  />
                ))}
              </View>
            ) : null}
            {visit.follow_up_date ? (
              <InfoRow
                label="Mốc tái khám"
                value={`${formatDate(visit.follow_up_date)} (${daysUntilLabel(visit.follow_up_date)})`}
              />
            ) : null}
            {hasStopInstructions ? (
              <View className="flex-row items-start gap-2 rounded-input border border-warning/30 bg-warning-soft px-3 py-2.5">
                <Icon as={AlertTriangle} size={16} color="warning" />
                <Text variant="caption" className="min-w-0 flex-1 text-warning-strong">
                  Có hướng dẫn ngưng thuốc trước tái khám ở Mục 7 — nhắc bệnh nhân tuân thủ lịch ngưng thuốc.
                </Text>
              </View>
            ) : null}
          </CollapsibleSectionCard>
        );

      case 's9':
        return (
          <CollapsibleSectionCard
            no={currentMeta.no}
            title="Tóm tắt & dặn dò kết thúc"
            right={
              editable ? (
                <Button
                  title="Tự tổng hợp"
                  size="sm"
                  variant="soft"
                  leftIcon={Sparkles}
                  onPress={onRequestAutoSummary}
                />
              ) : undefined
            }
          >
            <TextField
              label="Tóm tắt buổi khám"
              multiline
              disabled={!editable}
              placeholder="Tóm tắt diễn biến, điểm số, chẩn đoán và hướng xử trí..."
              value={visit.visit_summary ?? ''}
              onChange={(v) => onChangeField('visit', 'visit_summary', v)}
            />
            <TextField
              label="Kế hoạch lần khám sau"
              multiline
              disabled={!editable}
              placeholder="VD: Đánh giá lại UAS7, cân nhắc tăng liều hoặc đổi bậc..."
              value={visit.next_visit_plan ?? ''}
              onChange={(v) => onChangeField('visit', 'next_visit_plan', v)}
            />
            <TextField
              label="Dặn dò bệnh nhân"
              multiline
              disabled={!editable}
              placeholder="Chế độ sinh hoạt, tránh yếu tố khởi phát, dấu hiệu cần tái khám sớm..."
              value={visit.instructions ?? ''}
              onChange={(v) => onChangeField('visit', 'instructions', v)}
            />
            <Button
              title="Mở chi tiết bệnh án"
              size="sm"
              variant="outline"
              leftIcon={ClipboardCheck}
              onPress={onOpenRecordDetail}
            />
          </CollapsibleSectionCard>
        );
    }
  };

  return (
    <>
      {renderBody()}

      <AddLesionSheet
        visible={lesionSheetOpen}
        examId={examId}
        recordId={recordId}
        isAcute={!isChronic}
        defaultMedicationStatus={
          lesionMedFilter === 'Có dùng thuốc' ? 'Có dùng thuốc' : 'Không dùng thuốc'
        }
        onClose={() => setLesionSheetOpen(false)}
      />

      <AddVitalsSheet
        visible={vitalsSheetOpen}
        examId={examId}
        recordId={recordId}
        onClose={() => setVitalsSheetOpen(false)}
      />

      <AddStimResultSheet
        visible={stimSheetOpen}
        examId={examId}
        recordId={recordId}
        onClose={() => setStimSheetOpen(false)}
      />

      <CreatePrescriptionSheet
        visible={rxSheetOpen}
        recordId={recordId}
        lockedExamId={examId}
        onClose={() => setRxSheetOpen(false)}
      />

      <StopInstructionsSheet
        visible={stopTargetRxId !== null}
        recordId={recordId}
        prescriptionId={stopTargetRxId}
        onClose={() => setStopTargetRxId(null)}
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
                  toast.success('Đã xóa chi tiết sẩn phù.');
                  setDeleteTarget(null);
                },
                onError: (e) => toast.error(getErrorMessage(e)),
              },
            );
          } else {
            mutations.deleteStimResult.mutate(deleteTarget.resultId, {
              onSuccess: () => {
                toast.success('Đã xóa kết quả test.');
                setDeleteTarget(null);
              },
              onError: (e) => toast.error(getErrorMessage(e)),
            });
          }
        }}
      />
    </>
  );
}
