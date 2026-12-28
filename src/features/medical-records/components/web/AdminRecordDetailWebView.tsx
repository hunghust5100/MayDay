import {
  ArrowLeft,
  Camera,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FilePlus2,
  FileText,
  FlaskConical,
  Pencil,
  Pill,
  Search,
  Stethoscope,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { ClinicalForm, type ClinicalTemplate, type FormValues } from '@/features/dynamic-form';
import { QuestionImageField } from '@/features/media';
import type { Patient } from '@/features/patients';
import { SelectField, SwitchField, TextField } from '@/shared/form';
import { colors } from '@/shared/theme';
import type { ImageSelections } from '@/shared/types/clinical-form';
import {
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  Icon,
  InfoGrid,
  InfoRow,
  Spinner,
  Text,
  WebDetailLayout,
  WebModal,
  WebPageHeader,
  WebRecordStatusPill,
  WebStatusPill,
} from '@/shared/ui';
import { formatDate, formatDateTime, formatPhone, removeDiacritics, toApiDate } from '@/shared/utils';

import type { MedicalRecord, RecordSummary } from '../../types';

export type ContextEditModalKind =
  | 'diagnosis'
  | 'self_history'
  | 'allergy'
  | 'infection'
  | 'previous_episodes'
  | null;

export type AdminRecordDetailWebViewProps = {
  record: MedicalRecord;
  summary?: RecordSummary;
  template?: ClinicalTemplate;
  contextLabels: Record<string, string>;
  actor: 'patient' | 'doctor';
  editable: boolean;
  online: boolean;
  doctor: boolean;
  isAdmin: boolean;
  busy: boolean;
  values: FormValues;
  onChangeValues: (values: FormValues) => void;
  errors: Record<string, string>;
  linkedImagesLoading: boolean;
  images: ImageSelections;
  onChangeImage: (questionId: string, next: ImageSelections[string]) => void;
  saveAnswersPending: boolean;
  onSaveAnswers: () => void;
  insuranceOutcome: string;
  onChangeInsuranceOutcome: (value: string) => void;
  patientDetail?: Patient;
  doctorActions?: {
    onOpenPatient: () => void;
    onOpenExams: () => void;
    onOpenPrescriptions: () => void;
    onOpenLabs: () => void;
    onOpenMedia: () => void;
  };
  confirm: 'completed' | 'cancelled' | 'delete' | null;
  onOpenConfirm: (kind: 'completed' | 'cancelled' | 'delete') => void;
  onCloseConfirm: () => void;
  onRunConfirm: () => void;
  editModal: ContextEditModalKind;
  onOpenEditModal: (kind: Exclude<ContextEditModalKind, null>) => void;
  onCloseEditModal: () => void;
  onSaveContextModal: () => void;
  contextModalState: {
    primaryDiag: string;
    setPrimaryDiag: (v: string) => void;
    csuSubtype: string;
    setCsuSubtype: (v: string) => void;
    suspectedTrigger: string;
    setSuspectedTrigger: (v: string) => void;
    hospitalized: boolean;
    setHospitalized: (v: boolean) => void;
    atopicHistory: string;
    setAtopicHistory: (v: string) => void;
    allergyHistory: string;
    setAllergyHistory: (v: string) => void;
    suspectedFood: string;
    setSuspectedFood: (v: string) => void;
    suspectedMedication: string;
    setSuspectedMedication: (v: string) => void;
    suspectedInsect: string;
    setSuspectedInsect: (v: string) => void;
    otherTrigger: string;
    setOtherTrigger: (v: string) => void;
    cough: boolean;
    setCough: (v: boolean) => void;
    soreThroat: boolean;
    setSoreThroat: (v: boolean) => void;
    sneezing: boolean;
    setSneezing: (v: boolean) => void;
    runnyNose: boolean;
    setRunnyNose: (v: boolean) => void;
    painfulUrination: boolean;
    setPainfulUrination: (v: boolean) => void;
    burningUrination: boolean;
    setBurningUrination: (v: boolean) => void;
    acne: boolean;
    setAcne: (v: boolean) => void;
    skinAbscess: boolean;
    setSkinAbscess: (v: boolean) => void;
    otherInfectionDetails: string;
    setOtherInfectionDetails: (v: string) => void;
    hadSimilarEpisodes: boolean;
    setHadSimilarEpisodes: (v: boolean) => void;
    previousEpisodeCount: string;
    setPreviousEpisodeCount: (v: string) => void;
    whealManifestation: boolean;
    setWhealManifestation: (v: boolean) => void;
    angioedemaManifestation: boolean;
    setAngioedemaManifestation: (v: boolean) => void;
    episodeCourse: string;
    setEpisodeCourse: (v: string) => void;
  };
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRecords: () => void;
  confirmDialog: ReactNode;
};

function WebContextSummaryCard({
  title,
  data,
  contextLabels,
  onEdit,
}: {
  title: string;
  data?: Record<string, unknown> | null;
  contextLabels: Record<string, string>;
  onEdit?: () => void;
}) {
  const entries = useMemo(() => {
    if (!data) return [];
    return Object.entries(data).filter(
      ([k, v]) =>
        k !== 'record_id' &&
        !k.endsWith('_id') &&
        v !== null &&
        v !== undefined &&
        v !== '',
    );
  }, [data]);

  if (entries.length === 0 && !onEdit) return null;

  return (
    <Card padding="lg" className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="h3">{title}</Text>
        {onEdit ? (
          <Button
            title="Cập nhật"
            size="sm"
            variant="ghost"
            leftIcon={Pencil}
            onPress={onEdit}
          />
        ) : null}
      </View>
      <Divider />
      {entries.length === 0 ? (
        <Text variant="caption" tone="muted">
          Chưa có dữ liệu.
        </Text>
      ) : (
        <View className="gap-1">
          {entries.slice(0, 10).map(([key, val], idx) => (
            <View key={key}>
              {idx > 0 && <Divider />}
              <InfoRow
                label={contextLabels[key] ?? key}
                value={typeof val === 'boolean' ? (val ? 'Có' : 'Không') : String(val)}
              />
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

/** Giao diện Chi tiết Hồ sơ bệnh án Desktop Web (phía Admin): WebDetailLayout 2 cột. */
export function AdminRecordDetailWebView({
  record,
  summary,
  template,
  contextLabels,
  actor,
  editable,
  online,
  doctor,
  isAdmin,
  busy,
  values,
  onChangeValues,
  errors,
  linkedImagesLoading,
  images,
  onChangeImage,
  saveAnswersPending,
  onSaveAnswers,
  insuranceOutcome,
  onChangeInsuranceOutcome,
  patientDetail,
  doctorActions,
  confirm,
  onOpenConfirm,
  onCloseConfirm,
  onRunConfirm,
  editModal,
  onOpenEditModal,
  onCloseEditModal,
  onSaveContextModal,
  contextModalState,
  onBack,
  onNavigateHome,
  onNavigateRecords,
  confirmDialog,
}: AdminRecordDetailWebViewProps) {
  const [templateSearch, setTemplateSearch] = useState('');
  const patientName = patientDetail?.full_name ?? summary?.patient_name ?? `Bệnh nhân #${record.patient_id}`;
  const recordTypeLabel =
    record.record_type === 'CAP'
      ? 'Mày đay cấp'
      : record.record_type === 'MAN'
        ? 'Mày đay mạn'
        : undefined;
  const bhytValidUntil = patientDetail?.health_insurance_validate ?? null;
  const bhytExpired = bhytValidUntil ? bhytValidUntil.slice(0, 10) < toApiDate(new Date()) : false;

  const filteredTemplate = useMemo(() => {
    if (!template) return undefined;
    const key = removeDiacritics(templateSearch.trim());
    if (!key) return template;
    const sections = template.sections
      .map((sec) => {
        if (removeDiacritics(sec.title).includes(key)) return sec;
        const matchedQuestions = sec.questions.filter((q) =>
          removeDiacritics(`${q.question_text} ${q.question_id}`).includes(key),
        );
        return matchedQuestions.length > 0 ? { ...sec, questions: matchedQuestions } : null;
      })
      .filter((s): s is ClinicalTemplate['sections'][number] => s !== null);
    return { ...template, sections };
  }, [template, templateSearch]);

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1280px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án', onPress: onNavigateRecords },
              { label: `Bệnh án #${record.medical_record_id}` },
            ]}
            title={`Bệnh án #${record.medical_record_id}`}
            subtitle={`${patientName}${record.created_at ? ` · Tạo lúc ${formatDateTime(record.created_at)}` : ''}`}
            badge={
              <View className="flex-row items-center gap-2">
                <WebRecordStatusPill status={record.status} />
                {recordTypeLabel ? (
                  <WebStatusPill
                    label={recordTypeLabel}
                    tone={record.record_type === 'CAP' ? 'warning' : 'info'}
                  />
                ) : null}
              </View>
            }
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />

          <WebDetailLayout
            asideWidth={340}
            asidePosition="right"
            main={
              <>
                {/* Thông tin hành chính & lâm sàng */}
                <Card padding="lg" className="gap-4">
                  <View className="flex-row items-center gap-2">
                    <Icon as={ClipboardList} size={18} color="primary" />
                    <Text variant="h3">Thông tin hành chính & lâm sàng</Text>
                  </View>
                  <Divider />
                  <InfoGrid
                    columns={2}
                    items={[
                      { label: 'Bệnh nhân', value: patientName },
                      { label: 'Mã bệnh nhân', value: `#${record.patient_id}` },
                      { label: 'Phân loại', value: recordTypeLabel ?? 'Chưa phân loại' },
                      {
                        label: 'Ngày tạo / khám',
                        value: record.created_at ? formatDateTime(record.created_at) : '—',
                      },
                      {
                        label: 'Chẩn đoán ban đầu',
                        value: record.initial_clinic_diagnosis ?? '—',
                      },
                      {
                        label: 'Chẩn đoán tuyến trước',
                        value: record.referral_diagnosis ?? '—',
                      },
                      {
                        label: 'Thời gian khởi phát',
                        value:
                          record.onset_duration_weeks != null
                            ? `${record.onset_duration_weeks} tuần`
                            : '—',
                      },
                      { label: 'Tiền sử gia đình', value: record.family_history ?? '—' },
                      {
                        label: 'Điều trị ngoại trú',
                        value: record.outpatient_treatment_start_date
                          ? `${formatDate(record.outpatient_treatment_start_date)}${
                              record.outpatient_treatment_end_date
                                ? ` → ${formatDate(record.outpatient_treatment_end_date)}`
                                : ''
                            }`
                          : '—',
                      },
                      { label: 'Kết luận / Dặn dò', value: record.instructions ?? '—' },
                    ]}
                  />
                </Card>

                {/* Câu trả lời mẫu phiếu (dữ liệu tự khai) hoặc tóm tắt bối cảnh */}
                {template ? (
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row flex-wrap items-center justify-between gap-3">
                      <View className="flex-row items-center gap-2">
                        <Icon as={FileText} size={18} color="primary" />
                        <Text variant="h3">{template.name}</Text>
                      </View>
                      <View className="w-[260px] flex-row items-center gap-2 rounded-input border border-border bg-bg px-3 py-1.5">
                        <Icon as={Search} size={15} color="muted" />
                        <TextInput
                          value={templateSearch}
                          onChangeText={setTemplateSearch}
                          placeholder="Tìm câu hỏi tự khai…"
                          placeholderTextColor={colors.subtle}
                          className="min-w-0 flex-1 font-sans text-sm text-text"
                        />
                      </View>
                    </View>
                    <Divider />
                    {filteredTemplate && filteredTemplate.sections.length === 0 ? (
                      <Text variant="caption" tone="muted" className="py-4 text-center">
                        Không tìm thấy câu hỏi phù hợp từ khóa.
                      </Text>
                    ) : (
                      <ClinicalForm
                        readOnly={!editable}
                        template={filteredTemplate ?? template}
                        actor={actor}
                        values={values}
                        onChange={editable ? onChangeValues : () => {}}
                        errors={errors}
                        renderAttachments={
                          linkedImagesLoading
                            ? undefined
                            : (question, canEdit) => (
                                <QuestionImageField
                                  question={question}
                                  answer={values[question.question_id]}
                                  images={images[question.question_id]}
                                  onChange={(next) => onChangeImage(question.question_id, next)}
                                  editable={editable && canEdit}
                                  context={{
                                    medical_record_id: record.medical_record_id,
                                    question_id: question.question_id,
                                  }}
                                />
                              )
                        }
                      />
                    )}
                    {editable && online ? (
                      <Button
                        title="Lưu câu trả lời"
                        loading={saveAnswersPending}
                        onPress={onSaveAnswers}
                      />
                    ) : null}
                  </Card>
                ) : (
                  <View className="gap-4">
                    <WebContextSummaryCard
                      title="Chẩn đoán chuyên khoa"
                      data={record.diagnosis}
                      contextLabels={contextLabels}
                      onEdit={doctor && online ? () => onOpenEditModal('diagnosis') : undefined}
                    />
                    <WebContextSummaryCard
                      title="Tiền sử bản thân"
                      data={record.self_history}
                      contextLabels={contextLabels}
                      onEdit={doctor && online ? () => onOpenEditModal('self_history') : undefined}
                    />
                    <WebContextSummaryCard
                      title="Bối cảnh dị ứng"
                      data={record.allergy_context}
                      contextLabels={contextLabels}
                      onEdit={doctor && online ? () => onOpenEditModal('allergy') : undefined}
                    />
                    <WebContextSummaryCard
                      title="Tình trạng nhiễm trùng"
                      data={record.infection_status}
                      contextLabels={contextLabels}
                      onEdit={doctor && online ? () => onOpenEditModal('infection') : undefined}
                    />
                    <WebContextSummaryCard
                      title="Các đợt bệnh trước"
                      data={record.previous_episodes}
                      contextLabels={contextLabels}
                      onEdit={
                        doctor && online ? () => onOpenEditModal('previous_episodes') : undefined
                      }
                    />
                  </View>
                )}
              </>
            }
            aside={
              <>
                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row items-center gap-3">
                    <View className="h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft">
                      <Icon as={UserRound} size={20} color="primary-strong" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text variant="h3" numberOfLines={2}>
                        {patientName}
                      </Text>
                      <Text variant="caption" tone="muted">
                        Mã BN: #{record.patient_id}
                      </Text>
                    </View>
                  </View>

                  <Divider />

                  <View className="gap-2">
                    <InfoRow label="Trạng thái" value={<WebRecordStatusPill status={record.status} />} />
                    {recordTypeLabel ? (
                      <InfoRow label="Phân loại" value={recordTypeLabel} />
                    ) : null}
                    {record.assigned_doctor_name ? (
                      <InfoRow label="Bác sĩ phụ trách" value={record.assigned_doctor_name} />
                    ) : null}
                    {record.created_at ? (
                      <InfoRow label="Ngày tạo" value={formatDateTime(record.created_at)} />
                    ) : null}
                    {record.completed_at ? (
                      <InfoRow label="Hoàn thành" value={formatDateTime(record.completed_at)} />
                    ) : null}
                  </View>
                </Card>

                {patientDetail ? (
                  <Card padding="lg" className="gap-3">
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="flex-row items-center gap-2">
                        <Icon as={CreditCard} size={18} color="primary" />
                        <Text variant="h3">Hành chính & BHYT</Text>
                      </View>
                      {bhytValidUntil ? (
                        <WebStatusPill
                          label={bhytExpired ? 'Hết hạn' : 'Còn hiệu lực'}
                          tone={bhytExpired ? 'danger' : 'success'}
                        />
                      ) : null}
                    </View>
                    <Divider />
                    <View className="gap-1.5">
                      {patientDetail.his_code ? (
                        <InfoRow label="Mã HIS" value={patientDetail.his_code} />
                      ) : null}
                      {patientDetail.phone ? (
                        <InfoRow label="Điện thoại" value={formatPhone(patientDetail.phone)} />
                      ) : null}
                      <InfoRow
                        label="Số thẻ BHYT"
                        value={patientDetail.health_insurance_number || 'Chưa cập nhật'}
                      />
                      <InfoRow
                        label="Hạn BHYT"
                        value={bhytValidUntil ? formatDate(bhytValidUntil) : 'Chưa cập nhật'}
                      />
                    </View>
                    {doctorActions ? (
                      <Button
                        title="Hồ sơ bệnh nhân"
                        size="sm"
                        variant="outline"
                        fullWidth
                        onPress={doctorActions.onOpenPatient}
                      />
                    ) : null}
                  </Card>
                ) : null}

                {doctorActions ? (
                  <Card padding="lg" className="gap-2.5">
                    <Text variant="h3">Phân hệ lâm sàng</Text>
                    <Divider />
                    <Button
                      title="Khám mới & Tái khám"
                      size="sm"
                      leftIcon={Stethoscope}
                      fullWidth
                      onPress={doctorActions.onOpenExams}
                    />
                    <Button
                      title="Đơn thuốc & Ngưng thuốc"
                      size="sm"
                      variant="soft"
                      leftIcon={Pill}
                      fullWidth
                      onPress={doctorActions.onOpenPrescriptions}
                    />
                    <Button
                      title="Kết quả xét nghiệm"
                      size="sm"
                      variant="soft"
                      leftIcon={FlaskConical}
                      fullWidth
                      onPress={doctorActions.onOpenLabs}
                    />
                    <Button
                      title="Kho ảnh & tài liệu"
                      size="sm"
                      variant="outline"
                      leftIcon={Camera}
                      fullWidth
                      onPress={doctorActions.onOpenMedia}
                    />
                  </Card>
                ) : null}

                {doctor && online && record.status !== 'completed' && record.status !== 'cancelled' ? (
                  <Card padding="lg" className="gap-3">
                    <Text variant="h3">Kết luận & chốt bệnh án</Text>
                    <SelectField
                      presentation="dialog"
                      label="Kết quả điều trị BHYT"
                      placeholder="Chọn kết quả điều trị"
                      value={insuranceOutcome || null}
                      onChange={(next) => onChangeInsuranceOutcome(next ?? '')}
                      options={[
                        { value: 'Khoi benh', label: 'Khỏi bệnh' },
                        { value: 'Do', label: 'Đỡ' },
                        { value: 'Khong do', label: 'Không đỡ' },
                        { value: 'Nang hon', label: 'Nặng hơn' },
                        { value: 'Bien chung', label: 'Biến chứng' },
                        { value: 'Chet', label: 'Tử vong' },
                      ]}
                    />
                    <View className="flex-row gap-2">
                      <Button
                        title="Hủy bệnh án"
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={busy}
                        onPress={() => onOpenConfirm('cancelled')}
                      />
                      <Button
                        title="Chốt bệnh án"
                        size="sm"
                        leftIcon={ClipboardCheck}
                        className="flex-1"
                        disabled={busy}
                        onPress={() => onOpenConfirm('completed')}
                      />
                    </View>
                  </Card>
                ) : null}

                {isAdmin && online ? (
                  <Card padding="lg" className="gap-3">
                    <Text variant="h3">Thao tác quản trị</Text>
                    <Text variant="caption" tone="muted">
                      Xóa hồ sơ bệnh án không hợp lệ hoặc được tạo nhầm khỏi hệ thống.
                    </Text>
                    <Button
                      title="Xóa bệnh án"
                      size="sm"
                      variant="danger-soft"
                      leftIcon={Trash2}
                      fullWidth
                      disabled={busy}
                      onPress={() => onOpenConfirm('delete')}
                    />
                  </Card>
                ) : null}
              </>
            }
          />
        </View>
      </ScrollView>

      <WebModal
        visible={editModal !== null}
        title={
          editModal === 'diagnosis'
            ? 'Cập nhật chẩn đoán'
            : editModal === 'self_history'
              ? 'Cập nhật tiền sử bản thân'
              : editModal === 'allergy'
                ? 'Cập nhật bối cảnh dị ứng'
                : editModal === 'infection'
                  ? 'Cập nhật tình trạng nhiễm trùng'
                  : 'Cập nhật các đợt bệnh trước'
        }
        size="md"
        onClose={onCloseEditModal}
        footer={
          <>
            <Button title="Hủy" size="sm" variant="ghost" disabled={busy} onPress={onCloseEditModal} />
            <Button
              title="Lưu thông tin"
              size="sm"
              leftIcon={FilePlus2}
              loading={busy}
              onPress={onSaveContextModal}
            />
          </>
        }
      >
        <View className="gap-4">
          {editModal === 'diagnosis' && record.record_type === 'CAP' && (
            <>
              <SwitchField
                label="Cần nhập viện"
                value={contextModalState.hospitalized}
                onChange={contextModalState.setHospitalized}
              />
              <TextField
                label="Yếu tố nghi ngờ"
                placeholder="VD: Hải sản, thuốc kháng sinh..."
                value={contextModalState.suspectedTrigger}
                onChange={contextModalState.setSuspectedTrigger}
              />
            </>
          )}
          {editModal === 'diagnosis' && record.record_type !== 'CAP' && (
            <>
              <TextField
                label="Chẩn đoán chính"
                placeholder="VD: Mày đay mạn tính tự phát (CSU)"
                value={contextModalState.primaryDiag}
                onChange={contextModalState.setPrimaryDiag}
              />
              <TextField
                label="Phân nhóm CSU"
                placeholder="VD: Tự phát / Cảm ứng"
                value={contextModalState.csuSubtype}
                onChange={contextModalState.setCsuSubtype}
              />
            </>
          )}
          {editModal === 'self_history' && (
            <>
              <TextField
                label="Tiền sử cơ địa"
                placeholder="VD: Viêm mũi dị ứng"
                value={contextModalState.atopicHistory}
                onChange={contextModalState.setAtopicHistory}
              />
              <TextField
                label="Tiền sử dị ứng"
                placeholder="VD: Không"
                value={contextModalState.allergyHistory}
                onChange={contextModalState.setAllergyHistory}
              />
            </>
          )}
          {editModal === 'allergy' && (
            <>
              <TextField
                label="Thức ăn nghi ngờ"
                placeholder="VD: Hải sản, đậu phộng..."
                value={contextModalState.suspectedFood}
                onChange={contextModalState.setSuspectedFood}
              />
              <TextField
                label="Thuốc nghi ngờ"
                placeholder="VD: NSAIDs, kháng sinh..."
                value={contextModalState.suspectedMedication}
                onChange={contextModalState.setSuspectedMedication}
              />
              <TextField
                label="Côn trùng nghi ngờ"
                placeholder="VD: Ong đốt, kiến..."
                value={contextModalState.suspectedInsect}
                onChange={contextModalState.setSuspectedInsect}
              />
              <TextField
                label="Yếu tố nghi ngờ khác"
                multiline
                value={contextModalState.otherTrigger}
                onChange={contextModalState.setOtherTrigger}
              />
            </>
          )}
          {editModal === 'infection' && (
            <>
              <SwitchField label="Ho" value={contextModalState.cough} onChange={contextModalState.setCough} />
              <SwitchField
                label="Đau họng"
                value={contextModalState.soreThroat}
                onChange={contextModalState.setSoreThroat}
              />
              <SwitchField
                label="Hắt hơi"
                value={contextModalState.sneezing}
                onChange={contextModalState.setSneezing}
              />
              <SwitchField
                label="Chảy nước mũi"
                value={contextModalState.runnyNose}
                onChange={contextModalState.setRunnyNose}
              />
              <SwitchField
                label="Tiểu buốt"
                value={contextModalState.painfulUrination}
                onChange={contextModalState.setPainfulUrination}
              />
              <SwitchField
                label="Tiểu rắt"
                value={contextModalState.burningUrination}
                onChange={contextModalState.setBurningUrination}
              />
              <SwitchField label="Mụn nhọt" value={contextModalState.acne} onChange={contextModalState.setAcne} />
              <SwitchField
                label="Áp xe da"
                value={contextModalState.skinAbscess}
                onChange={contextModalState.setSkinAbscess}
              />
              <TextField
                label="Chi tiết nhiễm trùng khác"
                multiline
                value={contextModalState.otherInfectionDetails}
                onChange={contextModalState.setOtherInfectionDetails}
              />
            </>
          )}
          {editModal === 'previous_episodes' && (
            <>
              <SwitchField
                label="Đã từng bị đợt tương tự"
                value={contextModalState.hadSimilarEpisodes}
                onChange={contextModalState.setHadSimilarEpisodes}
              />
              <TextField
                label="Số đợt bệnh trước"
                keyboardType="number-pad"
                value={contextModalState.previousEpisodeCount}
                onChange={contextModalState.setPreviousEpisodeCount}
              />
              <SwitchField
                label="Biểu hiện sẩn phù"
                value={contextModalState.whealManifestation}
                onChange={contextModalState.setWhealManifestation}
              />
              <SwitchField
                label="Biểu hiện phù mạch"
                value={contextModalState.angioedemaManifestation}
                onChange={contextModalState.setAngioedemaManifestation}
              />
              <TextField
                label="Diễn tiến đợt bệnh"
                multiline
                value={contextModalState.episodeCourse}
                onChange={contextModalState.setEpisodeCourse}
              />
            </>
          )}
        </View>
      </WebModal>

      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm === 'delete'
            ? 'Xóa bệnh án?'
            : confirm === 'cancelled'
              ? 'Hủy bệnh án?'
              : 'Chốt bệnh án?'
        }
        description={
          confirm === 'delete'
            ? 'Thao tác này sẽ xóa bệnh án khỏi hệ thống.'
            : confirm === 'cancelled'
              ? 'Bệnh án sẽ chuyển sang trạng thái đã hủy.'
              : 'Sau khi chốt, biểu mẫu sẽ không thể chỉnh sửa.'
        }
        destructive={confirm === 'delete' || confirm === 'cancelled'}
        loading={busy}
        onCancel={onCloseConfirm}
        onConfirm={onRunConfirm}
      />
      {confirmDialog}
    </View>
  );
}

export function AdminRecordDetailWebFallback({
  title,
  isLoading = false,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateRecords,
}: {
  title: string;
  isLoading?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRecords: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[1280px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án', onPress: onNavigateRecords },
              { label: title },
            ]}
            title={title}
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />
          <Card padding="lg" className="items-center py-12">
            {isLoading ? (
              <Spinner />
            ) : (
              <ErrorState description={errorMessage} onRetry={onRetry} />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
