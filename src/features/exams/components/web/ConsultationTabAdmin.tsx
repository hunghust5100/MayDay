import { CreditCard, FileText, Save, Search, UserRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { ClinicalForm, useTemplate, type ClinicalTemplate, type FormValues } from '@/features/dynamic-form';
import { useRecord, type MedicalRecord, type RecordAnswer } from '@/features/medical-records';
import { QuestionImageField, useRecordImages } from '@/features/media';
import type { Patient } from '@/features/patients';
import { occupationLabel } from '@/features/profile';
import { genderLabel } from '@/shared/constants';
import { DateField, TextField } from '@/shared/form';
import { colors } from '@/shared/theme';
import {
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  InfoGrid,
  Spinner,
  Text,
  WebStatusPill,
} from '@/shared/ui';
import { cn, formatDate, formatPhone, removeDiacritics, toApiDate } from '@/shared/utils';

import type { ExamItem } from '../../types';
import { ClinicalRadioChips, CollapsibleSectionCard } from './ClinicalWebPrimitives';

function toFormValues(answers: RecordAnswer[], template: ClinicalTemplate): FormValues {
  const values: FormValues = {};
  const allQuestions = template.sections.flatMap((s) => s.questions);
  for (const answer of answers) {
    const q = allQuestions.find((item) => item.question_id === answer.question_id);
    if (!q) continue;
    const raw = answer.answer_value ?? answer.answer_text ?? null;
    values[answer.question_id] = (
      typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? null : raw
    ) as FormValues[string];
  }
  return values;
}

function calcAge(birthDate?: string | null, yearOfBirth?: number | null): number | null {
  const now = new Date();
  if (birthDate) {
    const d = new Date(birthDate);
    if (!Number.isNaN(d.getTime())) {
      let a = now.getFullYear() - d.getFullYear();
      const m = now.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a -= 1;
      return a;
    }
  }
  if (yearOfBirth != null) return now.getFullYear() - yearOfBirth;
  return null;
}

const INSURANCE_OUTCOME_OPTIONS = [
  { value: 'Khoi benh', label: 'Khỏi bệnh' },
  { value: 'Do', label: 'Đỡ' },
  { value: 'Khong do', label: 'Không đỡ' },
  { value: 'Nang hon', label: 'Nặng hơn' },
  { value: 'Bien chung', label: 'Biến chứng' },
  { value: 'Chet', label: 'Tử vong' },
];

export type ConsultationTabAdminProps = {
  record: MedicalRecord;
  exam: ExamItem;
  visits: readonly ExamItem[];
  patient?: Patient;
  patientLoading: boolean;
  patientError: unknown;
  onRetryPatient: () => void;
  editable: boolean;
  recordValues: Record<string, string>;
  findingsValues: Record<string, string>;
  onChangeRecord: (key: string, value: string) => void;
  onChangeFindings: (key: string, value: string) => void;
  recordDirty: boolean;
  findingsDirty: boolean;
  saving: boolean;
  onSaveRecord: () => void;
  onSaveFindings: () => void;
  onOpenRecordDetail: () => void;
};

/**
 * Tab A — Hành chính, BHYT, Chẩn đoán trước/ban đầu/tái khám & Dữ liệu tự khai của bệnh nhân.
 * Thông tin hành chính/BHYT là read-only đúng quyền BE (GET /doctor/patients/{id}).
 */
export function ConsultationTabAdmin({
  record,
  exam,
  visits,
  patient,
  patientLoading,
  patientError,
  onRetryPatient,
  editable,
  recordValues,
  findingsValues,
  onChangeRecord,
  onChangeFindings,
  recordDirty,
  findingsDirty,
  saving,
  onSaveRecord,
  onSaveFindings,
  onOpenRecordDetail,
}: ConsultationTabAdminProps) {
  const [diagSubTab, setDiagSubTab] = useState<'referral' | 'initial' | 'followup'>('referral');
  const [selfSearch, setSelfSearch] = useState('');

  const { answers } = useRecord(record.medical_record_id);
  const templateQuery = useTemplate(record.template_id ?? undefined);
  const answerRows = useMemo(() => answers.data ?? [], [answers.data]);
  const linkedImages = useRecordImages(answerRows);

  const selfValues = useMemo(
    () => (templateQuery.data ? toFormValues(answerRows, templateQuery.data) : {}),
    [answerRows, templateQuery.data],
  );

  const filteredTemplate = useMemo(() => {
    if (!templateQuery.data) return undefined;
    const key = removeDiacritics(selfSearch.trim());
    if (!key) return templateQuery.data;
    const matchedSections = templateQuery.data.sections
      .map((sec) => {
        if (removeDiacritics(sec.title).includes(key)) return sec;
        const qs = sec.questions.filter((q) =>
          removeDiacritics(`${q.question_text} ${q.question_id}`).includes(key),
        );
        return qs.length > 0 ? { ...sec, questions: qs } : null;
      })
      .filter((s): s is ClinicalTemplate['sections'][number] => s !== null);
    return { ...templateQuery.data, sections: matchedSections };
  }, [selfSearch, templateQuery.data]);

  const address = patient
    ? [patient.hamlet_address, patient.commune_address, patient.city_address].filter(Boolean).join(', ')
    : '';
  const age = calcAge(patient?.birth_date, patient?.year_of_birth);
  const bhytValidUntil = patient?.health_insurance_validate ?? null;
  const bhytExpired = bhytValidUntil ? bhytValidUntil.slice(0, 10) < toApiDate(new Date()) : false;

  const isChronic = record.record_type === 'MAN';

  return (
    <View className="gap-4">
      {/* 1. Thông tin hành chính & BHYT (Read-only từ GET /doctor/patients/{id}) */}
      <CollapsibleSectionCard title="Thông tin hành chính & BHYT">
        {patientLoading && !patient ? (
          <Spinner className="my-4" />
        ) : patientError && !patient ? (
          <ErrorState onRetry={onRetryPatient} />
        ) : patient ? (
          <View className="gap-4">
            <InfoGrid
              columns={3}
              items={[
                { label: 'Họ và tên', value: patient.full_name },
                { label: 'Mã bệnh nhân', value: `#${patient.user_id}` },
                { label: 'Mã HIS', value: patient.his_code || '—' },
                { label: 'Giới tính', value: genderLabel(patient.gender) ?? '—' },
                {
                  label: 'Ngày / năm sinh',
                  value: `${
                    patient.birth_date
                      ? formatDate(patient.birth_date)
                      : (patient.year_of_birth ?? '—')
                  }${age != null ? ` (${age} tuổi)` : ''}`,
                },
                { label: 'Số điện thoại', value: formatPhone(patient.phone) || '—' },
                {
                  label: 'Nghề nghiệp',
                  value: occupationLabel(patient.career) ?? patient.career ?? '—',
                },
                { label: 'Dân tộc', value: patient.ethnic || '—' },
                { label: 'Nơi làm việc', value: patient.work_place || '—' },
                { label: 'Địa chỉ', value: address || '—' },
                { label: 'Người nhà', value: patient.next_of_kin_name || '—' },
                {
                  label: 'SĐT người nhà',
                  value: patient.next_of_kin_phone ? formatPhone(patient.next_of_kin_phone) : '—',
                },
              ]}
            />

            <Divider />

            <View className="flex-row flex-wrap items-center justify-between gap-4 rounded-card border border-border bg-bg/60 p-4">
              <View className="flex-row items-center gap-2.5">
                <View className="h-9 w-9 items-center justify-center rounded-input bg-primary-soft">
                  <Icon as={CreditCard} size={18} color="primary-strong" />
                </View>
                <View>
                  <Text variant="tiny" tone="muted">
                    Số thẻ BHYT
                  </Text>
                  <Text variant="label" weight="bold">
                    {patient.health_insurance_number || 'Chưa cập nhật'}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-3">
                <View>
                  <Text variant="tiny" tone="muted">
                    Giá trị đến
                  </Text>
                  <Text variant="caption" weight="semibold">
                    {bhytValidUntil ? formatDate(bhytValidUntil) : 'Chưa cập nhật'}
                  </Text>
                </View>
                {bhytValidUntil ? (
                  <WebStatusPill
                    label={bhytExpired ? 'Hết hạn' : 'Còn hiệu lực'}
                    tone={bhytExpired ? 'danger' : 'success'}
                  />
                ) : null}
              </View>
            </View>
          </View>
        ) : (
          <View className="flex-row items-center gap-2">
            <Icon as={UserRound} size={16} color="muted" />
            <Text variant="caption" tone="muted">
              Không tìm thấy thông tin hành chính bệnh nhân.
            </Text>
          </View>
        )}
      </CollapsibleSectionCard>

      {/* 2. Thời gian điều trị, Chẩn đoán trước/ban đầu/tái khám & Kết quả BHYT */}
      <CollapsibleSectionCard
        title="Thời gian điều trị & Chẩn đoán"
        right={
          editable ? (
            <View className="flex-row items-center gap-2">
              {recordDirty ? (
                <Button
                  title="Lưu thông tin hồ sơ"
                  size="sm"
                  leftIcon={Save}
                  loading={saving}
                  onPress={onSaveRecord}
                />
              ) : null}
              {isChronic && findingsDirty ? (
                <Button
                  title="Lưu chẩn đoán tái khám"
                  size="sm"
                  variant="soft"
                  leftIcon={Save}
                  loading={saving}
                  onPress={onSaveFindings}
                />
              ) : null}
            </View>
          ) : undefined
        }
      >
        <View className="flex-row flex-wrap gap-4">
          <View className="min-w-[200px] flex-1">
            <DateField
              label="Ngày khám lần đầu"
              disabled={!editable}
              value={recordValues.thoi_diem_kham_lan_dau?.slice(0, 10) || null}
              onChange={(v) => onChangeRecord('thoi_diem_kham_lan_dau', v)}
            />
          </View>
          <View className="min-w-[200px] flex-1">
            <DateField
              label="Bắt đầu điều trị ngoại trú"
              disabled={!editable}
              value={recordValues.ngay_bat_dau_dieu_tri_ngoai_tru || null}
              onChange={(v) => onChangeRecord('ngay_bat_dau_dieu_tri_ngoai_tru', v)}
            />
          </View>
          <View className="min-w-[200px] flex-1">
            <DateField
              label="Kết thúc điều trị ngoại trú"
              disabled={!editable}
              value={recordValues.ngay_ket_thuc_dieu_tri_ngoai_tru || null}
              onChange={(v) => onChangeRecord('ngay_ket_thuc_dieu_tri_ngoai_tru', v)}
            />
          </View>
        </View>

        <Divider />

        {/* Subtabs Chẩn đoán tuyến trước / Ban đầu / Tái khám */}
        <View className="gap-3">
          <View className="flex-row self-start rounded-input bg-surface-2 p-1">
            {(
              [
                ['referral', 'Chẩn đoán tuyến trước', Boolean(recordValues.chan_doan_tuyen_truoc)],
                ['initial', 'Chẩn đoán ban đầu', Boolean(recordValues.chan_doan_ban_dau_phong_kham)],
                [
                  'followup',
                  'Chẩn đoán tái khám',
                  Boolean(findingsValues.chan_doan_tai_kham),
                ],
              ] as const
            ).map(([key, label, filled]) => {
              const active = diagSubTab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setDiagSubTab(key)}
                  className={cn(
                    'flex-row items-center gap-1.5 rounded-[9px] px-3.5 py-2',
                    active ? 'bg-surface' : 'hover:bg-surface/60',
                  )}
                >
                  <Text
                    variant="caption"
                    weight="semibold"
                    tone={active ? 'primary' : 'muted'}
                  >
                    {label}
                  </Text>
                  {filled ? <View className="h-1.5 w-1.5 rounded-full bg-success-strong" /> : null}
                </Pressable>
              );
            })}
          </View>

          {diagSubTab === 'referral' ? (
            <TextField
              label="Chẩn đoán tuyến trước"
              multiline
              disabled={!editable}
              placeholder="Chẩn đoán của cơ sở chuyển tuyến..."
              value={recordValues.chan_doan_tuyen_truoc ?? ''}
              onChange={(v) => onChangeRecord('chan_doan_tuyen_truoc', v)}
            />
          ) : diagSubTab === 'initial' ? (
            <TextField
              label="Chẩn đoán ban đầu tại phòng khám"
              multiline
              disabled={!editable}
              placeholder="Chẩn đoán ban đầu khi tiếp nhận..."
              value={recordValues.chan_doan_ban_dau_phong_kham ?? ''}
              onChange={(v) => onChangeRecord('chan_doan_ban_dau_phong_kham', v)}
            />
          ) : (
            <View className="gap-3">
              {isChronic ? (
                <TextField
                  label={`Chẩn đoán tái khám · Lần ${exam.visit_number ?? exam.exam_id}`}
                  multiline
                  disabled={!editable}
                  placeholder="Nhập chẩn đoán cho lần tái khám hiện tại..."
                  value={findingsValues.chan_doan_tai_kham ?? ''}
                  onChange={(v) => onChangeFindings('chan_doan_tai_kham', v)}
                />
              ) : (
                <Text variant="caption" tone="muted">
                  Hồ sơ mày đay cấp cập nhật chẩn đoán ở Mục Chẩn đoán cấp tính (Tab B).
                </Text>
              )}

              {visits.length > 0 ? (
                <View className="gap-1.5 rounded-card border border-border bg-bg/60 p-3">
                  <Text variant="tiny" weight="semibold" tone="muted">
                    Các lần khám của hồ sơ #{record.medical_record_id}
                  </Text>
                  {visits.map((v) => (
                    <Text key={v.exam_id} variant="caption" tone="muted">
                      • Lần {v.visit_number ?? v.exam_id}
                      {v.exam_date ? ` (${formatDate(v.exam_date)})` : ''}:{' '}
                      {String(v.clinical_findings?.follow_up_diagnosis || v.visit_summary || 'Chưa ghi nhận')}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          )}
        </View>

        <ClinicalRadioChips
          label="Kết quả điều trị BHYT"
          value={recordValues.ket_qua_dieu_tri_bao_hiem ?? ''}
          disabled={!editable}
          onChange={(v) => onChangeRecord('ket_qua_dieu_tri_bao_hiem', v)}
          options={INSURANCE_OUTCOME_OPTIONS}
        />
      </CollapsibleSectionCard>

      {/* 3. Dữ liệu tự khai của bệnh nhân */}
      <CollapsibleSectionCard
        title="Dữ liệu tự khai của bệnh nhân"
        right={
          <Button
            title="Mở toàn bộ hồ sơ"
            size="sm"
            variant="outline"
            leftIcon={FileText}
            onPress={onOpenRecordDetail}
          />
        }
      >
        {!record.template_id ? (
          <Card padding="md" className="bg-bg/60">
            <Text variant="caption" tone="muted">
              Hồ sơ này không gắn mẫu phiếu tự khai động.
            </Text>
          </Card>
        ) : answers.isLoading || templateQuery.isLoading ? (
          <Spinner className="my-6" />
        ) : answers.isError || templateQuery.isError || !templateQuery.data ? (
          <ErrorState
            onRetry={() => {
              void answers.refetch();
              void templateQuery.refetch();
            }}
          />
        ) : (
          <View className="gap-4">
            <View className="flex-row flex-wrap items-center justify-between gap-3">
              <Text variant="label" weight="semibold">
                {templateQuery.data.name}
              </Text>
              <View className="w-[280px] flex-row items-center gap-2 rounded-input border border-border bg-bg px-3 py-1.5">
                <Icon as={Search} size={15} color="muted" />
                <TextInput
                  value={selfSearch}
                  onChangeText={setSelfSearch}
                  placeholder="Tìm câu hỏi trong phiếu tự khai…"
                  placeholderTextColor={colors.subtle}
                  className="min-w-0 flex-1 font-sans text-sm text-text"
                />
              </View>
            </View>

            {filteredTemplate && filteredTemplate.sections.length === 0 ? (
              <Text variant="caption" tone="muted" className="py-4 text-center">
                Không tìm thấy câu hỏi phù hợp từ khóa.
              </Text>
            ) : (
              <ClinicalForm
                readOnly
                template={filteredTemplate ?? templateQuery.data}
                actor="doctor"
                values={selfValues}
                onChange={() => {}}
                errors={{}}
                renderAttachments={
                  linkedImages.loading
                    ? undefined
                    : (question) => (
                        <QuestionImageField
                          question={question}
                          answer={selfValues[question.question_id]}
                          images={linkedImages.images[question.question_id]}
                          onChange={() => {}}
                          editable={false}
                          context={{
                            medical_record_id: record.medical_record_id,
                            question_id: question.question_id,
                          }}
                        />
                      )
                }
              />
            )}
          </View>
        )}
      </CollapsibleSectionCard>
    </View>
  );
}
