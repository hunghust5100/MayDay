import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { ApiError, getErrorMessage } from '@/core/api';
import { canCreatePatient, getRoleGroup, isPatientUser, ROLE_IDS, useSession } from '@/core/auth';
import { adminApi } from '@/features/admin/api/admin-api';
import {
  ClinicalForm,
  templatesApi,
  useTemplate,
  validateForm,
  type FormValues,
} from '@/features/dynamic-form';
import { QuestionImageField } from '@/features/media';
import { patientsApi } from '@/features/patients/api/patients-api';
import { INTAKE_START } from '@/features/patient-intake';
import type { ImageSelections } from '@/shared/types/clinical-form';
import { NumberField, SelectField, SwitchField, TextField } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import { AppHeader, Button, Card, EmptyState, ErrorState, Screen, SegmentedControl, Spinner, Text, toast } from '@/shared/ui';
import { serializeAnswers } from '@/shared/utils/clinical-form';

import { saveRecordImages, visibleRecordImages } from '../api/record-media';
import { recordsApi } from '../api/records-api';
import { AdminRecordCreateWebView } from '../components/web/AdminRecordCreateWebView';
import { PatientRecordCreateWebView } from '../components/web/PatientRecordCreateWebView';
import { useCreateRecord } from '../hooks/useRecords';
import { createRecordSchema } from '../schemas';
import type { RecordType } from '../types';

const NO_TEMPLATE = '__none__';

export function MedicalRecordCreateScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const router = useRouter();
  const { user } = useSession();
  const group = user ? getRoleGroup(user.role_id, user.role_name) : 'patient';
  const patient = isPatientUser(user);
  const isAdmin = group === 'admin';
  const actor = patient ? 'patient' : 'doctor';

  const [pickedPatientId, setPickedPatientId] = useState<number | null>(null);
  const [recordType, setRecordType] = useState<RecordType>('MAN');
  const [selectedTemplate, setSelectedTemplate] = useState<string>(NO_TEMPLATE);
  const [templateTouched, setTemplateTouched] = useState(false);
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [images, setImages] = useState<ImageSelections>({});

  // Các trường lâm sàng khi tạo bệnh án trực tiếp không qua template
  const [initialDiagnosis, setInitialDiagnosis] = useState('');
  const [referralDiagnosis, setReferralDiagnosis] = useState('');
  const [onsetWeeks, setOnsetWeeks] = useState<number | null>(null);
  const [familyHistory, setFamilyHistory] = useState('');
  const [familyDetails, setFamilyDetails] = useState('');
  const [treatedBefore, setTreatedBefore] = useState(false);

  const [createdId, setCreatedId] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const submitting = useRef(false);

  const templatesQuery = useQuery({
    queryKey: ['templates', 'active-for-record'],
    queryFn: ({ signal }) => templatesApi.list({ is_active: 1, page: 1, limit: 50, signal }),
  });
  const isStaff = group === 'staff';
  const adminPatientsQuery = useQuery({
    queryKey: ['admin', 'patients-for-record'],
    queryFn: ({ signal }) => adminApi.users({ role_id: ROLE_IDS.PATIENT, page: 1, limit: 100 }, signal),
    enabled: isAdmin && !patientId,
  });
  const doctorPatientsQuery = useQuery({
    queryKey: ['doctor', 'patients-for-record'],
    queryFn: ({ signal }) => patientsApi.search({ page: 1, limit: 100 }, signal),
    enabled: isStaff && !patientId,
  });

  // Với bệnh nhân chọn mày đay cấp (CAP), tự động gợi ý mẫu chuẩn CAP_TU_KHAI nếu backend có.
  const hasAcuteTemplate = useMemo(
    () => (templatesQuery.data?.items ?? []).some((t) => t.code_template === 'CAP_TU_KHAI'),
    [templatesQuery.data?.items],
  );
  const effectiveSelectedTemplate =
    patient && !createdId && !templateTouched && recordType === 'CAP' && hasAcuteTemplate
      ? 'CAP_TU_KHAI'
      : selectedTemplate;
  const activeTemplateCode =
    effectiveSelectedTemplate === NO_TEMPLATE ? undefined : effectiveSelectedTemplate;
  const template = useTemplate(activeTemplateCode);
  const create = useCreateRecord();

  const templateOptions = useMemo(
    () => [
      { value: NO_TEMPLATE, label: 'Bệnh án lâm sàng chuẩn (không dùng mẫu câu hỏi)' },
      ...(templatesQuery.data?.items ?? []).map((t) => ({
        value: t.code_template,
        label: `${t.name} (${t.code_template})`,
      })),
    ],
    [templatesQuery.data?.items],
  );

  const hasDraft =
    !createdId &&
    (pickedPatientId !== null ||
      Boolean(activeTemplateCode) ||
      Object.keys(values).length > 0 ||
      Object.keys(images).length > 0 ||
      initialDiagnosis.trim().length > 0 ||
      referralDiagnosis.trim().length > 0 ||
      onsetWeeks !== null ||
      familyHistory.trim().length > 0);
  const { confirmDialog, allowExit } = useUnsavedChangesGuard(hasDraft);

  if (!user) return null;
  const resolvedPatientId = patient
    ? (user.person_id ?? user.user_id)
    : patientId && /^[1-9]\d*$/.test(patientId)
      ? Number(patientId)
      : isAdmin || isStaff
        ? (pickedPatientId ?? 0)
        : 0;
  const allowed =
    patient ||
    isAdmin ||
    (canCreatePatient(user.role_id, user.role_name) &&
      (isDesktopWeb || /^[1-9]\d*$/.test(patientId ?? '')));
  const basePath = patient ? 'patient' : isAdmin ? 'admin' : 'doctor';
  const selectablePatients = isAdmin
    ? (adminPatientsQuery.data?.items ?? []).map((p) => ({
        value: p.person_id ?? p.user_id,
        label: p.full_name,
        description: p.phone,
      }))
    : (doctorPatientsQuery.data?.items ?? []).map((p) => ({
        value: p.user_id,
        label: p.full_name,
        description: p.phone,
      }));
  const patientsLoading = isAdmin ? adminPatientsQuery.isLoading : doctorPatientsQuery.isLoading;
  const familyHistoryField = (
    <>
      <SelectField
        presentation={isDesktopWeb ? 'dialog' : 'sheet'}
        label="Tiền sử gia đình"
        value={familyHistory || null}
        onChange={setFamilyHistory}
        options={[
          { value: 'Co', label: 'Có' },
          { value: 'Khong', label: 'Không' },
          { value: 'Khong ro', label: 'Không rõ' },
        ]}
      />
      {familyHistory === 'Co' && (
        <TextField required label="Người thân và bệnh lý" value={familyDetails} onChange={setFamilyDetails} />
      )}
    </>
  );

  const submitWithTemplate = async () => {
    if (!template.data || create.isPending || submitting.current) return;
    if (resolvedPatientId <= 0) {
      toast.error('Vui lòng chọn bệnh nhân.');
      return;
    }
    const desired = visibleRecordImages(template.data, values, images);
    const validation = validateForm(template.data, values, actor, { images: desired });
    setErrors(validation);
    if (Object.keys(validation).length) return;

    const body = {
      template_id: template.data.code_template,
      loai_benh_an: recordType,
      patient_id: resolvedPatientId,
      answers: serializeAnswers(template.data, values, actor, desired),
    };
    if (!createRecordSchema.safeParse(body).success) {
      toast.error('Thông tin bệnh án không hợp lệ.');
      return;
    }

    submitting.current = true;
    setFinishing(true);
    let id = createdId;
    try {
      if (!id) {
        const record = await create.mutateAsync(body);
        id = record.medical_record_id;
        setCreatedId(id);
      } else if (body.answers.length) {
        await recordsApi.saveAnswers(id, body.answers);
      }
      await saveRecordImages(id, template.data, values, desired, actor);
      toast.success('Đã tạo bệnh án.');
      allowExit();
      router.replace(`/${basePath}/records/${id}`);
    } catch (error) {
      if (id) {
        toast.error(
          `Bệnh án #${id} đã tạo; chưa hoàn tất ảnh: ${getErrorMessage(error)}. Bấm tiếp tục để thử lại, không tạo thêm bệnh án.`,
        );
      } else {
        toast.error(
          error instanceof ApiError && error.code === '1005'
            ? 'Không thể tạo thêm bệnh án. Hãy kiểm tra hồ sơ đang hoạt động của bệnh nhân.'
            : getErrorMessage(error),
        );
      }
    } finally {
      submitting.current = false;
      setFinishing(false);
    }
  };

  const submitClinicalDirect = async () => {
    if (create.isPending || submitting.current) return;
    if (familyHistory === 'Co' && !familyDetails.trim()) {
      toast.error('Vui lòng ghi rõ người thân và bệnh lý.');
      return;
    }
    if (resolvedPatientId <= 0) {
      toast.error('Vui lòng chọn bệnh nhân.');
      return;
    }
    submitting.current = true;
    setFinishing(true);
    try {
      const record = await create.mutateAsync({
        patient_id: resolvedPatientId,
        loai_benh_an: recordType,
        initial_clinic_diagnosis: initialDiagnosis.trim() || undefined,
        referral_diagnosis: referralDiagnosis.trim() || undefined,
        onset_duration_weeks: onsetWeeks ?? undefined,
        family_history: familyHistory || undefined,
        family_history_details: familyHistory === 'Co' ? familyDetails.trim() : undefined,
        treated_before_first_visit: treatedBefore,
      });
      toast.success('Đã tạo bệnh án.');
      allowExit();
      router.replace(`/${basePath}/records/${record.medical_record_id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      submitting.current = false;
      setFinishing(false);
    }
  };

  const showFooter = allowed && (!activeTemplateCode || Boolean(!template.isLoading && !template.error && template.data));

  if (isDesktopWeb && (isAdmin || isStaff)) {
    const base = isAdmin ? '/admin' : '/doctor';
    return (
      <AdminRecordCreateWebView
        allowed={allowed}
        hasExplicitPatientId={Boolean(patientId)}
        createdId={createdId}
        patientsLoading={patientsLoading}
        patientOptions={selectablePatients}
        pickedPatientId={pickedPatientId}
        onChangePatient={setPickedPatientId}
        recordType={recordType}
        onChangeRecordType={(next) => {
          setRecordType(next);
          if (patient && !createdId) {
            setTemplateTouched(false);
            setSelectedTemplate(next === 'CAP' && hasAcuteTemplate ? 'CAP_TU_KHAI' : NO_TEMPLATE);
          }
        }}
        templatesLoading={templatesQuery.isLoading}
        templateOptions={templateOptions}
        selectedTemplate={effectiveSelectedTemplate}
        onChangeTemplate={(v) => {
          setTemplateTouched(true);
          setSelectedTemplate(v);
          setValues({});
          setErrors({});
          setImages({});
        }}
        activeTemplateCode={activeTemplateCode}
        templateLoading={template.isLoading}
        templateError={template.error}
        templateData={template.data}
        onRetryTemplate={() => void template.refetch()}
        actor={actor}
        values={values}
        onChangeValues={setValues}
        errors={errors}
        images={images}
        onChangeImages={(questionId, next) =>
          setImages((prev) => ({ ...prev, [questionId]: next }))
        }
        initialDiagnosis={initialDiagnosis}
        onChangeInitialDiagnosis={setInitialDiagnosis}
        referralDiagnosis={referralDiagnosis}
        onChangeReferralDiagnosis={setReferralDiagnosis}
        onsetWeeks={onsetWeeks}
        onChangeOnsetWeeks={setOnsetWeeks}
        familyHistoryField={familyHistoryField}
        treatedBefore={treatedBefore}
        onChangeTreatedBefore={setTreatedBefore}
        showFooter={showFooter}
        submitting={finishing || create.isPending}
        hasDraft={hasDraft}
        onSubmit={() => void (activeTemplateCode ? submitWithTemplate() : submitClinicalDirect())}
        onBack={() => (router.canGoBack() ? router.back() : router.replace(`${base}/records`))}
        onNavigateHome={() => router.navigate(base)}
        onNavigateRecords={() => router.navigate(`${base}/records`)}
        confirmDialog={confirmDialog}
      />
    );
  }

  if (isDesktopWeb && patient) {
    return (
      <PatientRecordCreateWebView
        allowed={allowed}
        createdId={createdId}
        recordType={recordType}
        onChangeRecordType={(next) => {
          setRecordType(next);
          if (patient && !createdId) {
            setTemplateTouched(false);
            setSelectedTemplate(next === 'CAP' && hasAcuteTemplate ? 'CAP_TU_KHAI' : NO_TEMPLATE);
          }
        }}
        templatesLoading={templatesQuery.isLoading}
        templateOptions={templateOptions}
        selectedTemplate={effectiveSelectedTemplate}
        onChangeTemplate={(v) => {
          setTemplateTouched(true);
          setSelectedTemplate(v);
          setValues({});
          setErrors({});
          setImages({});
        }}
        activeTemplateCode={activeTemplateCode}
        templateLoading={template.isLoading}
        templateError={template.error}
        templateData={template.data}
        onRetryTemplate={() => void template.refetch()}
        actor={actor}
        values={values}
        onChangeValues={setValues}
        errors={errors}
        images={images}
        onChangeImages={(questionId, next) =>
          setImages((prev) => ({ ...prev, [questionId]: next }))
        }
        initialDiagnosis={initialDiagnosis}
        onChangeInitialDiagnosis={setInitialDiagnosis}
        referralDiagnosis={referralDiagnosis}
        onChangeReferralDiagnosis={setReferralDiagnosis}
        onsetWeeks={onsetWeeks}
        onChangeOnsetWeeks={setOnsetWeeks}
        familyHistoryField={familyHistoryField}
        treatedBefore={treatedBefore}
        onChangeTreatedBefore={setTreatedBefore}
        showFooter={showFooter}
        submitting={finishing || create.isPending}
        hasDraft={hasDraft}
        onSubmit={() => void (activeTemplateCode ? submitWithTemplate() : submitClinicalDirect())}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/patient/records'))}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateRecords={() => router.navigate('/patient/records')}
        onOpenGuidedIntake={() => router.push(INTAKE_START)}
        confirmDialog={confirmDialog}
      />
    );
  }

  return (
    <Screen
      header={
        <AppHeader
          title="Tạo bệnh án mới"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }
      footer={
        showFooter ? (
          <Button
            title="Tạo bệnh án"
            fullWidth
            loading={finishing || create.isPending}
            onPress={() => void (activeTemplateCode ? submitWithTemplate() : submitClinicalDirect())}
          />
        ) : undefined
      }
    >
      {!allowed ? (
        <EmptyState
          title="Không thể tạo bệnh án"
          description="Chọn bệnh nhân từ danh sách và kiểm tra quyền tài khoản."
        />
      ) : (
        <View className="gap-4">
          <Card className="gap-4">
            {isAdmin && !patientId && (
              <SelectField
                label="Bệnh nhân"
                required
                disabled={Boolean(createdId) || patientsLoading}
                placeholder={patientsLoading ? 'Đang tải danh sách...' : 'Chọn bệnh nhân'}
                options={selectablePatients}
                value={pickedPatientId}
                onChange={(v) => {
                  if (createdId) return;
                  setPickedPatientId(v);
                }}
              />
            )}
            <View className="gap-1.5">
              <Text variant="label" tone="muted">
                Phân loại bệnh án
              </Text>
              <SegmentedControl
                value={recordType}
                onChange={(next) => {
                  if (createdId) return;
                  setRecordType(next);
                  if (patient) {
                    setTemplateTouched(false);
                    setSelectedTemplate(next === 'CAP' && hasAcuteTemplate ? 'CAP_TU_KHAI' : NO_TEMPLATE);
                  }
                }}
                options={[
                  { value: 'MAN', label: 'Mày đay mạn (MAN)' },
                  { value: 'CAP', label: 'Mày đay cấp (CAP)' },
                ]}
              />
            </View>

            <SelectField
              label="Biểu mẫu câu hỏi"
              disabled={Boolean(createdId) || templatesQuery.isLoading}
              options={templateOptions}
              value={effectiveSelectedTemplate}
              onChange={(v) => {
                if (createdId) return;
                setTemplateTouched(true);
                setSelectedTemplate(v);
                setValues({});
                setErrors({});
                setImages({});
              }}
            />
          </Card>

          {activeTemplateCode ? (
            template.isLoading ? (
              <Spinner />
            ) : template.error || !template.data ? (
              <ErrorState
                description={template.error ? getErrorMessage(template.error) : 'Không tải được biểu mẫu.'}
                onRetry={() => void template.refetch()}
              />
            ) : (
              <View className="gap-4">
                <Text variant="h3">{template.data.name}</Text>
                <ClinicalForm
                  template={template.data}
                  actor={actor}
                  values={values}
                  onChange={setValues}
                  errors={errors}
                  renderAttachments={(question, canEdit) => (
                    <QuestionImageField
                      question={question}
                      answer={values[question.question_id]}
                      images={images[question.question_id]}
                      onChange={(next) => setImages((prev) => ({ ...prev, [question.question_id]: next }))}
                      editable={canEdit && !createdId}
                      context={{ question_id: question.question_id }}
                    />
                  )}
                />
              </View>
            )
          ) : (
            <Card className="gap-4">
              {patient && (
                <Text variant="caption" tone="muted">
                  Hồ sơ mạn tính sẽ được khởi tạo cho bạn; các thông tin chẩn đoán chuyên sâu sẽ do bác sĩ bổ sung khi thăm khám.
                </Text>
              )}
              <TextField
                label="Chẩn đoán ban đầu tại phòng khám"
                placeholder="VD: Mày đay mạn tính tự phát"
                value={initialDiagnosis}
                onChange={setInitialDiagnosis}
              />
              <TextField
                label="Chẩn đoán tuyến trước (nếu có)"
                placeholder="VD: Dị ứng chưa rõ nguyên nhân"
                value={referralDiagnosis}
                onChange={setReferralDiagnosis}
              />
              <NumberField
                label="Thời gian khởi phát (tuần)"
                placeholder="VD: 8"
                value={onsetWeeks}
                onChange={setOnsetWeeks}
              />
              {familyHistoryField}
              <SwitchField
                label="Đã điều trị trước khi đến khám"
                value={treatedBefore}
                onChange={setTreatedBefore}
              />
            </Card>
          )}
        </View>
      )}
      {confirmDialog}
    </Screen>
  );
}
