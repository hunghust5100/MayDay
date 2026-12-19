import { ArrowLeft, ClipboardPlus, FileText, Save, Stethoscope } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { ClinicalForm, type ClinicalTemplate, type FormValues } from '@/features/dynamic-form';
import { QuestionImageField } from '@/features/media';
import { NumberField, SelectField, SwitchField, TextField } from '@/shared/form';
import type { ImageSelections } from '@/shared/types/clinical-form';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  SegmentedControl,
  Spinner,
  Text,
  WebPageHeader,
  WebStickyActionBar,
} from '@/shared/ui';

import type { RecordType } from '../../types';

export type AdminRecordCreateWebViewProps = {
  allowed: boolean;
  hasExplicitPatientId: boolean;
  createdId: number | null;
  patientsLoading: boolean;
  patientOptions: { value: number; label: string; description?: string }[];
  pickedPatientId: number | null;
  onChangePatient: (id: number) => void;
  recordType: RecordType;
  onChangeRecordType: (type: RecordType) => void;
  templatesLoading: boolean;
  templateOptions: { value: string; label: string }[];
  selectedTemplate: string;
  onChangeTemplate: (code: string) => void;
  activeTemplateCode?: string;
  templateLoading: boolean;
  templateError: unknown;
  templateData?: ClinicalTemplate;
  onRetryTemplate: () => void;
  actor: 'patient' | 'doctor';
  values: FormValues;
  onChangeValues: (values: FormValues) => void;
  errors: Record<string, string>;
  images: ImageSelections;
  onChangeImages: (questionId: string, next: ImageSelections[string]) => void;
  initialDiagnosis: string;
  onChangeInitialDiagnosis: (value: string) => void;
  referralDiagnosis: string;
  onChangeReferralDiagnosis: (value: string) => void;
  onsetWeeks: number | null;
  onChangeOnsetWeeks: (value: number | null) => void;
  familyHistory: string;
  onChangeFamilyHistory: (value: string) => void;
  treatedBefore: boolean;
  onChangeTreatedBefore: (value: boolean) => void;
  showFooter: boolean;
  submitting: boolean;
  hasDraft: boolean;
  onSubmit: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRecords: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Tạo Hồ sơ bệnh án Desktop Web (phía Admin): form 2 cột + WebStickyActionBar. */
export function AdminRecordCreateWebView({
  allowed,
  hasExplicitPatientId,
  createdId,
  patientsLoading,
  patientOptions,
  pickedPatientId,
  onChangePatient,
  recordType,
  onChangeRecordType,
  templatesLoading,
  templateOptions,
  selectedTemplate,
  onChangeTemplate,
  activeTemplateCode,
  templateLoading,
  templateError,
  templateData,
  onRetryTemplate,
  actor,
  values,
  onChangeValues,
  errors,
  images,
  onChangeImages,
  initialDiagnosis,
  onChangeInitialDiagnosis,
  referralDiagnosis,
  onChangeReferralDiagnosis,
  onsetWeeks,
  onChangeOnsetWeeks,
  familyHistory,
  onChangeFamilyHistory,
  treatedBefore,
  onChangeTreatedBefore,
  showFooter,
  submitting,
  hasDraft,
  onSubmit,
  onBack,
  onNavigateHome,
  onNavigateRecords,
  confirmDialog,
}: AdminRecordCreateWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1120px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Hồ sơ bệnh án', onPress: onNavigateRecords },
              { label: 'Tạo bệnh án mới' },
            ]}
            title="Tạo hồ sơ bệnh án mới"
            subtitle="Chọn bệnh nhân, phân loại mày đay cấp/mạn và nhập thông tin lâm sàng hoặc điền theo mẫu phiếu."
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

          {!allowed ? (
            <Card padding="lg">
              <EmptyState
                title="Không thể tạo bệnh án"
                description="Chọn bệnh nhân từ danh sách và kiểm tra quyền tài khoản."
              />
            </Card>
          ) : (
            <>
              <Card padding="lg" className="gap-5">
                <View className="flex-row items-center gap-2">
                  <Icon as={ClipboardPlus} size={18} color="primary" />
                  <Text variant="h3">Thông tin chung</Text>
                </View>
                <Divider />

                <View className="gap-4">
                  <View className="flex-row items-start gap-5">
                    {!hasExplicitPatientId ? (
                      <View className="min-w-0 flex-1">
                        <SelectField
                          presentation="dialog"
                          label="Bệnh nhân"
                          required
                          disabled={Boolean(createdId) || patientsLoading}
                          placeholder={
                            patientsLoading ? 'Đang tải danh sách...' : 'Chọn bệnh nhân'
                          }
                          options={patientOptions}
                          value={pickedPatientId}
                          onChange={(v) => {
                            if (!createdId && v != null) onChangePatient(v);
                          }}
                        />
                      </View>
                    ) : null}

                    <View className="min-w-0 flex-1 gap-1.5">
                      <Text variant="label" tone="muted">
                        Phân loại bệnh án
                      </Text>
                      <SegmentedControl
                        value={recordType}
                        onChange={(next) => {
                          if (!createdId) onChangeRecordType(next);
                        }}
                        options={[
                          { value: 'MAN', label: 'Mày đay mạn (MAN)' },
                          { value: 'CAP', label: 'Mày đay cấp (CAP)' },
                        ]}
                      />
                    </View>
                  </View>

                  <SelectField
                    presentation="dialog"
                    label="Biểu mẫu câu hỏi"
                    disabled={Boolean(createdId) || templatesLoading}
                    options={templateOptions}
                    value={selectedTemplate}
                    onChange={(v) => {
                      if (!createdId) onChangeTemplate(v);
                    }}
                  />
                </View>
              </Card>

              {activeTemplateCode ? (
                templateLoading ? (
                  <Card padding="lg" className="items-center py-12">
                    <Spinner />
                  </Card>
                ) : templateError || !templateData ? (
                  <Card padding="lg">
                    <ErrorState
                      description={
                        templateError ? getErrorMessage(templateError) : 'Không tải được biểu mẫu.'
                      }
                      onRetry={onRetryTemplate}
                    />
                  </Card>
                ) : (
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center gap-2">
                      <Icon as={FileText} size={18} color="primary" />
                      <Text variant="h3">{templateData.name}</Text>
                    </View>
                    <Divider />
                    <ClinicalForm
                      template={templateData}
                      actor={actor}
                      values={values}
                      onChange={onChangeValues}
                      errors={errors}
                      renderAttachments={(question, canEdit) => (
                        <QuestionImageField
                          question={question}
                          answer={values[question.question_id]}
                          images={images[question.question_id]}
                          onChange={(next) => onChangeImages(question.question_id, next)}
                          editable={canEdit && !createdId}
                          context={{ question_id: question.question_id }}
                        />
                      )}
                    />
                  </Card>
                )
              ) : (
                <Card padding="lg" className="gap-5">
                  <View className="flex-row items-center gap-2">
                    <Icon as={Stethoscope} size={18} color="primary" />
                    <Text variant="h3">Thông tin lâm sàng ban đầu</Text>
                  </View>
                  <Divider />

                  <View className="gap-4">
                    <View className="flex-row items-start gap-5">
                      <View className="min-w-0 flex-1">
                        <TextField
                          label="Chẩn đoán ban đầu tại phòng khám"
                          placeholder="VD: Mày đay mạn tính tự phát"
                          value={initialDiagnosis}
                          onChange={onChangeInitialDiagnosis}
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <TextField
                          label="Chẩn đoán tuyến trước (nếu có)"
                          placeholder="VD: Dị ứng chưa rõ nguyên nhân"
                          value={referralDiagnosis}
                          onChange={onChangeReferralDiagnosis}
                        />
                      </View>
                    </View>

                    <View className="flex-row items-start gap-5">
                      <View className="min-w-0 flex-1">
                        <NumberField
                          label="Thời gian khởi phát (tuần)"
                          placeholder="VD: 8"
                          value={onsetWeeks}
                          onChange={onChangeOnsetWeeks}
                        />
                      </View>
                      <View className="min-w-0 flex-1">
                        <TextField
                          label="Tiền sử gia đình"
                          placeholder="VD: Không có / Mẹ bị viêm da cơ địa"
                          value={familyHistory}
                          onChange={onChangeFamilyHistory}
                        />
                      </View>
                    </View>

                    <View className="rounded-input border border-border bg-bg/60 px-4 py-3">
                      <SwitchField
                        label="Đã điều trị trước khi đến khám"
                        value={treatedBefore}
                        onChange={onChangeTreatedBefore}
                      />
                    </View>
                  </View>
                </Card>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {showFooter ? (
        <WebStickyActionBar
          mode="static"
          maxWidth={1120}
          statusText={hasDraft ? 'Đang nhập hồ sơ mới' : 'Chọn bệnh nhân và nhập thông tin'}
          statusTone={hasDraft ? 'warning' : 'neutral'}
        >
          <Button title="Hủy" variant="outline" size="sm" disabled={submitting} onPress={onBack} />
          <Button
            title="Tạo bệnh án"
            size="sm"
            leftIcon={Save}
            loading={submitting}
            onPress={onSubmit}
          />
        </WebStickyActionBar>
      ) : null}

      {confirmDialog}
    </View>
  );
}
