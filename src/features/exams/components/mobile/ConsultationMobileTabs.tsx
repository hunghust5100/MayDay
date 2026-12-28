import { Image } from 'expo-image';
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  Camera,
  CreditCard,
  ExternalLink,
  FileText,
  Save,
  Search,
  Stethoscope,
  UserRound,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { canUploadMedia, useSession } from '@/core/auth';
import { ClinicalForm, useTemplate, type ClinicalTemplate, type FormValues } from '@/features/dynamic-form';
import { useRecord, type MedicalRecord, type RecordAnswer } from '@/features/medical-records';
import { MediaUploadPanel, QuestionImageField, useMedia, useRecordImages } from '@/features/media';
import type { Patient } from '@/features/patients';
import { occupationLabel } from '@/features/profile';
import { genderLabel } from '@/shared/constants';
import { DateField, TextField } from '@/shared/form';
import { colors } from '@/shared/theme';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  ImageViewer,
  InfoRow,
  SegmentedControl,
  Spinner,
  Text,
} from '@/shared/ui';
import { formatDate, formatPhone, parseApiDate, removeDiacritics, startOfDay, toApiDate } from '@/shared/utils';

import type { ExamItem } from '../../types';
import { PreVisitReportCard } from '../PreVisitReportCard';
import { ClinicalRadioChips, CollapsibleSectionCard } from '../web/ClinicalWebPrimitives';
import { CreateExamSheet } from './ExamSheets';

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

const INSURANCE_OUTCOME_OPTIONS = [
  { value: 'Khoi benh', label: 'Khỏi bệnh' },
  { value: 'Do', label: 'Đỡ' },
  { value: 'Khong do', label: 'Không đỡ' },
  { value: 'Nang hon', label: 'Nặng hơn' },
  { value: 'Bien chung', label: 'Biến chứng' },
  { value: 'Chet', label: 'Tử vong' },
];

function daysUntilLabel(dateStr?: string): string {
  const target = parseApiDate(dateStr);
  if (!target) return '';
  const diff = Math.round(
    (startOfDay(target).getTime() - startOfDay(new Date()).getTime()) / 86400000,
  );
  if (diff === 0) return 'Hôm nay';
  return diff > 0 ? `Còn ${diff} ngày` : `Quá ${Math.abs(diff)} ngày`;
}

/** Tab A — Hành chính, BHYT, Chẩn đoán trước/ban đầu/tái khám & Dữ liệu tự khai trên Mobile. */
export function ConsultationMobileAdminTab({
  record,
  exam,
  patient,
  patientLoading,
  patientError,
  onRetryPatient,
  editable,
  isChronic,
  recordValues,
  findingsValues,
  onChangeRecord,
  onChangeFindings,
  recordDirty,
  findingsDirty,
  saving,
  onSaveRecord,
  onSaveFindings,
  onOpenPatient,
  onOpenRecordDetail,
}: {
  record: MedicalRecord;
  exam: ExamItem;
  patient?: Patient;
  patientLoading: boolean;
  patientError: unknown;
  onRetryPatient: () => void;
  editable: boolean;
  isChronic: boolean;
  recordValues: Record<string, string>;
  findingsValues: Record<string, string>;
  onChangeRecord: (key: string, value: string) => void;
  onChangeFindings: (key: string, value: string) => void;
  recordDirty: boolean;
  findingsDirty: boolean;
  saving: boolean;
  onSaveRecord: () => void;
  onSaveFindings: () => void;
  onOpenPatient: () => void;
  onOpenRecordDetail: () => void;
}) {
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

  const bhytValidUntil = patient?.health_insurance_validate ?? null;
  const bhytExpired = bhytValidUntil ? bhytValidUntil.slice(0, 10) < toApiDate(new Date()) : false;
  const address = [patient?.hamlet_address, patient?.commune_address, patient?.city_address]
    .filter(Boolean)
    .join(', ');

  return (
    <View className="gap-3.5">
      <CollapsibleSectionCard
        no="A1"
        title="Hành chính & BHYT"
        right={
          <Button
            title="Hồ sơ BN"
            size="sm"
            variant="ghost"
            leftIcon={UserRound}
            onPress={onOpenPatient}
          />
        }
      >
        {patientLoading ? (
          <Spinner />
        ) : patientError ? (
          <ErrorState
            description={getErrorMessage(patientError)}
            onRetry={onRetryPatient}
          />
        ) : !patient ? (
          <Text variant="caption" tone="muted">
            Chưa có thông tin hành chính.
          </Text>
        ) : (
          <View className="gap-1.5">
            {patient.his_code ? <InfoRow label="Mã HIS" value={patient.his_code} /> : null}
            <InfoRow
              label="Ngày sinh"
              value={
                patient.birth_date
                  ? formatDate(patient.birth_date)
                  : patient.year_of_birth != null
                    ? String(patient.year_of_birth)
                    : '—'
              }
            />
            <InfoRow label="Giới tính" value={genderLabel(patient.gender) || '—'} />
            <InfoRow label="Điện thoại" value={formatPhone(patient.phone) || '—'} />
            {patient.ethnic ? <InfoRow label="Dân tộc" value={patient.ethnic} /> : null}
            {patient.career ? (
              <InfoRow label="Nghề nghiệp" value={occupationLabel(patient.career) ?? patient.career} />
            ) : null}
            {address ? <InfoRow label="Địa chỉ" value={address} layout="stacked" /> : null}
            <Divider className="my-1" />
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-1.5">
                <Icon as={CreditCard} size={15} color="primary" />
                <Text variant="caption" weight="semibold">
                  Thẻ BHYT
                </Text>
              </View>
              {bhytValidUntil ? (
                <Badge
                  label={bhytExpired ? 'Hết hạn' : 'Còn hiệu lực'}
                  tone={bhytExpired ? 'danger' : 'success'}
                  dot={false}
                />
              ) : null}
            </View>
            <InfoRow label="Số thẻ BHYT" value={patient.health_insurance_number || 'Chưa cập nhật'} />
            <InfoRow
              label="Hạn BHYT"
              value={bhytValidUntil ? formatDate(bhytValidUntil) : 'Chưa cập nhật'}
            />
            {patient.next_of_kin_name || patient.next_of_kin_phone ? (
              <>
                <Divider className="my-1" />
                <InfoRow
                  label="Người liên hệ"
                  value={[patient.next_of_kin_name, formatPhone(patient.next_of_kin_phone)]
                    .filter(Boolean)
                    .join(' · ')}
                  layout="stacked"
                />
              </>
            ) : null}
          </View>
        )}
      </CollapsibleSectionCard>

      <CollapsibleSectionCard
        no="A2"
        title="Chẩn đoán & điều trị ngoại trú"
        right={
          editable ? (
            <Button
              title="Lưu"
              size="sm"
              variant={recordDirty || findingsDirty ? 'primary' : 'soft'}
              leftIcon={Save}
              disabled={(!recordDirty && !findingsDirty) || saving}
              loading={saving}
              onPress={() => {
                if (recordDirty) onSaveRecord();
                else if (findingsDirty) onSaveFindings();
              }}
            />
          ) : undefined
        }
      >
        <SegmentedControl
          value={diagSubTab}
          onChange={setDiagSubTab}
          options={[
            { value: 'referral', label: 'Tuyến trước' },
            { value: 'initial', label: 'Ban đầu' },
            { value: 'followup', label: 'Tái khám' },
          ]}
        />

        {diagSubTab === 'referral' ? (
          <View className="gap-3">
            <TextField
              label="Chẩn đoán tuyến trước"
              disabled={!editable}
              multiline
              placeholder="Nhập chẩn đoán tuyến trước (nếu có)"
              value={recordValues.chan_doan_tuyen_truoc ?? ''}
              onChange={(v) => onChangeRecord('chan_doan_tuyen_truoc', v)}
            />
            <DateField
              label="Thời điểm khám lần đầu"
              disabled={!editable}
              value={recordValues.thoi_diem_kham_lan_dau || null}
              onChange={(v) => onChangeRecord('thoi_diem_kham_lan_dau', v)}
            />
          </View>
        ) : diagSubTab === 'initial' ? (
          <View className="gap-3">
            <TextField
              label="Chẩn đoán ban đầu tại phòng khám"
              disabled={!editable}
              multiline
              placeholder="Nhập chẩn đoán ban đầu"
              value={recordValues.chan_doan_ban_dau_phong_kham ?? ''}
              onChange={(v) => onChangeRecord('chan_doan_ban_dau_phong_kham', v)}
            />
            <View className="flex-row gap-2.5">
              <View className="min-w-0 flex-1">
                <DateField
                  label="Bắt đầu ngoại trú"
                  disabled={!editable}
                  value={recordValues.ngay_bat_dau_dieu_tri_ngoai_tru || null}
                  onChange={(v) => onChangeRecord('ngay_bat_dau_dieu_tri_ngoai_tru', v)}
                />
              </View>
              <View className="min-w-0 flex-1">
                <DateField
                  label="Kết thúc ngoại trú"
                  disabled={!editable}
                  value={recordValues.ngay_ket_thuc_dieu_tri_ngoai_tru || null}
                  onChange={(v) => onChangeRecord('ngay_ket_thuc_dieu_tri_ngoai_tru', v)}
                />
              </View>
            </View>
            <ClinicalRadioChips
              label="Kết quả điều trị BHYT"
              compact
              disabled={!editable}
              value={recordValues.ket_qua_dieu_tri_bao_hiem ?? ''}
              onChange={(v) => onChangeRecord('ket_qua_dieu_tri_bao_hiem', v)}
              options={INSURANCE_OUTCOME_OPTIONS}
            />
          </View>
        ) : (
          <View className="gap-3">
            {isChronic ? (
              <TextField
                label={`Chẩn đoán lần khám #${exam.visit_number ?? exam.exam_id}`}
                disabled={!editable}
                multiline
                placeholder="Ghi nhận chẩn đoán tái khám"
                value={findingsValues.chan_doan_tai_kham ?? ''}
                onChange={(v) => onChangeFindings('chan_doan_tai_kham', v)}
              />
            ) : (
              <Text variant="caption" tone="muted">
                Chẩn đoán cấp tính được ghi nhận chi tiết tại Mục Chẩn đoán cấp tính trong tab Chuyên môn.
              </Text>
            )}
          </View>
        )}
      </CollapsibleSectionCard>

      <CollapsibleSectionCard
        no="A3"
        title="Dữ liệu tự khai của bệnh nhân"
        defaultCollapsed
        right={
          <Button
            title="Mở bệnh án"
            size="sm"
            variant="ghost"
            leftIcon={ExternalLink}
            onPress={onOpenRecordDetail}
          />
        }
      >
        {!record.template_id ? (
          <EmptyState
            icon={FileText}
            title="Không có biểu mẫu tự khai"
            description="Bệnh án này được tạo trực tiếp không qua phiếu tự khai."
          />
        ) : templateQuery.isLoading || answers.isLoading ? (
          <Spinner />
        ) : templateQuery.isError || !templateQuery.data ? (
          <ErrorState
            description={
              templateQuery.error ? getErrorMessage(templateQuery.error) : 'Không tải được phiếu tự khai.'
            }
            onRetry={() => void templateQuery.refetch()}
          />
        ) : (
          <View className="gap-3">
            <View className="flex-row items-center gap-2 rounded-input border border-border bg-bg px-3 py-2">
              <Icon as={Search} size={15} color="muted" />
              <TextInput
                value={selfSearch}
                onChangeText={setSelfSearch}
                placeholder="Tìm câu hỏi tự khai…"
                placeholderTextColor={colors.subtle}
                className="min-w-0 flex-1 font-sans text-sm text-text"
              />
            </View>
            {filteredTemplate && filteredTemplate.sections.length === 0 ? (
              <Text variant="caption" tone="muted" className="py-3 text-center">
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

/** Tab C — Tái khám, Báo cáo trước khám (B.9) & Lịch sử các lần khám trên Mobile. */
export function ConsultationMobileFollowUpTab({
  exam,
  record,
  isChronic,
  editable,
  visits,
  visitsLoading,
  visitsError,
  onRetryVisits,
  followUpDate,
  hasStopInstructions,
  onJumpStep,
  onOpenExam,
}: {
  exam: ExamItem;
  record: MedicalRecord;
  isChronic: boolean;
  editable: boolean;
  visits: readonly ExamItem[];
  visitsLoading: boolean;
  visitsError: unknown;
  onRetryVisits: () => void;
  followUpDate?: string;
  hasStopInstructions: boolean;
  onJumpStep: (step: 's7' | 's8' | 's9') => void;
  onOpenExam: (examId: number) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <View className="gap-3.5">
      <Card className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Icon as={CalendarClock} size={18} color="primary" />
            <Text variant="h3">Lịch hẹn tái khám</Text>
          </View>
          {followUpDate ? (
            <Badge label={daysUntilLabel(followUpDate) || 'Đã hẹn'} tone="info" dot={false} />
          ) : (
            <Badge label="Chưa hẹn" tone="warning" dot={false} />
          )}
        </View>

        <InfoRow
          label="Ngày hẹn dự kiến"
          value={followUpDate ? formatDate(followUpDate) : 'Chưa đặt ngày hẹn'}
        />

        {hasStopInstructions ? (
          <View className="flex-row items-start gap-2 rounded-input border border-warning/30 bg-warning-soft px-3 py-2.5">
            <Icon as={AlertTriangle} size={16} color="warning" />
            <Text variant="caption" className="min-w-0 flex-1 text-warning-strong">
              Bệnh nhân có hướng dẫn ngừng thuốc trước lần khám tới. Kiểm tra kỹ ngày bắt đầu ngừng thuốc.
            </Text>
          </View>
        ) : null}

        <View className="flex-row flex-wrap gap-2">
          <Button
            title="Hẹn tái khám (Mục 8)"
            size="sm"
            variant="soft"
            onPress={() => onJumpStep('s8')}
          />
          <Button
            title="Ngừng thuốc (Mục 7)"
            size="sm"
            variant="outline"
            onPress={() => onJumpStep('s7')}
          />
          <Button
            title="Dặn dò (Mục 9)"
            size="sm"
            variant="outline"
            onPress={() => onJumpStep('s9')}
          />
        </View>
      </Card>

      {isChronic ? <PreVisitReportCard examId={exam.exam_id} /> : null}

      <Card className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Icon as={Stethoscope} size={18} color="primary" />
            <Text variant="h3">Lịch sử khám ({visits.length})</Text>
          </View>
          {editable ? (
            <Button
              title="Tái khám"
              size="sm"
              leftIcon={CalendarPlus}
              onPress={() => setCreateOpen(true)}
            />
          ) : null}
        </View>

        {visitsLoading ? (
          <Spinner />
        ) : visitsError ? (
          <ErrorState description={getErrorMessage(visitsError)} onRetry={onRetryVisits} />
        ) : visits.length === 0 ? (
          <EmptyState icon={Stethoscope} title="Chưa có lịch sử khám" />
        ) : (
          <View className="gap-2.5">
            {visits.map((v, idx) => {
              const isCurrent = v.exam_id === exam.exam_id;
              return (
                <View key={v.exam_id}>
                  {idx > 0 ? <Divider className="mb-2.5" /> : null}
                  <View className="gap-1.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text weight="semibold">
                        Lần {v.visit_number ?? v.exam_id}
                        {v.exam_date ? ` · ${formatDate(v.exam_date)}` : ''}
                      </Text>
                      <View className="flex-row items-center gap-1.5">
                        {isCurrent ? <Badge label="Hiện tại" tone="primary" dot={false} /> : null}
                        <Badge
                          label={v.status === 'completed' ? 'Hoàn tất' : 'Đang khám'}
                          tone={v.status === 'completed' ? 'success' : 'warning'}
                          dot={false}
                        />
                      </View>
                    </View>
                    {v.visit_summary ? (
                      <Text variant="caption" tone="muted" numberOfLines={3}>
                        {v.visit_summary}
                      </Text>
                    ) : null}
                    {v.follow_up_date ? (
                      <Text variant="caption" tone="primary">
                        Hẹn tái khám: {formatDate(v.follow_up_date)}
                      </Text>
                    ) : null}
                    {!isCurrent ? (
                      <Button
                        title={`Mở lần khám #${v.visit_number ?? v.exam_id}`}
                        size="sm"
                        variant="soft"
                        className="mt-1 self-start"
                        onPress={() => onOpenExam(v.exam_id)}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <CreateExamSheet
        visible={createOpen}
        recordId={record.medical_record_id}
        title="Tạo lần tái khám mới"
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => onOpenExam(created.exam_id)}
      />
    </View>
  );
}

/** Tab D — Ảnh & tài liệu đính kèm bệnh án trên Mobile. */
export function ConsultationMobileMediaTab({
  record,
  editable,
  onOpenFullMedia,
}: {
  record: MedicalRecord;
  editable: boolean;
  onOpenFullMedia: () => void;
}) {
  const { user } = useSession();
  const library = useMedia(user?.user_id, record.medical_record_id);
  const items = useMemo(() => library.data ?? [], [library.data]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
  const canUpload = editable && Boolean(user && canUploadMedia(user.role_id, user.role_name));

  return (
    <View className="gap-3.5">
      <Card className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Icon as={Camera} size={18} color="primary" />
            <Text variant="h3">Kho ảnh ({items.length})</Text>
          </View>
          <View className="flex-row items-center gap-2">
            {canUpload ? (
              <Button
                title={uploadOpen ? 'Ẩn tải ảnh' : 'Tải ảnh'}
                size="sm"
                variant="soft"
                disabled={uploading}
                onPress={() => setUploadOpen((v) => !v)}
              />
            ) : null}
            <Button
              title="Kho đầy đủ"
              size="sm"
              variant="outline"
              onPress={onOpenFullMedia}
            />
          </View>
        </View>

        {canUpload && uploadOpen ? (
          <MediaUploadPanel
            onBusyChange={setUploading}
            context={{ medical_record_id: record.medical_record_id }}
          />
        ) : null}

        {library.isLoading ? (
          <Spinner />
        ) : library.isError ? (
          <ErrorState description={library.error.message} onRetry={() => void library.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon={Camera} title="Chưa có ảnh trong bệnh án" />
        ) : (
          <View className="flex-row flex-wrap gap-2.5">
            {items.map((item, idx) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  setViewer({
                    images: items.map((x) => x.file_url),
                    index: idx,
                  })
                }
                className="w-[48%] overflow-hidden rounded-card border border-border bg-bg"
              >
                <Image
                  source={{ uri: item.file_url }}
                  style={{ width: '100%', aspectRatio: 1 }}
                  contentFit="cover"
                  recyclingKey={item.id}
                />
                <View className="gap-0.5 p-2">
                  <Text variant="caption" weight="semibold" numberOfLines={1}>
                    {item.file_name || `Ảnh ${item.id}`}
                  </Text>
                  <Text variant="tiny" tone="muted" numberOfLines={1}>
                    {item.category || 'Chưa phân loại'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </Card>

      <ImageViewer
        visible={viewer !== null}
        images={viewer?.images ?? []}
        initialIndex={viewer?.index ?? 0}
        onClose={() => setViewer(null)}
      />
    </View>
  );
}
