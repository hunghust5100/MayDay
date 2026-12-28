import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Save,
  Sparkles,
} from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import type { MedicalRecord } from '@/features/medical-records';
import { DateField, SelectField, TextField } from '@/shared/form';
import { Button, Card, Divider, ErrorState, Icon, InfoRow, Spinner, Text } from '@/shared/ui';
import { cn, formatDate, parseApiDate, startOfDay, toApiDate } from '@/shared/utils';

import { diagnosisLabels, regimens, type Values } from '../../clinical/sections';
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
} from './ClinicalWebPrimitives';
import { ConsultationCinduStep } from './ConsultationCinduStep';
import { ConsultationLesionStep } from './ConsultationLesionStep';
import { ConsultationTreatmentStep } from './ConsultationTreatmentStep';
import { ConsultationVitalsStep } from './ConsultationVitalsStep';

export type ClinicalStepId =
  | 's1'
  | 's21'
  | 's22'
  | 's23'
  | 's24'
  | 's25'
  | 's3'
  | 's4'
  | 's5'
  | 's6'
  | 's7'
  | 's8'
  | 's9';

export type ClinicalStepMeta = {
  id: ClinicalStepId;
  no: string;
  title: string;
  group?: string;
  indented?: boolean;
  /** Tên section chính để nút Lưu mục trên StickyBar biết gọi API nào (nếu có). */
  primarySection?: string;
  skipped?: boolean;
  skipReason?: string;
  dirty?: boolean;
  filled?: number;
  total?: number;
};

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

function addDaysIso(baseDateStr: string | undefined, days: number): string {
  const base = parseApiDate(baseDateStr) ?? new Date();
  const next = new Date(base.getTime() + days * 86400000);
  return toApiDate(next);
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

export type ConsultationTabClinicalProps = {
  record: MedicalRecord;
  exam: ExamItem;
  doctorName: string;
  isChronic: boolean;
  editable: boolean;
  saving: boolean;
  activeStep: ClinicalStepId;
  steps: readonly ClinicalStepMeta[];
  overallPercent: number;
  overallFilled: number;
  overallTotal: number;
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
};

/**
 * Tab B — Chuyên môn (Stepper dọc 242px bên trái + Nội dung bước bên phải):
 * - Tham khảo bố cục & tương tác tốc độ cao từ mockup trên 100% design tokens MayDay.
 * - Mọi field key, enum và danh mục đều bám sát 100% BE DTO & API sống (zero hardcode).
 */
export function ConsultationTabClinical({
  record,
  exam,
  doctorName,
  isChronic,
  editable,
  saving,
  activeStep,
  steps,
  overallPercent,
  overallFilled,
  overallTotal,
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
}: ConsultationTabClinicalProps) {
  const currentMeta = steps.find((s) => s.id === activeStep) ?? steps[0];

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

  const sectionSaveBtn = (section: string, label = 'Lưu mục này') =>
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

  const onsetNum = Number(rec.thoi_gian_khoi_phat_tuan);
  const hasOnset = Boolean(rec.thoi_gian_khoi_phat_tuan?.trim()) && Number.isFinite(onsetNum);

  const renderStepContent = () => {
    if (currentMeta.skipped) {
      return (
        <Card padding="lg" className="items-center gap-3 py-10">
          <Text variant="h3">Mục này được bỏ qua</Text>
          <Text variant="caption" tone="muted">
            {currentMeta.skipReason || 'Không áp dụng theo biểu hiện đã chọn ở mục 2.1.'}
          </Text>
          <Button
            title="Về mục 2.1"
            size="sm"
            variant="soft"
            onPress={() => onSelectStep('s21')}
          />
        </Card>
      );
    }

    switch (activeStep) {
      case 's1':
        return (
          <CollapsibleSectionCard
            no={currentMeta.no}
            title="Thông tin lưu trữ lần khám"
            right={sectionSaveBtn('visit')}
          >
            <View className="flex-row flex-wrap gap-4">
              <View className="min-w-[210px] flex-1">
                <DateField
                  label="Ngày khám"
                  disabled={!editable}
                  value={visit.exam_date || null}
                  onChange={(v) => onChangeField('visit', 'exam_date', v)}
                />
              </View>
              <View className="min-w-[210px] flex-1">
                <TextField label="Bác sĩ khám" value={doctorName} onChange={() => {}} disabled />
              </View>
            </View>
            <ClinicalRadioChips
              label="Lưu mẫu huyết thanh"
              value={visit.serum_sample_collected ?? ''}
              disabled={!editable}
              onChange={(v) => onChangeField('visit', 'serum_sample_collected', v)}
              options={YN}
            />
          </CollapsibleSectionCard>
        );

      case 's21':
        return (
          <View className="gap-4">
            <CollapsibleSectionCard
              no="2.1"
              title="Thời gian diễn biến & biểu hiện"
              right={
                editable ? (
                  <View className="flex-row gap-2">
                    {isSectionDirty('record') ? sectionSaveBtn('record', 'Lưu khởi phát') : null}
                    {isSectionDirty('diagnosis') ? sectionSaveBtn('diagnosis', 'Lưu biểu hiện') : null}
                  </View>
                ) : undefined
              }
            >
              <View className="flex-row flex-wrap items-end gap-4">
                <View className="w-[240px]">
                  <UnitNumberInput
                    label="Thời gian khởi phát"
                    unit="tuần"
                    min={0}
                    max={9999}
                    disabled={!editable}
                    value={rec.thoi_gian_khoi_phat_tuan ?? ''}
                    onChange={(v) => onChangeField('record', 'thoi_gian_khoi_phat_tuan', v)}
                  />
                </View>
                {hasOnset ? (
                  <View className="pb-2">
                    <ClinicalSeverityPill
                      label={onsetNum >= 6 ? '≥ 6 tuần (Mạn tính)' : '< 6 tuần (Cấp tính)'}
                      tone={onsetNum >= 6 ? 'success' : 'warning'}
                    />
                  </View>
                ) : null}
              </View>

              <Divider />

              <View className="gap-2">
                <Text variant="caption" weight="semibold" tone="muted">
                  Biểu hiện trong quá trình bệnh
                </Text>
                <ManifestationCards
                  value={diag.bieu_hien_qua_trinh_benh ?? ''}
                  disabled={!editable}
                  onChange={(v) => onChangeField('diagnosis', 'bieu_hien_qua_trinh_benh', v)}
                />
              </View>
            </CollapsibleSectionCard>
          </View>
        );

      case 's22':
        return (
          <View className="gap-4">
            <CollapsibleSectionCard
              no="1"
              title="Hiện trạng & hoàn cảnh sẩn phù"
              right={sectionSaveBtn('findings')}
            >
              <ClinicalRadioChips
                label="Hiện tại có sẩn phù"
                value={findings.hien_tai_co_san_phu ?? ''}
                disabled={!editable}
                onChange={(v) => onChangeField('findings', 'hien_tai_co_san_phu', v)}
                options={YN}
              />

              <View className="gap-2">
                <Text variant="caption" weight="semibold" tone="muted">
                  Thể ưu thế
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  <ClinicalCheckChip
                    label="Mày đay tự phát chiếm ưu thế"
                    checked={findings.uu_the_ngau_nhien === 'true'}
                    disabled={!editable}
                    onChange={(c) => onChangeField('findings', 'uu_the_ngau_nhien', String(c))}
                  />
                  <ClinicalCheckChip
                    label="Mày đay cảm ứng chiếm ưu thế"
                    checked={findings.inducible_urticaria_predominant === 'true'}
                    disabled={!editable}
                    onChange={(c) =>
                      onChangeField('findings', 'inducible_urticaria_predominant', String(c))
                    }
                  />
                  <ClinicalCheckChip
                    label="Hai thể tương đương"
                    checked={findings.equivalent_urticaria_pattern === 'true'}
                    disabled={!editable}
                    onChange={(c) =>
                      onChangeField('findings', 'equivalent_urticaria_pattern', String(c))
                    }
                  />
                  <ClinicalCheckChip
                    label="Chưa xác định thể ưu thế"
                    checked={findings.urticaria_pattern_unknown === 'true'}
                    disabled={!editable}
                    onChange={(c) =>
                      onChangeField('findings', 'urticaria_pattern_unknown', String(c))
                    }
                  />
                </View>

                {findings.uu_the_ngau_nhien === 'true' ||
                findings.inducible_urticaria_predominant === 'true' ? (
                  <ConditionalSubBox>
                    <View className="flex-row flex-wrap gap-4">
                      {findings.uu_the_ngau_nhien === 'true' ? (
                        <View className="min-w-[200px] flex-1">
                          <UnitNumberInput
                            label="Thời gian tự phát"
                            unit="tuần"
                            decimal
                            min={0}
                            max={9999}
                            disabled={!editable}
                            value={findings.spontaneous_urticaria_duration_weeks ?? ''}
                            onChange={(v) =>
                              onChangeField('findings', 'spontaneous_urticaria_duration_weeks', v)
                            }
                          />
                        </View>
                      ) : null}
                      {findings.inducible_urticaria_predominant === 'true' ? (
                        <View className="min-w-[200px] flex-1">
                          <UnitNumberInput
                            label="Thời gian cảm ứng"
                            unit="tuần"
                            decimal
                            min={0}
                            max={9999}
                            disabled={!editable}
                            value={findings.inducible_urticaria_duration_weeks ?? ''}
                            onChange={(v) =>
                              onChangeField('findings', 'inducible_urticaria_duration_weeks', v)
                            }
                          />
                        </View>
                      ) : null}
                    </View>
                  </ConditionalSubBox>
                ) : null}
              </View>

              <View className="flex-row flex-wrap gap-4">
                <View className="min-w-[220px] flex-1">
                  <TextField
                    label="Hoàn cảnh xuất hiện sẩn phù"
                    disabled={!editable}
                    value={findings.wheal_occurrence_context ?? ''}
                    onChange={(v) => onChangeField('findings', 'wheal_occurrence_context', v)}
                  />
                </View>
                <View className="min-w-[220px] flex-1">
                  <TextField
                    label="Vị trí sẩn phù"
                    disabled={!editable}
                    value={findings.wheal_locations ?? ''}
                    onChange={(v) => onChangeField('findings', 'wheal_locations', v)}
                  />
                </View>
              </View>
              <TextField
                label="Yếu tố làm nặng sẩn phù"
                disabled={!editable}
                value={findings.wheal_exacerbating_factors ?? ''}
                onChange={(v) => onChangeField('findings', 'wheal_exacerbating_factors', v)}
              />
            </CollapsibleSectionCard>

            <ConsultationLesionStep
              examId={exam.exam_id}
              recordId={record.medical_record_id}
              isAcute={false}
              editable={editable}
              sectionNo="2"
            />

            <CollapsibleSectionCard
              no="3"
              title="Đánh giá mức độ hoạt động bệnh (UAS7)"
              right={sectionSaveBtn('activity')}
            >
              {remoteState.activity.isLoading ? (
                <Spinner className="my-4" />
              ) : remoteState.activity.isError ? (
                <ErrorState onRetry={remoteState.activity.refetch} />
              ) : (
                <View className="gap-4">
                  <ClinicalRadioChips
                    label="Dữ liệu nhật ký 7 ngày"
                    value={activity.has_seven_days_data ?? ''}
                    disabled={!editable}
                    onChange={(v) => onChangeField('activity', 'has_seven_days_data', v)}
                    options={[
                      { value: 'true', label: 'Đủ 7 ngày' },
                      { value: 'false', label: 'Chưa đủ 7 ngày' },
                    ]}
                  />

                  {/* Bảng ma trận UAS7: 3 chế độ dùng thuốc x HSS7 / ISS7 / UAS7 */}
                  <View className="overflow-hidden rounded-card border border-border">
                    <View className="flex-row border-b border-border bg-surface-2 px-3 py-2.5">
                      <View className="w-[170px] shrink-0">
                        <Text variant="caption" weight="bold" tone="muted">
                          Thang điểm
                        </Text>
                      </View>
                      {Object.entries(regimens).map(([k, label]) => (
                        <View key={k} className="min-w-0 flex-1 items-center px-2">
                          <Text variant="caption" weight="bold" tone="muted" align="center">
                            {label}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* Hàng HSS7 */}
                    <View className="flex-row items-center border-b border-border/70 bg-surface px-3 py-2.5">
                      <View className="w-[170px] shrink-0">
                        <Text variant="caption" weight="semibold">
                          HSS7 – Sẩn phù
                        </Text>
                        <Text variant="tiny" tone="muted">
                          0–21 điểm
                        </Text>
                      </View>
                      {Object.keys(regimens).map((k) => (
                        <View key={k} className="min-w-0 flex-1 px-2">
                          <UnitNumberInput
                            min={0}
                            max={21}
                            disabled={!editable}
                            value={activity[`hss7_wheal_${k}`] ?? ''}
                            onChange={(v) => onChangeField('activity', `hss7_wheal_${k}`, v)}
                          />
                        </View>
                      ))}
                    </View>

                    {/* Hàng ISS7 */}
                    <View className="flex-row items-center border-b border-border/70 bg-surface px-3 py-2.5">
                      <View className="w-[170px] shrink-0">
                        <Text variant="caption" weight="semibold">
                          ISS7 – Ngứa
                        </Text>
                        <Text variant="tiny" tone="muted">
                          0–21 điểm
                        </Text>
                      </View>
                      {Object.keys(regimens).map((k) => (
                        <View key={k} className="min-w-0 flex-1 px-2">
                          <UnitNumberInput
                            min={0}
                            max={21}
                            disabled={!editable}
                            value={activity[`iss7_itch_${k}`] ?? ''}
                            onChange={(v) => onChangeField('activity', `iss7_itch_${k}`, v)}
                          />
                        </View>
                      ))}
                    </View>

                    {/* Hàng Tổng UAS7 tự tính */}
                    <View className="flex-row items-center bg-bg/60 px-3 py-3">
                      <View className="w-[170px] shrink-0">
                        <Text variant="caption" weight="bold">
                          Tổng UAS7
                        </Text>
                        <Text variant="tiny" tone="muted">
                          0–42 điểm
                        </Text>
                      </View>
                      {Object.keys(regimens).map((k) => {
                        const h = activity[`hss7_wheal_${k}`];
                        const i = activity[`iss7_itch_${k}`];
                        const valid =
                          h &&
                          i &&
                          /^\d+$/.test(h) &&
                          /^\d+$/.test(i) &&
                          Number(h) <= 21 &&
                          Number(i) <= 21;
                        const total = valid ? Number(h) + Number(i) : null;
                        const interp = interpretUas7(total);
                        return (
                          <View key={k} className="min-w-0 flex-1 items-center gap-1 px-2">
                            <Text variant="h3" weight="bold">
                              {total != null ? `${total} / 42` : '—'}
                            </Text>
                            {interp ? (
                              <ClinicalSeverityPill label={interp.label} tone={interp.tone} />
                            ) : null}
                          </View>
                        );
                      })}
                    </View>
                  </View>

                  <TextField
                    label="Ghi chú đánh giá hoạt động bệnh"
                    multiline
                    disabled={!editable}
                    value={activity.notes ?? ''}
                    onChange={(v) => onChangeField('activity', 'notes', v)}
                  />

                  <Divider />
                  <View className="gap-2">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Đối chiếu nhật ký tự khai của bệnh nhân
                    </Text>
                    <PatientDiary
                      patientId={record.patient_id}
                      recordId={record.medical_record_id}
                    />
                  </View>
                </View>
              )}
            </CollapsibleSectionCard>
          </View>
        );

      case 's23': {
        const hasAngio =
          findings.trong_dot_co_phu_mach === 'true' || findings.hien_tai_co_phu_mach === 'true';
        return (
          <View className="gap-4">
            <CollapsibleSectionCard
              no="2.3"
              title="Đặc điểm phù mạch & điểm AAS7"
              right={sectionSaveBtn('findings')}
            >
              <View className="flex-row flex-wrap gap-6">
                <ClinicalRadioChips
                  label="Trong đợt bệnh có phù mạch"
                  value={findings.trong_dot_co_phu_mach ?? ''}
                  disabled={!editable}
                  onChange={(v) => onChangeField('findings', 'trong_dot_co_phu_mach', v)}
                  options={YN}
                />
                <ClinicalRadioChips
                  label="Hiện tại có phù mạch"
                  value={findings.hien_tai_co_phu_mach ?? ''}
                  disabled={!editable}
                  onChange={(v) => onChangeField('findings', 'hien_tai_co_phu_mach', v)}
                  options={YN}
                />
              </View>

              {hasAngio ? (
                <ConditionalSubBox>
                  <View className="flex-row flex-wrap gap-4">
                    <View className="min-w-[160px] flex-1">
                      <UnitNumberInput
                        label="Số đợt phù mạch"
                        unit="đợt"
                        min={0}
                        max={9999}
                        disabled={!editable}
                        value={findings.angioedema_episode_count ?? ''}
                        onChange={(v) => onChangeField('findings', 'angioedema_episode_count', v)}
                      />
                    </View>
                    <View className="min-w-[180px] flex-1">
                      <UnitNumberInput
                        label="Nhập viện vì phù mạch"
                        unit="lần"
                        min={0}
                        max={9999}
                        disabled={!editable}
                        value={findings.severe_angioedema_hospitalization_count ?? ''}
                        onChange={(v) =>
                          onChangeField('findings', 'severe_angioedema_hospitalization_count', v)
                        }
                      />
                    </View>
                    <View className="min-w-[160px] flex-1">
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
                  </View>

                  <View className="gap-2">
                    <Text variant="caption" weight="semibold" tone="muted">
                      Vị trí phù mạch
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      {(
                        [
                          ['phu_vi_tri_mat', 'Mi mắt'],
                          ['phu_vi_tri_moi', 'Môi'],
                          ['phu_vi_tri_luoi', 'Lưỡi'],
                          ['phu_vi_tri_thanh_quan', 'Thanh quản'],
                          ['other_facial_swelling', 'Vùng mặt khác'],
                          ['hand_swelling', 'Bàn tay'],
                          ['foot_swelling', 'Bàn chân'],
                          ['phu_vi_tri_bo_phan_sinh_duc', 'Bộ phận sinh dục'],
                          ['phu_vi_tri_khac', 'Vị trí khác'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <ClinicalCheckChip
                          key={k}
                          label={lbl}
                          checked={findings[k] === 'true'}
                          disabled={!editable}
                          onChange={(c) => onChangeField('findings', k, String(c))}
                        />
                      ))}
                    </View>

                    {findings.phu_vi_tri_thanh_quan === 'true' ? (
                      <View className="flex-row items-center gap-2.5 rounded-input border border-danger/45 bg-danger-soft px-3.5 py-2.5">
                        <Icon as={AlertTriangle} size={18} color="danger" />
                        <Text variant="caption" weight="bold" tone="danger" className="flex-1">
                          Phù thanh quản – Nguy cơ tắc nghẽn đường thở.
                        </Text>
                      </View>
                    ) : null}

                    {findings.phu_vi_tri_khac === 'true' ? (
                      <TextField
                        label="Ghi rõ vị trí phù khác"
                        required
                        disabled={!editable}
                        value={findings.phu_vi_tri_khac_ghi_ro ?? ''}
                        onChange={(v) => onChangeField('findings', 'phu_vi_tri_khac_ghi_ro', v)}
                      />
                    ) : null}
                  </View>

                  <View className="flex-row flex-wrap gap-4">
                    <View className="min-w-[200px] flex-1">
                      <SelectField
                        presentation="dialog"
                        label="Thời gian tồn tại khi không dùng thuốc"
                        disabled={!editable}
                        value={findings.thoi_gian_ton_tai_phu_mach || null}
                        onChange={(v) =>
                          onChangeField('findings', 'thoi_gian_ton_tai_phu_mach', v ?? '')
                        }
                        options={ANGIO_DURATIONS}
                      />
                    </View>
                    <View className="min-w-[200px] flex-1">
                      <SelectField
                        presentation="dialog"
                        label="Thời gian tồn tại khi dùng thuốc"
                        disabled={!editable}
                        value={findings.angioedema_duration_with_medication || null}
                        onChange={(v) =>
                          onChangeField('findings', 'angioedema_duration_with_medication', v ?? '')
                        }
                        options={ANGIO_DURATIONS}
                      />
                    </View>
                  </View>

                  <View className="flex-row flex-wrap gap-4">
                    <View className="min-w-[180px] flex-1">
                      <TextField
                        label="Bên phù mạch"
                        disabled={!editable}
                        value={findings.angioedema_side ?? ''}
                        onChange={(v) => onChangeField('findings', 'angioedema_side', v)}
                      />
                    </View>
                    <View className="min-w-[180px] flex-1">
                      <TextField
                        label="Hoàn cảnh xuất hiện"
                        disabled={!editable}
                        value={findings.angioedema_occurrence_context ?? ''}
                        onChange={(v) =>
                          onChangeField('findings', 'angioedema_occurrence_context', v)
                        }
                      />
                    </View>
                    <View className="min-w-[180px] flex-1">
                      <TextField
                        label="Thứ tự so với sẩn phù"
                        disabled={!editable}
                        value={findings.onset_order_relative_to_wheals ?? ''}
                        onChange={(v) =>
                          onChangeField('findings', 'onset_order_relative_to_wheals', v)
                        }
                      />
                    </View>
                  </View>

                  <ClinicalRadioChips
                    label="Có phù mạch trong tuần qua"
                    value={findings.angioedema_within_last_week ?? ''}
                    disabled={!editable}
                    onChange={(v) => onChangeField('findings', 'angioedema_within_last_week', v)}
                    options={YN}
                  />
                </ConditionalSubBox>
              ) : null}
            </CollapsibleSectionCard>
          </View>
        );
      }

      case 's24':
        return (
          <ConsultationCinduStep
            recordId={record.medical_record_id}
            examId={exam.exam_id}
            editable={editable}
          />
        );

      case 's25': {
        const uctVal = proms.uct_score ? Number(proms.uct_score) : null;
        const aectVal = proms.aect_score ? Number(proms.aect_score) : null;
        const dlqiVal = proms.dlqi_score ? Number(proms.dlqi_score) : null;
        const rows = [
          {
            key: 'uct_score',
            name: 'UCT',
            applies: 'CSU / CIndU',
            max: 16,
            unit: '/16',
            decimal: false,
            interp: interpretUct(uctVal),
          },
          {
            key: 'aect_score',
            name: 'AECT',
            applies: 'Có phù mạch',
            max: 16,
            unit: '/16',
            decimal: false,
            interp: interpretAect(aectVal),
          },
          {
            key: 'dlqi_score',
            name: 'DLQI',
            applies: 'CSU / CIndU',
            max: 30,
            unit: '/30',
            decimal: false,
            interp: interpretDlqi(dlqiVal),
          },
          {
            key: 'cu_q2ol_score',
            name: 'CU-Q2oL',
            applies: 'CSU / CIndU',
            max: 999.99,
            unit: 'điểm',
            decimal: true,
            interp: null,
          },
        ] as const;

        return (
          <CollapsibleSectionCard
            no="2.5"
            title="Điểm thang đo kiểm soát bệnh & CLCS (PROMs)"
            right={sectionSaveBtn('proms')}
          >
            {remoteState.proms.isLoading ? (
              <Spinner className="my-4" />
            ) : remoteState.proms.isError ? (
              <ErrorState onRetry={remoteState.proms.refetch} />
            ) : (
              <View className="gap-3">
                {remoteState.proms.actLegacyScore != null ? (
                  <InfoRow
                    label="ACT (lịch sử)"
                    value={String(remoteState.proms.actLegacyScore)}
                  />
                ) : null}

                <View className="overflow-hidden rounded-card border border-border">
                  <View className="flex-row border-b border-border bg-surface-2 px-4 py-2.5">
                    <View className="w-[130px] shrink-0">
                      <Text variant="caption" weight="bold" tone="muted">
                        Thang điểm
                      </Text>
                    </View>
                    <View className="w-[150px] shrink-0">
                      <Text variant="caption" weight="bold" tone="muted">
                        Áp dụng
                      </Text>
                    </View>
                    <View className="w-[170px] shrink-0">
                      <Text variant="caption" weight="bold" tone="muted">
                        Kết quả
                      </Text>
                    </View>
                    <View className="min-w-0 flex-1 pl-3">
                      <Text variant="caption" weight="bold" tone="muted">
                        Diễn giải
                      </Text>
                    </View>
                  </View>

                  {rows.map((r, idx) => (
                    <View
                      key={r.key}
                      className={cn(
                        'flex-row items-center bg-surface px-4 py-2.5',
                        idx < rows.length - 1 && 'border-b border-border/70',
                      )}
                    >
                      <View className="w-[130px] shrink-0">
                        <Text variant="caption" weight="bold">
                          {r.name}
                        </Text>
                      </View>
                      <View className="w-[150px] shrink-0">
                        <Text variant="caption" tone="muted">
                          {r.applies}
                        </Text>
                      </View>
                      <View className="w-[170px] shrink-0">
                        <UnitNumberInput
                          unit={r.unit}
                          min={0}
                          max={r.max}
                          decimal={r.decimal}
                          disabled={!editable}
                          value={proms[r.key] ?? ''}
                          onChange={(v) => onChangeField('proms', r.key, v)}
                        />
                      </View>
                      <View className="min-w-0 flex-1 pl-3">
                        {r.interp ? (
                          <ClinicalSeverityPill label={r.interp.label} tone={r.interp.tone} />
                        ) : (
                          <Text variant="caption" tone="muted">
                            —
                          </Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </CollapsibleSectionCard>
        );
      }

      case 's3':
        return (
          <View className="gap-4">
            {isChronic ? (
              <CollapsibleSectionCard
                no="3.1"
                title="Các đợt bệnh trước"
                right={sectionSaveBtn('episodes')}
              >
                <ClinicalRadioChips
                  label="Đã từng có đợt mày đay / phù mạch tương tự"
                  value={episodes.had_similar_previous_episodes ?? ''}
                  disabled={!editable}
                  onChange={(v) => onChangeField('episodes', 'had_similar_previous_episodes', v)}
                  options={YN}
                />

                {episodes.had_similar_previous_episodes === 'true' ? (
                  <ConditionalSubBox>
                    <View className="flex-row flex-wrap gap-4">
                      <View className="min-w-[160px] flex-1">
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
                      <View className="min-w-[160px] flex-1">
                        <UnitNumberInput
                          label="Số đợt trước"
                          unit="đợt"
                          min={0}
                          max={9999}
                          disabled={!editable}
                          value={episodes.previous_episode_count ?? ''}
                          onChange={(v) => onChangeField('episodes', 'previous_episode_count', v)}
                        />
                      </View>
                      <View className="min-w-[160px] flex-1">
                        <UnitNumberInput
                          label="Thời gian từ đợt gần nhất"
                          unit="tháng"
                          decimal
                          min={0}
                          max={99999}
                          disabled={!editable}
                          value={episodes.time_since_last_episode ?? ''}
                          onChange={(v) => onChangeField('episodes', 'time_since_last_episode', v)}
                        />
                      </View>
                    </View>

                    <ClinicalRadioChips
                      label="Kiểu diễn tiến"
                      value={episodes.episode_course ?? ''}
                      disabled={!editable}
                      onChange={(v) => onChangeField('episodes', 'episode_course', v)}
                      options={[
                        { value: 'Liên tục', label: 'Liên tục' },
                        { value: 'Từng đợt', label: 'Từng đợt' },
                        { value: 'Không rõ', label: 'Không rõ' },
                      ]}
                    />

                    <View className="gap-1.5">
                      <Text variant="caption" weight="semibold" tone="muted">
                        Biểu hiện các đợt trước
                      </Text>
                      <View className="flex-row flex-wrap gap-2">
                        <ClinicalCheckChip
                          label="Sẩn phù"
                          checked={episodes.wheal_manifestation === 'true'}
                          disabled={!editable}
                          onChange={(c) => onChangeField('episodes', 'wheal_manifestation', String(c))}
                        />
                        <ClinicalCheckChip
                          label="Phù mạch"
                          checked={episodes.angioedema_manifestation === 'true'}
                          disabled={!editable}
                          onChange={(c) =>
                            onChangeField('episodes', 'angioedema_manifestation', String(c))
                          }
                        />
                      </View>
                    </View>

                    <ClinicalRadioChips
                      label="Đã từng cấp cứu hoặc nhập viện"
                      value={episodes.previous_hospitalization ?? ''}
                      disabled={!editable}
                      onChange={(v) => onChangeField('episodes', 'previous_hospitalization', v)}
                      options={[
                        { value: 'Có', label: 'Có' },
                        { value: 'Không', label: 'Không' },
                        { value: 'Không rõ', label: 'Không rõ' },
                      ]}
                    />

                    {episodes.previous_hospitalization === 'Có' ? (
                      <View className="w-[220px]">
                        <UnitNumberInput
                          label="Số lần nhập viện"
                          unit="lần"
                          min={1}
                          max={9999}
                          disabled={!editable}
                          value={episodes.hospitalization_count ?? ''}
                          onChange={(v) => onChangeField('episodes', 'hospitalization_count', v)}
                        />
                      </View>
                    ) : null}

                    <TextField
                      label="Biểu hiện khác"
                      disabled={!editable}
                      value={episodes.other_manifestation_details ?? ''}
                      onChange={(v) => onChangeField('episodes', 'other_manifestation_details', v)}
                    />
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
                  no="3.1"
                  title="Bối cảnh dị ứng"
                  right={sectionSaveBtn('allergy')}
                >
                  <View className="flex-row flex-wrap gap-4">
                    <View className="min-w-[200px] flex-1">
                      <TextField
                        label="Thức ăn nghi ngờ"
                        disabled={!editable}
                        value={allergy.suspected_food ?? ''}
                        onChange={(v) => onChangeField('allergy', 'suspected_food', v)}
                      />
                    </View>
                    <View className="min-w-[200px] flex-1">
                      <TextField
                        label="Thuốc nghi ngờ"
                        disabled={!editable}
                        value={allergy.suspected_medication ?? ''}
                        onChange={(v) => onChangeField('allergy', 'suspected_medication', v)}
                      />
                    </View>
                    <View className="min-w-[200px] flex-1">
                      <TextField
                        label="Côn trùng nghi ngờ"
                        disabled={!editable}
                        value={allergy.suspected_insect ?? ''}
                        onChange={(v) => onChangeField('allergy', 'suspected_insect', v)}
                      />
                    </View>
                  </View>
                  <TextField
                    label="Yếu tố nghi ngờ khác"
                    multiline
                    disabled={!editable}
                    value={allergy.other_suspected_trigger ?? ''}
                    onChange={(v) => onChangeField('allergy', 'other_suspected_trigger', v)}
                  />
                </CollapsibleSectionCard>

                <CollapsibleSectionCard
                  no="3.2"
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
                    ).map(([k, lbl]) => (
                      <ClinicalCheckChip
                        key={k}
                        label={lbl}
                        checked={infection[k] === 'true'}
                        disabled={!editable}
                        onChange={(c) => onChangeField('infection', k, String(c))}
                      />
                    ))}
                  </View>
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

            {/* Tiền sử bản thân — bảng gọn từng dòng khớp 100% kiểu string/boolean BE */}
            <CollapsibleSectionCard
              no={isChronic ? '3.2' : '3.3'}
              title="Tiền sử bản thân"
              right={sectionSaveBtn('history')}
            >
              <View className="overflow-hidden rounded-card border border-border">
                {/* 1. Cơ địa (string CO/KHONG/KHONG_RO) */}
                <View className="flex-row flex-wrap items-start gap-4 border-b border-border/70 bg-surface px-4 py-3">
                  <View className="w-[210px] shrink-0 pt-1">
                    <Text variant="caption" weight="bold">
                      Tiền sử cơ địa
                    </Text>
                  </View>
                  <View className="min-w-0 flex-1 gap-2">
                    <ClinicalRadioChips
                      compact
                      value={history.tien_su_co_dia ?? ''}
                      disabled={!editable}
                      onChange={(v) => onChangeField('history', 'tien_su_co_dia', v)}
                      options={YNU}
                    />
                    {history.tien_su_co_dia === 'CO' ? (
                      <View className="gap-2 pt-1">
                        <View className="flex-row flex-wrap gap-2">
                          {(
                            [
                              ['co_dia_viem_da_co_dia', 'Viêm da cơ địa'],
                              ['co_dia_hen', 'Hen'],
                              ['co_dia_viem_mui_di_ung', 'Viêm mũi dị ứng'],
                              ['co_dia_khac', 'Cơ địa khác'],
                            ] as const
                          ).map(([k, lbl]) => (
                            <ClinicalCheckChip
                              key={k}
                              compact
                              label={lbl}
                              checked={history[k] === 'true'}
                              disabled={!editable}
                              onChange={(c) => onChangeField('history', k, String(c))}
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
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* 2. Dị ứng (string CO/KHONG/KHONG_RO) */}
                <View className="flex-row flex-wrap items-start gap-4 border-b border-border/70 bg-surface px-4 py-3">
                  <View className="w-[210px] shrink-0 pt-1">
                    <Text variant="caption" weight="bold">
                      Tiền sử dị ứng
                    </Text>
                  </View>
                  <View className="min-w-0 flex-1 gap-2">
                    <ClinicalRadioChips
                      compact
                      value={history.tien_su_di_ung ?? ''}
                      disabled={!editable}
                      onChange={(v) => onChangeField('history', 'tien_su_di_ung', v)}
                      options={YNU}
                    />
                    {history.tien_su_di_ung === 'CO' ? (
                      <View className="gap-2 pt-1">
                        {(
                          [
                            ['di_ung_thuoc', 'Thuốc', 'di_ung_thuoc_ghi_ro'],
                            ['di_ung_thuc_an', 'Thức ăn', 'di_ung_thuc_an_ghi_ro'],
                            ['di_ung_di_nguyen_khac', 'Dị nguyên khác', 'di_ung_di_nguyen_khac_ghi_ro'],
                          ] as const
                        ).map(([k, lbl, detailKey]) => (
                          <View key={k} className="gap-1.5">
                            <ClinicalCheckChip
                              compact
                              label={lbl}
                              checked={history[k] === 'true'}
                              disabled={!editable}
                              onChange={(c) => onChangeField('history', k, String(c))}
                            />
                            {history[k] === 'true' ? (
                              <TextField
                                placeholder={`Ghi rõ dị ứng ${lbl.toLowerCase()}…`}
                                disabled={!editable}
                                value={history[detailKey] ?? ''}
                                onChange={(v) => onChangeField('history', detailKey, v)}
                              />
                            ) : null}
                          </View>
                        ))}
                      </View>
                    ) : null}
                  </View>
                </View>

                {/* 3–7. 5 mục boolean chuẩn UpsertSelfHistoryRequest */}
                {(
                  [
                    ['tien_su_tuyen_giap', 'Bệnh lý tuyến giáp', 'tien_su_tuyen_giap_ghi_ro'],
                    ['tien_su_tu_mien', 'Bệnh tự miễn', 'tien_su_tu_mien_ghi_ro'],
                    ['tien_su_phan_ve', 'Phản vệ', 'tien_su_phan_ve_ghi_ro'],
                    ['tien_su_viem_nhiem_man', 'Viêm nhiễm mạn tính', 'tien_su_viem_nhiem_man_ghi_ro'],
                    ['tien_su_benh_khac', 'Bệnh lý khác', 'tien_su_benh_khac_ghi_ro'],
                  ] as const
                ).map(([k, lbl, detailKey], idx) => (
                  <View
                    key={k}
                    className={cn(
                      'flex-row flex-wrap items-start gap-4 bg-surface px-4 py-3',
                      idx < 4 && 'border-b border-border/70',
                    )}
                  >
                    <View className="w-[210px] shrink-0 pt-1">
                      <Text variant="caption" weight="bold">
                        {lbl}
                      </Text>
                    </View>
                    <View className="min-w-0 flex-1 gap-2">
                      <ClinicalRadioChips
                        compact
                        value={history[k] ?? ''}
                        disabled={!editable}
                        onChange={(v) => onChangeField('history', k, v)}
                        options={YN}
                      />
                      {history[k] === 'true' ? (
                        <TextField
                          placeholder="Ghi rõ…"
                          disabled={!editable}
                          value={history[detailKey] ?? ''}
                          onChange={(v) => onChangeField('history', detailKey, v)}
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </CollapsibleSectionCard>

            {/* Tiền sử gia đình & đã điều trị trước khám */}
            <CollapsibleSectionCard
              no={isChronic ? '3.3' : '3.4'}
              title="Tiền sử gia đình & Điều trị trước khám"
              right={sectionSaveBtn('record')}
            >
              <ClinicalRadioChips
                label="Đã điều trị trước lần khám này"
                value={rec.da_dieu_tri_truoc_kham ?? ''}
                disabled={!editable}
                onChange={(v) => onChangeField('record', 'da_dieu_tri_truoc_kham', v)}
                options={YN}
              />
              <ClinicalRadioChips
                label="Tiền sử gia đình có người mắc bệnh liên quan"
                value={rec.tien_su_gia_dinh ?? ''}
                disabled={!editable}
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
                  disabled={!editable}
                  value={rec.tien_su_gia_dinh_ghi_ro ?? ''}
                  onChange={(v) => onChangeField('record', 'tien_su_gia_dinh_ghi_ro', v)}
                />
              ) : null}
            </CollapsibleSectionCard>
          </View>
        );

      case 's4':
        return (
          <View className="gap-4">
            <CollapsibleSectionCard
              no="4.1"
              title={isChronic ? 'Sốt & Bất thường cơ quan' : 'Khám thực thể (Cấp tính)'}
              right={
                editable ? (
                  <View className="flex-row gap-2">
                    {isSectionDirty('visit') ? sectionSaveBtn('visit', 'Lưu sốt') : null}
                    {isChronic
                      ? sectionSaveBtn('findings', 'Lưu khám thực thể')
                      : sectionSaveBtn('acute_findings', 'Lưu khám cấp tính')}
                  </View>
                ) : undefined
              }
            >
              <View className="flex-row flex-wrap items-end gap-4">
                <ClinicalRadioChips
                  label="Có sốt khi khám"
                  value={visit.has_fever ?? ''}
                  disabled={!editable}
                  onChange={(v) => onChangeField('visit', 'has_fever', v)}
                  options={YN}
                />
                {visit.has_fever === 'true' ? (
                  <View className="w-[150px]">
                    <UnitNumberInput
                      label="Nhiệt độ"
                      unit="°C"
                      decimal
                      min={30}
                      max={45}
                      disabled={!editable}
                      value={visit.fever_temperature_c ?? ''}
                      onChange={(v) => onChangeField('visit', 'fever_temperature_c', v)}
                    />
                  </View>
                ) : null}
              </View>

              <Divider />

              {isChronic ? (
                <View className="gap-3">
                  <ClinicalRadioChips
                    label="Bất thường cơ quan khác"
                    value={findings.other_organ_abnormalities ?? ''}
                    disabled={!editable}
                    onChange={(v) => onChangeField('findings', 'other_organ_abnormalities', v)}
                    options={YN}
                  />
                  {findings.other_organ_abnormalities === 'true' ? (
                    <TextField
                      label="Ghi rõ bất thường cơ quan khác"
                      required
                      multiline
                      disabled={!editable}
                      value={findings.other_organ_abnormality_details ?? ''}
                      onChange={(v) =>
                        onChangeField('findings', 'other_organ_abnormality_details', v)
                      }
                    />
                  ) : null}
                </View>
              ) : (
                <View className="gap-4">
                  <ClinicalRadioChips
                    label="Hiện tại có sẩn phù"
                    value={acuteFindings.co_san_phu ?? ''}
                    disabled={!editable}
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
                  ).map(([flagKey, lbl, detailKey]) => (
                    <View key={flagKey} className="gap-2">
                      <ClinicalRadioChips
                        label={lbl}
                        value={acuteFindings[flagKey] ?? ''}
                        disabled={!editable}
                        onChange={(v) => onChangeField('acute_findings', flagKey, v)}
                        options={YN}
                      />
                      {acuteFindings[flagKey] === 'true' ? (
                        <ConditionalSubBox>
                          <TextField
                            label={`Mô tả ${lbl.toLowerCase()}`}
                            disabled={!editable}
                            value={acuteFindings[detailKey] ?? ''}
                            onChange={(v) => onChangeField('acute_findings', detailKey, v)}
                          />
                          {flagKey === 'trieu_chung_tieu_hoa' ? (
                            <View className="w-[160px]">
                              <UnitNumberInput
                                label="Số lần nôn"
                                unit="lần"
                                min={0}
                                max={100}
                                disabled={!editable}
                                value={acuteFindings.so_lan_non ?? ''}
                                onChange={(v) => onChangeField('acute_findings', 'so_lan_non', v)}
                              />
                            </View>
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
                </View>
              )}
            </CollapsibleSectionCard>

            <ConsultationVitalsStep
              examId={exam.exam_id}
              recordId={record.medical_record_id}
              editable={editable}
              sectionNo="4.2"
            />

            {!isChronic ? (
              <ConsultationLesionStep
                examId={exam.exam_id}
                recordId={record.medical_record_id}
                isAcute
                editable={editable}
                sectionNo="4.3"
              />
            ) : null}
          </View>
        );

      case 's5':
        return (
          <View className="gap-4">
            {remoteState.labs.isLoading ? (
              <Card padding="lg" className="items-center py-10">
                <Spinner />
              </Card>
            ) : remoteState.labs.isError ? (
              <Card padding="lg">
                <ErrorState onRetry={remoteState.labs.refetch} />
              </Card>
            ) : (
              <>
                <CollapsibleSectionCard
                  no="5.1"
                  title="Xét nghiệm tự miễn & đặc biệt"
                  right={sectionSaveBtn('labs', 'Lưu cận lâm sàng')}
                >
                  <View className="overflow-hidden rounded-card border border-border">
                    {/* ASST */}
                    <View className="flex-row flex-wrap items-start gap-4 border-b border-border/70 bg-surface px-4 py-3">
                      <View className="w-[240px] shrink-0 pt-1">
                        <Text variant="caption" weight="bold">
                          Test huyết thanh tự thân (ASST)
                        </Text>
                      </View>
                      <View className="min-w-0 flex-1 gap-2">
                        <ClinicalRadioChips
                          compact
                          value={labs.autologous_serum_skin_test_result ?? ''}
                          disabled={!editable}
                          onChange={(v) =>
                            onChangeField('labs', 'autologous_serum_skin_test_result', v)
                          }
                          options={LAB_3}
                        />
                        {labs.autologous_serum_skin_test_result === 'Duong tinh' ? (
                          <View className="w-[220px] pt-1">
                            <UnitNumberInput
                              label="Đường kính sẩn"
                              unit="mm"
                              decimal
                              min={0}
                              max={999}
                              disabled={!editable}
                              value={labs.asst_wheal_diameter_mm ?? ''}
                              onChange={(v) => onChangeField('labs', 'asst_wheal_diameter_mm', v)}
                            />
                          </View>
                        ) : null}
                      </View>
                    </View>

                    {(
                      [
                        ['basophil_activation_test_result', 'Basophil Activation Test (BAT)', LAB_3],
                        ['anti_tpo_ige_result', 'IgE kháng TPO', LAB_3],
                        ['anti_il24_ige_result', 'IgE kháng IL-24', LAB_3],
                        ['ana_hep2_result', 'ANA HEp-2', LAB_2],
                      ] as const
                    ).map(([k, lbl, opts], idx) => (
                      <View
                        key={k}
                        className={cn(
                          'flex-row flex-wrap items-center gap-4 bg-surface px-4 py-3',
                          idx < 3 && 'border-b border-border/70',
                        )}
                      >
                        <View className="w-[240px] shrink-0">
                          <Text variant="caption" weight="bold">
                            {lbl}
                          </Text>
                        </View>
                        <View className="min-w-0 flex-1">
                          <ClinicalRadioChips
                            compact
                            value={labs[k] ?? ''}
                            disabled={!editable}
                            onChange={(v) => onChangeField('labs', k, v)}
                            options={opts}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                </CollapsibleSectionCard>

                <CollapsibleSectionCard
                  no="5.2"
                  title="Chỉ số cận lâm sàng thường quy"
                  right={sectionSaveBtn('labs', 'Lưu cận lâm sàng')}
                >
                  <View className="-mx-2 flex-row flex-wrap">
                    {(
                      [
                        ['wbc', 'WBC', 'G/L'],
                        ['eosinophils', 'EO', 'G/L'],
                        ['basophils', 'BA', 'G/L'],
                        ['crp', 'CRP', 'mg/L'],
                        ['esr_1h', 'Máu lắng 1h', 'mm'],
                        ['esr_2h', 'Máu lắng 2h', 'mm'],
                        ['ft3', 'FT3', 'pmol/L'],
                        ['ft4', 'FT4', 'pmol/L'],
                        ['tsh', 'TSH', 'mIU/L'],
                        ['total_ige', 'IgE toàn phần', 'IU/mL'],
                        ['anti_tpo', 'Anti-TPO', 'IU/mL'],
                        ['neutrophils', 'NEU', '%'],
                        ['lymphocytes', 'LYM', '%'],
                        ['platelets', 'Tiểu cầu', 'G/L'],
                        ['acute_tryptase', 'Tryptase cấp', 'µg/L'],
                        ['baseline_tryptase', 'Tryptase nền', 'µg/L'],
                      ] as const
                    ).map(([k, lbl, unit]) => (
                      <View key={k} className="mb-3.5 w-1/3 px-2">
                        <UnitNumberInput
                          label={lbl}
                          unit={unit}
                          decimal
                          min={0}
                          max={999999}
                          disabled={!editable}
                          refRange={LAB_REFERENCE_RANGES[k]}
                          value={labs[k] ?? ''}
                          onChange={(v) => onChangeField('labs', k, v)}
                        />
                      </View>
                    ))}
                  </View>

                  <View className="flex-row flex-wrap gap-4">
                    <View className="min-w-[220px] flex-1">
                      <TextField
                        label="Siêu âm tuyến giáp"
                        disabled={!editable}
                        value={labs.thyroid_ultrasound ?? ''}
                        onChange={(v) => onChangeField('labs', 'thyroid_ultrasound', v)}
                      />
                    </View>
                    <View className="min-w-[220px] flex-1">
                      <TextField
                        label="Xét nghiệm khác"
                        disabled={!editable}
                        value={labs.other_tests ?? ''}
                        onChange={(v) => onChangeField('labs', 'other_tests', v)}
                      />
                    </View>
                  </View>
                  <TextField
                    label="Ghi chú cận lâm sàng"
                    multiline
                    disabled={!editable}
                    value={labs.other_lab_notes ?? ''}
                    onChange={(v) => onChangeField('labs', 'other_lab_notes', v)}
                  />
                </CollapsibleSectionCard>
              </>
            )}
          </View>
        );

      case 's6':
        if (!isChronic) {
          return (
            <CollapsibleSectionCard
              no="6"
              title="Chẩn đoán xác định (Cấp tính)"
              right={sectionSaveBtn('acute_diagnosis', 'Lưu chẩn đoán')}
            >
              <View className="flex-row flex-wrap gap-2">
                {(
                  [
                    ['nhap_vien', 'Cần nhập viện'],
                    ['cd_soc_phan_ve', 'Sốc phản vệ'],
                    ['cd_phan_ve', 'Phản vệ'],
                    ['cd_may_day_cap_nang', 'Mày đay cấp nặng'],
                    ['cd_may_day_cap_thong_thuong', 'Mày đay cấp thông thường'],
                    ['da_dieu_tri_benh_dot_nay', 'Đã điều trị đợt này trước khám'],
                  ] as const
                ).map(([k, lbl]) => (
                  <ClinicalCheckChip
                    key={k}
                    label={lbl}
                    checked={acuteDiag[k] === 'true'}
                    disabled={!editable}
                    onChange={(c) => onChangeField('acute_diagnosis', k, String(c))}
                  />
                ))}
              </View>

              <ClinicalRadioChips
                label="Có yếu tố nghi ngờ đợt này"
                value={acuteDiag.co_nghi_ngo_dot_nay ?? ''}
                disabled={!editable}
                onChange={(v) => onChangeField('acute_diagnosis', 'co_nghi_ngo_dot_nay', v)}
                options={YN}
              />
              {acuteDiag.co_nghi_ngo_dot_nay === 'true' ? (
                <ConditionalSubBox>
                  <View className="flex-row flex-wrap gap-4">
                    <View className="min-w-[200px] flex-1">
                      <TextField
                        label="Nhóm yếu tố nghi ngờ"
                        disabled={!editable}
                        value={acuteDiag.nhom_yeu_to_nghi_ngo ?? ''}
                        onChange={(v) => onChangeField('acute_diagnosis', 'nhom_yeu_to_nghi_ngo', v)}
                      />
                    </View>
                    <View className="min-w-[200px] flex-1">
                      <TextField
                        label="Tên yếu tố nghi ngờ"
                        disabled={!editable}
                        value={acuteDiag.ten_yeu_to_nghi_ngo ?? ''}
                        onChange={(v) => onChangeField('acute_diagnosis', 'ten_yeu_to_nghi_ngo', v)}
                      />
                    </View>
                  </View>
                </ConditionalSubBox>
              ) : null}

              <View className="flex-row flex-wrap gap-4">
                <View className="w-[180px]">
                  <UnitNumberInput
                    label="Tuổi lần đầu bị bệnh"
                    unit="tuổi"
                    min={0}
                    max={130}
                    disabled={!editable}
                    value={acuteDiag.tuoi_lan_dau_bi_benh ?? ''}
                    onChange={(v) => onChangeField('acute_diagnosis', 'tuoi_lan_dau_bi_benh', v)}
                  />
                </View>
                <View className="w-[200px]">
                  <UnitNumberInput
                    label="Số đợt mày đay cấp trước"
                    unit="đợt"
                    min={0}
                    max={999}
                    disabled={!editable}
                    value={acuteDiag.so_lan_may_day_cap_truoc ?? ''}
                    onChange={(v) =>
                      onChangeField('acute_diagnosis', 'so_lan_may_day_cap_truoc', v)
                    }
                  />
                </View>
              </View>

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

        return (
          <View className="gap-4">
            <CollapsibleSectionCard
              no="6.1"
              title="Chẩn đoán chính"
              right={sectionSaveBtn('diagnosis', 'Lưu chẩn đoán')}
            >
              <ClinicalRadioChips
                vertical
                value={diag.chan_doan_chinh ?? ''}
                disabled={!editable}
                onChange={(v) => onChangeField('diagnosis', 'chan_doan_chinh', v)}
                options={Object.entries(diagnosisLabels).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </CollapsibleSectionCard>

            {diag.chan_doan_chinh?.includes('CSU') ? (
              <CollapsibleSectionCard
                no="6.2"
                title="Phân nhóm CSU"
                right={sectionSaveBtn('diagnosis', 'Lưu chẩn đoán')}
              >
                <ClinicalRadioChips
                  value={diag.phan_nhom_csu ?? ''}
                  disabled={!editable}
                  onChange={(v) => onChangeField('diagnosis', 'phan_nhom_csu', v)}
                  options={[
                    { value: 'CSU Type I', label: 'CSU Type I' },
                    { value: 'CSU Type IIb', label: 'CSU Type IIb' },
                    { value: 'Chong lap Type I + Type IIb', label: 'Chồng lấp Type I + Type IIb' },
                    { value: 'Khong xac dinh', label: 'Không xác định' },
                  ]}
                />
                <View className="rounded-input bg-bg/70 px-3.5 py-2.5">
                  <Text variant="tiny" tone="muted">
                    Tham khảo Mục 5: ASST{' '}
                    <Text variant="tiny" weight="bold">
                      {labResultShort(labs.autologous_serum_skin_test_result)}
                    </Text>{' '}
                    · BAT{' '}
                    <Text variant="tiny" weight="bold">
                      {labResultShort(labs.basophil_activation_test_result)}
                    </Text>{' '}
                    · Anti-TPO{' '}
                    <Text variant="tiny" weight="bold">
                      {labs.anti_tpo || '—'}
                    </Text>{' '}
                    · IgE{' '}
                    <Text variant="tiny" weight="bold">
                      {labs.total_ige || '—'}
                    </Text>
                  </Text>
                </View>
              </CollapsibleSectionCard>
            ) : null}

            {diag.chan_doan_chinh?.includes('CIndU') ? (
              <CollapsibleSectionCard
                no="6.3"
                title="Phân nhóm CIndU"
                right={sectionSaveBtn('diagnosis', 'Lưu chẩn đoán')}
              >
                {positiveStimTests.length > 0 ? (
                  <View className="flex-row items-center gap-2.5 rounded-input border border-success/40 bg-success-soft px-3.5 py-2.5">
                    <Icon as={CheckCircle2} size={16} color="success" />
                    <Text variant="caption" className="flex-1 text-success-strong">
                      Test kích thích dương tính (Mục 2.4):{' '}
                      <Text variant="caption" weight="bold" className="text-success-strong">
                        {positiveStimTests.join(', ')}
                      </Text>
                    </Text>
                  </View>
                ) : null}

                <View className="flex-row flex-wrap gap-2">
                  {(
                    [
                      ['chung_da_ve_noi', 'Chứng da vẽ nổi'],
                      ['may_day_cholinergic', 'Cholinergic'],
                      ['may_day_do_lanh', 'Do lạnh'],
                      ['may_day_adrenergic', 'Adrenergic'],
                      ['may_day_do_nuoc', 'Do nước'],
                      ['may_day_do_anh_sang', 'Do ánh sáng'],
                      ['may_day_cam_ung_khac', 'Cảm ứng khác'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <ClinicalCheckChip
                      key={k}
                      label={lbl}
                      checked={diag[k] === 'true'}
                      disabled={!editable}
                      onChange={(c) => onChangeField('diagnosis', k, String(c))}
                    />
                  ))}
                </View>

                {diag.may_day_cam_ung_khac === 'true' ? (
                  <TextField
                    label="Ghi rõ thể cảm ứng khác"
                    required
                    disabled={!editable}
                    value={diag.may_day_cam_ung_khac_ghi_ro ?? ''}
                    onChange={(v) => onChangeField('diagnosis', 'may_day_cam_ung_khac_ghi_ro', v)}
                  />
                ) : null}
              </CollapsibleSectionCard>
            ) : null}
          </View>
        );

      case 's7':
        return (
          <ConsultationTreatmentStep
            recordId={record.medical_record_id}
            examId={exam.exam_id}
            editable={editable}
          />
        );

      case 's8':
        return (
          <CollapsibleSectionCard
            no={currentMeta.no}
            title="Hẹn khám lại"
            right={sectionSaveBtn('visit', 'Lưu lịch hẹn')}
          >
            <View className="flex-row flex-wrap items-end gap-5">
              <View className="w-[260px]">
                <DateField
                  label="Ngày hẹn tái khám"
                  disabled={!editable}
                  value={visit.follow_up_date || null}
                  onChange={(v) => onChangeField('visit', 'follow_up_date', v)}
                  minDate={parseApiDate(visit.exam_date) ?? undefined}
                />
              </View>
              <View className="min-w-0 flex-1 gap-1.5">
                <Text variant="caption" weight="semibold" tone="muted">
                  Chọn nhanh từ ngày khám
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {QUICK_FOLLOWUP_DAYS.map((opt) => (
                    <Button
                      key={opt.days}
                      title={opt.label}
                      size="sm"
                      variant="soft"
                      disabled={!editable}
                      onPress={() =>
                        onChangeField('visit', 'follow_up_date', addDaysIso(visit.exam_date, opt.days))
                      }
                    />
                  ))}
                </View>
                {visit.follow_up_date ? (
                  <Text variant="tiny" tone="muted">
                    {formatDate(visit.follow_up_date)} ({daysUntilLabel(visit.follow_up_date)})
                  </Text>
                ) : null}
              </View>
            </View>

            {visit.follow_up_date && hasStopInstructions ? (
              <View className="flex-row items-center gap-2.5 rounded-input border border-warning/45 bg-warning-soft px-3.5 py-2.5">
                <Icon as={AlertTriangle} size={16} color="warning" />
                <Text variant="caption" weight="semibold" className="flex-1 text-warning-strong">
                  Đơn thuốc có lịch ngừng thuốc trước ngày tái khám (Mục 7.2).
                </Text>
              </View>
            ) : null}
          </CollapsibleSectionCard>
        );

      case 's9':
        return (
          <View className="gap-4">
            <CollapsibleSectionCard
              no={currentMeta.no}
              title="Tóm tắt buổi khám, hướng xử trí & dặn dò"
              right={
                editable ? (
                  <View className="flex-row items-center gap-2">
                    <Button
                      title="Tạo tóm tắt tự động"
                      size="sm"
                      variant="soft"
                      leftIcon={Sparkles}
                      onPress={onRequestAutoSummary}
                    />
                    {sectionSaveBtn('visit', 'Lưu kết thúc khám')}
                  </View>
                ) : undefined
              }
            >
              <ClinicalRadioChips
                label="Trạng thái phiên khám"
                value={visit.status ?? 'draft'}
                allowDeselect={false}
                disabled={!editable}
                onChange={(v) => onChangeField('visit', 'status', v)}
                options={[
                  { value: 'draft', label: 'Đang khám (nháp)' },
                  { value: 'completed', label: 'Đã hoàn tất' },
                ]}
              />

              <TextField
                label="Tóm tắt buổi khám"
                multiline
                disabled={!editable}
                placeholder="Diễn tiến, điểm số, cận lâm sàng nổi bật, chẩn đoán..."
                value={visit.visit_summary ?? ''}
                onChange={(v) => onChangeField('visit', 'visit_summary', v)}
              />
              <TextField
                label="Hướng xử trí lần sau"
                multiline
                disabled={!editable}
                value={visit.next_visit_plan ?? ''}
                onChange={(v) => onChangeField('visit', 'next_visit_plan', v)}
              />
              <TextField
                label="Dặn dò bệnh nhân"
                multiline
                disabled={!editable}
                value={visit.instructions ?? ''}
                onChange={(v) => onChangeField('visit', 'instructions', v)}
              />

              <Divider />
              <View className="flex-row justify-end">
                <Button
                  title="Xem bệnh án & Chốt hồ sơ"
                  size="sm"
                  variant="outline"
                  leftIcon={ClipboardCheck}
                  onPress={onOpenRecordDetail}
                />
              </View>
            </CollapsibleSectionCard>

            <CollapsibleSectionCard title="Tiến độ các mục khám">
              <View className="-mx-1.5 flex-row flex-wrap">
                {steps.map((s) => (
                  <View key={s.id} className="mb-2.5 w-1/3 px-1.5">
                    <Pressable
                      onPress={() => onSelectStep(s.id)}
                      className="flex-row items-center justify-between gap-2 rounded-input border border-border bg-bg/60 px-3 py-2.5 hover:border-primary hover:bg-primary-soft/35"
                    >
                      <Text variant="caption" weight="medium" numberOfLines={1} className="min-w-0 flex-1">
                        {s.no}. {s.title}
                      </Text>
                      <Text
                        variant="tiny"
                        weight="semibold"
                        tone={s.skipped ? 'muted' : s.dirty ? 'warning' : 'primary'}
                      >
                        {s.skipped
                          ? 'bỏ qua'
                          : s.dirty
                            ? 'nháp'
                            : s.total
                              ? `${s.filled ?? 0}/${s.total}`
                              : '—'}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </CollapsibleSectionCard>
          </View>
        );
    }
  };

  return (
    <View className="flex-row items-start gap-5">
      {/* Stepper dọc bên trái */}
      <Card padding="sm" className="w-[244px] shrink-0 gap-1">
        <View className="px-2.5 pb-2 pt-1.5">
          <View className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <View
              className="h-full rounded-full bg-primary"
              style={{ width: `${Math.min(100, Math.max(0, overallPercent))}%` }}
            />
          </View>
          <Text variant="tiny" weight="semibold" tone="muted" className="mt-1.5">
            Hoàn thành {overallPercent}% ({overallFilled}/{overallTotal})
          </Text>
        </View>

        {steps.map((s) => {
          const active = s.id === activeStep;
          const pct = s.total ? (s.filled ?? 0) / s.total : 0;
          const dotColor = s.dirty
            ? 'bg-warning'
            : pct >= 0.999
              ? 'bg-success-strong'
              : pct > 0
                ? 'bg-warning'
                : 'bg-border';
          return (
            <View key={s.id}>
              {s.group ? (
                <Text
                  variant="tiny"
                  weight="bold"
                  tone="muted"
                  className="px-2.5 pb-1 pt-2.5 uppercase tracking-wider"
                >
                  {s.group}
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => onSelectStep(s.id)}
                className={cn(
                  'flex-row items-center gap-2 rounded-input py-2 pr-2.5',
                  s.indented ? 'pl-4' : 'pl-2.5',
                  active ? 'bg-primary-soft' : 'hover:bg-bg',
                  s.skipped && 'opacity-45',
                )}
              >
                <Text
                  variant="tiny"
                  weight="bold"
                  tone={active ? 'primary' : 'muted'}
                  className="w-[26px] shrink-0"
                >
                  {s.no}
                </Text>
                <Text
                  variant="caption"
                  weight={active ? 'bold' : 'medium'}
                  tone={active ? 'primary' : 'default'}
                  numberOfLines={1}
                  className="min-w-0 flex-1"
                >
                  {s.title}
                </Text>
                {s.skipped ? (
                  <Text variant="tiny" tone="muted">
                    bỏ qua
                  </Text>
                ) : (
                  <View className="flex-row items-center gap-1">
                    <View className={cn('h-1.5 w-1.5 rounded-full', dotColor)} />
                    {s.total ? (
                      <Text variant="tiny" tone="muted">
                        {s.filled ?? 0}/{s.total}
                      </Text>
                    ) : null}
                  </View>
                )}
              </Pressable>
            </View>
          );
        })}
      </Card>

      {/* Nội dung bước bên phải */}
      <View className="min-w-0 flex-1 gap-4">
        <View className="flex-row items-baseline gap-2.5">
          <Text variant="h2">
            {currentMeta.no}. {currentMeta.title}
          </Text>
          <Text variant="caption" tone="muted">
            {isChronic ? 'Bệnh án mạn tính' : 'Bệnh án cấp tính'}
          </Text>
        </View>
        {renderStepContent()}
      </View>
    </View>
  );
}
