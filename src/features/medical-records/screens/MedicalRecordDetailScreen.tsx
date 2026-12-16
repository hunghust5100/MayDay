import { useLocalSearchParams, useRouter } from 'expo-router';
import { CheckCircle2, Lock, Save, Trash2, XCircle } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { canEditClinicalRecord, getRoleGroup, ROLE_IDS, useSession } from '@/core/auth';
import { getErrorMessage } from '@/core/api';
import { QuestionImageField, useRecordImages } from '@/features/media';
import type { ImageSelections } from '@/shared/types/clinical-form';
import {
  ClinicalForm,
  serializeAnswers,
  useTemplate,
  validateForm,
  type ClinicalTemplate,
  type FormValues,
} from '@/features/dynamic-form';
import { TextField } from '@/shared/form';
import { useUnsavedChangesGuard } from '@/shared/hooks';
import {
  AppHeader,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  InfoRow,
  Screen,
  Spinner,
  StatusBadge,
  Text,
  toast,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { useRecord, useRecordMutations } from '../hooks/useRecords';
import { recordUpdateSchema } from '../schemas';
import type { MedicalRecord, RecordAnswer, RecordSummary } from '../types';
import { saveRecordImages, visibleRecordImages } from '../api/record-media';

function toValues(answers: RecordAnswer[], template: ClinicalTemplate): FormValues {
  const values: FormValues = {};
  for (const answer of answers) {
    const q = template.sections.flatMap((s) => s.questions).find((q) => q.question_id === answer.question_id);
    const raw = answer.answer_value?.value;
    values[answer.question_id] =
      answer.answer_text ??
      (typeof raw === 'string' ||
      typeof raw === 'number' ||
      (Array.isArray(raw) && raw.every((v) => typeof v === 'string'))
        ? raw
        : (q?.options?.find((o) => Number(o.id) === answer.question_option_id)?.option_value ?? null));
  }
  return values;
}

function DetailForm({
  record,
  summary,
  answers,
  template,
}: {
  record: MedicalRecord;
  summary?: RecordSummary;
  answers: RecordAnswer[];
  template: ClinicalTemplate;
}) {
  const router = useRouter();
  const { user } = useSession();
  const mutations = useRecordMutations(record.medical_record_id);
  const initialValues = useMemo(() => toValues(answers, template), [answers, template]);
  const initialValuesJson = useMemo(() => JSON.stringify(initialValues), [initialValues]);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [savedValuesJson, setSavedValuesJson] = useState(initialValuesJson);
  const [instructions, setInstructions] = useState(record.instructions ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<'completed' | 'cancelled' | 'delete' | null>(null);
  const linkedImages = useRecordImages(answers);
  const [imageDraft, setImageDraft] = useState<ImageSelections>({});
  const [savingImages, setSavingImages] = useState(false);
  const saving = useRef(false);
  const images = { ...linkedImages.images, ...imageDraft };

  const patient = user?.role_id === ROLE_IDS.PATIENT;
  const doctor = user ? canEditClinicalRecord(user.role_id) : false;
  const assigned = doctor && record.assigned_doctor_id === user?.user_id;
  const editable = Boolean(
    user &&
      (patient
        ? record.patient_id === user.user_id && record.status === 'pending'
        : assigned && record.status === 'in_progress'),
  );
  const canEditInstructions = assigned && record.status === 'in_progress';
  const dirty =
    (editable && (JSON.stringify(values) !== savedValuesJson || Object.keys(imageDraft).length > 0)) ||
    (canEditInstructions && instructions !== (record.instructions ?? ''));
  const { confirmDialog, allowExit } = useUnsavedChangesGuard(dirty);

  if (!user) return null;

  const actor = editable ? (patient ? 'patient' : 'doctor') : 'readonly';
  const busy =
    mutations.save.isPending ||
    mutations.update.isPending ||
    mutations.remove.isPending ||
    mutations.accept.isPending ||
    savingImages;
  const canSaveAnswers = !busy && !linkedImages.isLoading && !linkedImages.isError;

  const saveAnswers = async () => {
    if (!canSaveAnswers || saving.current) return false;
    const desired = visibleRecordImages(template, values, images);
    const validation = validateForm(template, values, actor, { images: desired });
    setErrors(validation);
    if (Object.keys(validation).length) {
      toast.warning('Kiểm tra các câu hỏi được đánh dấu trong phiếu.');
      return false;
    }
    const body = serializeAnswers(template, values, actor, desired);
    saving.current = true;
    setSavingImages(true);
    try {
      if (body.length) await mutations.save.mutateAsync(body);
      try {
        await saveRecordImages(record.medical_record_id, template, values, images, actor, linkedImages.images);
        setImageDraft({});
        setSavedValuesJson(JSON.stringify(values));
      } catch (error) {
        toast.error(`Ảnh chưa lưu đầy đủ: ${getErrorMessage(error)}. Bấm lưu để thử lại.`);
        throw error;
      }
    } finally {
      saving.current = false;
      setSavingImages(false);
    }
    return true;
  };

  const finish = async () => {
    if (!confirm || busy) return;
    try {
      if (confirm === 'delete') {
        await mutations.remove.mutateAsync();
        allowExit();
        toast.success('Đã xóa bệnh án.');
        if (router.canGoBack()) router.back();
        else router.replace('/admin/records');
      } else {
        const body = recordUpdateSchema.parse({ status: confirm, instructions });
        if (confirm === 'completed' && !(await saveAnswers())) {
          setConfirm(null);
          return;
        }
        await mutations.update.mutateAsync(body);
        setSavedValuesJson(JSON.stringify(values));
        setImageDraft({});
        toast.success(confirm === 'completed' ? 'Đã chốt bệnh án.' : 'Đã hủy bệnh án.');
      }
      setConfirm(null);
    } catch {
      /* MutationCache hiển thị lỗi; giữ nguyên nội dung người dùng. */
    }
  };

  return (
    <Screen header={<AppHeader title={`Bệnh án #${record.medical_record_id}`} onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />}>
      <View className="gap-3 roomy:gap-4">
        <Card padding="lg" className="gap-1">
          <View className="mb-2 flex-row items-center justify-between gap-2">
            <Text variant="h2" className="flex-1">
              {summary?.patient_name ?? record.patient_name ?? `Bệnh nhân #${record.patient_id}`}
            </Text>
            <StatusBadge status={record.status} />
          </View>
          <InfoRow label="Ngày tạo" value={formatDateTime(record.created_at)} />
          <Divider />
          <InfoRow
            label="Bác sĩ phụ trách"
            value={
              record.assigned_doctor_name ??
              (record.assigned_doctor_id ? `Bác sĩ #${record.assigned_doctor_id}` : 'Chưa tiếp nhận')
            }
          />
          {record.completed_at && (
            <>
              <Divider />
              <InfoRow label="Hoàn thành" value={formatDateTime(record.completed_at)} />
            </>
          )}
        </Card>

        <Text variant="h3">{template.name}</Text>
        {linkedImages.isLoading && <Text tone="muted">Đang tải ảnh đính kèm…</Text>}
        {linkedImages.isError && (
          <ErrorState title="Chưa tải được ảnh đính kèm" onRetry={() => linkedImages.refetch()} />
        )}
        <ClinicalForm
          template={template}
          values={values}
          onChange={(next) => {
            if (!busy) setValues(next);
          }}
          actor={actor}
          errors={errors}
          renderAttachments={(question, canEdit) => (
            <QuestionImageField
              question={question}
              answer={values[question.question_id]}
              images={images[question.question_id] ?? []}
              editable={canEdit && !busy}
              context={{
                medical_record_id: record.medical_record_id,
                question_id: question.question_id,
                category: 'answer',
              }}
              onChange={(next) => setImageDraft((current) => ({ ...current, [question.question_id]: next }))}
            />
          )}
        />

        {patient && (
          <Button
            title="Theo dõi tổn thương của bệnh án"
            variant="soft"
            fullWidth
            onPress={() =>
              router.push({ pathname: '/patient/lesions', params: { recordId: record.medical_record_id } })
            }
          />
        )}
        {!patient && getRoleGroup(user.role_id) !== 'admin' && (
          <Button
            title="Xem kho ảnh bệnh nhân"
            variant="soft"
            fullWidth
            onPress={() =>
              router.push({
                pathname: '/doctor/media',
                params: {
                  userId: record.patient_id,
                  recordId: record.medical_record_id,
                  recordStatus: record.status,
                },
              })
            }
          />
        )}

        <Card padding="lg" className="gap-3 roomy:gap-4">
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="h3" className="flex-1">
              Chỉ dẫn & Kết luận khám
            </Text>
            <StatusBadge status={record.status} />
          </View>

          {canEditInstructions ? (
            <TextField
              label="Chỉ dẫn của bác sĩ"
              placeholder="Nhập chẩn đoán, hướng dẫn chăm sóc hoặc dặn dò tái khám..."
              multiline
              value={instructions}
              onChange={setInstructions}
            />
          ) : (
            <View className="gap-1.5 rounded-input bg-surface-2 p-3">
              <Text variant="label" tone="muted">
                Chỉ dẫn của bác sĩ
              </Text>
              <Text tone={record.instructions ? 'default' : 'muted'}>
                {record.instructions || 'Chưa có chỉ dẫn'}
              </Text>
            </View>
          )}

          {editable && !canEditInstructions && (
            <Button
              title="Lưu câu trả lời"
              leftIcon={Save}
              fullWidth
              disabled={!canSaveAnswers}
              loading={savingImages}
              onPress={async () => {
                try {
                  if (await saveAnswers()) toast.success('Đã lưu câu trả lời.');
                } catch {
                  /* giữ dữ liệu */
                }
              }}
            />
          )}

          {doctor && record.status === 'pending' && (
            <Button
              title="Tiếp nhận khám"
              leftIcon={CheckCircle2}
              fullWidth
              disabled={busy}
              loading={mutations.accept.isPending}
              onPress={() => mutations.accept.mutate()}
            />
          )}

          {canEditInstructions && (
            <>
              <View className="flex-row items-start gap-2.5 rounded-input bg-warning-soft/70 px-3 py-2.5">
                <Icon as={Lock} size={16} color="warning" />
                <Text variant="caption" className="flex-1 text-warning-strong">
                  Sau khi chốt bệnh án, toàn bộ câu trả lời và chỉ dẫn sẽ chuyển sang chế độ chỉ đọc.
                </Text>
              </View>
              <View className="gap-2.5">
                <Button
                  title="Lưu tạm câu trả lời"
                  variant="outline"
                  leftIcon={Save}
                  fullWidth
                  disabled={!canSaveAnswers}
                  loading={savingImages}
                  onPress={async () => {
                    try {
                      if (await saveAnswers()) toast.success('Đã lưu câu trả lời.');
                    } catch {
                      /* giữ dữ liệu */
                    }
                  }}
                />
                <Button
                  title="Chốt bệnh án"
                  leftIcon={CheckCircle2}
                  fullWidth
                  disabled={!canSaveAnswers}
                  onPress={() => setConfirm('completed')}
                />
                <Divider className="my-1" />
                <Button
                  title="Hủy bệnh án"
                  variant="danger-soft"
                  leftIcon={XCircle}
                  fullWidth
                  disabled={busy}
                  onPress={() => setConfirm('cancelled')}
                />
              </View>
            </>
          )}

          {getRoleGroup(user.role_id) === 'admin' && (
            <>
              <Divider />
              <Button
                title="Xóa bệnh án"
                variant="danger-soft"
                leftIcon={Trash2}
                fullWidth
                disabled={busy}
                onPress={() => setConfirm('delete')}
              />
            </>
          )}
        </Card>
      </View>

      <ConfirmDialog
        visible={confirm !== null}
        title={
          confirm === 'delete' ? 'Xóa bệnh án?' : confirm === 'cancelled' ? 'Hủy bệnh án?' : 'Chốt bệnh án?'
        }
        description={
          confirm === 'delete'
            ? 'Bệnh án và các câu trả lời sẽ bị xóa. Tệp ảnh gốc được giữ lại.'
            : confirm === 'cancelled'
              ? 'Bệnh án sẽ chuyển sang trạng thái đã hủy (chỉ đọc). Các thay đổi chưa lưu sẽ không được áp dụng.'
              : 'Các câu trả lời được lưu trước khi hoàn tất bệnh án. Sau đó hồ sơ sẽ chuyển sang chế độ chỉ đọc.'
        }
        destructive={confirm !== 'completed'}
        loading={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          void finish();
        }}
      />
      {confirmDialog}
    </Screen>
  );
}

function RecordDetail({ id }: { id: number }) {
  const router = useRouter();
  const { detail, summary, answers } = useRecord(id);
  const template = useTemplate(detail.data?.template_id);
  const loading = detail.isLoading || answers.isLoading || (detail.isSuccess && template.isLoading);

  if (!detail.data || !answers.data || !template.data) {
    return (
      <Screen header={<AppHeader title="Chi tiết bệnh án" onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />}>
        {loading ? (
          <Spinner />
        ) : (
          <ErrorState
            onRetry={() => {
              detail.refetch();
              answers.refetch();
              summary.refetch();
              template.refetch();
            }}
          />
        )}
      </Screen>
    );
  }
  return (
    <DetailForm
      key={`${id}-${detail.data.status}`}
      record={detail.data}
      summary={summary.data}
      answers={answers.data}
      template={template.data}
    />
  );
}

export function MedicalRecordDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  if (!/^[1-9]\d*$/.test(id ?? '')) {
    return (
      <Screen header={<AppHeader title="Chi tiết bệnh án" onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />}>
        <EmptyState title="Bệnh án không hợp lệ" />
      </Screen>
    );
  }
  return <RecordDetail id={Number(id)} />;
}
