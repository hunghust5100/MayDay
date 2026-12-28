import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pill, Plus, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useFieldArray, useFormState, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { canEditClinicalRecord, isPatientUser, useSession } from '@/core/auth';
import { useExamsList } from '@/features/exams';
import { RecordSelector, useRecordDetail } from '@/features/medical-records';
import { DateField, FormField, SelectField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode, useUnsavedChangesGuard } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  ContentModal,
  Divider,
  EmptyState,
  ErrorState,
  InfoRow,
  Screen,
  SectionHeader,
  Spinner,
  Text,
} from '@/shared/ui';
import { formatDate, formatDateTime, toApiDate } from '@/shared/utils';

import {
  useCreatePrescription,
  useMedicinesCatalog,
  usePrescriptions,
  useStopInstructions,
  useUpsertStopInstructions,
} from '../hooks/usePrescriptions';
import { prescriptionSchema, type PrescriptionFormValues } from '../schemas';
import { DoctorPrescriptionsWebView } from '../components/web/DoctorPrescriptionsWebView';
import { PatientPrescriptionsWebView } from '../components/web/PatientPrescriptionsWebView';
import type { StopInstruction } from '../types';

const groupNames: Record<string, string> = {
  'Khang histamine H1 TH2': 'Kháng histamine H1 thế hệ 2',
  'Sinh hoc/dich': 'Sinh học / đích',
  'Uc che mien dich': 'Ức chế miễn dịch',
  'Corticosteroid toan than': 'Corticosteroid toàn thân',
  Khac: 'Khác',
};
const purposes: Record<string, string> = {
  'Test huyet thanh tu than': 'Test huyết thanh tự thân',
  'Test kich thich': 'Test kích thích',
  Khac: 'Khác',
};
const EMPTY_ITEM = {
  medicine_id: '',
  medicine_name: '',
  dosage: '',
  frequency: '',
  duration: '',
  instruction: '',
};

function parseRecordId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
}

/** Đơn thuốc — xem đơn thuốc theo bệnh án (bệnh nhân & bác sĩ) hoặc kê đơn mới (bác sĩ). */
export function PrescriptionsScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const { recordId: paramRecordId, examId } = useLocalSearchParams<{ recordId?: string; examId?: string }>();
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const prescribingRole = user ? canEditClinicalRecord(user.role_id, user.role_name) : false;

  const [recordId, setRecordId] = useState<number | null>(() => parseRecordId(paramRecordId));

  const [writingFor, setWritingFor] = useState<number | null>(null);
  const detail = useRecordDetail(prescribingRole && recordId ? recordId : 0);
  const canPrescribe =
    prescribingRole &&
    detail.isSuccess &&
    !['completed', 'cancelled'].includes(detail.data.status) &&
    (!detail.data.assigned_doctor_id ||
      detail.data.assigned_doctor_id === (user?.person_id ?? user?.user_id));
  const visits = useExamsList(canPrescribe ? recordId : null);
  const [selectedExam, setSelectedExam] = useState<number | null>(() => parseRecordId(examId));
  const selected =
    visits.data?.find((v) => v.exam_id === selectedExam) ??
    (visits.data?.length === 1 ? visits.data[0] : undefined);
  const listQuery = usePrescriptions(recordId);
  const medicinesQuery = useMedicinesCatalog(canPrescribe);
  const createMutation = useCreatePrescription(recordId);
  const stopMutation = useUpsertStopInstructions(recordId);

  const [stopTargetId, setStopTargetId] = useState<number | null>(null);
  const [stopMedName, setStopMedName] = useState('');
  const [stopDays, setStopDays] = useState('5');
  const [groups, setGroups] = useState<Record<string, string>>({});
  const treatmentGroups = Array.from(
    new Set((medicinesQuery.data ?? []).flatMap((m) => (m.treatment_group ? [m.treatment_group] : []))),
  );
  const [stopDate, setStopDate] = useState(toApiDate(new Date()));
  const [otherPurpose, setOtherPurpose] = useState('');
  const [stopPurpose, setStopPurpose] = useState('');
  const stopQuery = useStopInstructions(stopTargetId);
  const submitting = useRef(false);

  const form = useZodForm(prescriptionSchema, {
    defaultValues: { note: '', items: [{ ...EMPTY_ITEM }] },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });
  const watchedItems = useWatch({ control: form.control, name: 'items' });

  const { isDirty } = useFormState({ control: form.control });
  const { confirmDialog } = useUnsavedChangesGuard(isDirty);
  const [nextRecordId, setNextRecordId] = useState<number | null>(null);
  const selectRecord = (nextId: number) => {
    if (nextId === recordId || submitting.current) return;
    if (recordId !== null && isDirty) {
      setNextRecordId(nextId);
      return;
    }
    setRecordId(nextId);
  };

  const onBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (isDesktopWeb && !isPatientUser(user)) {
    return (
      <DoctorPrescriptionsWebView
        recordId={recordId}
        examId={parseRecordId(examId)}
        initialRecordId={parseRecordId(paramRecordId)}
        onSelectRecord={setRecordId}
        editable={Boolean(canPrescribe)}
        detailError={detail.isError}
        onRetryDetail={() => void detail.refetch()}
        onNavigateHome={() => router.navigate('/doctor')}
      />
    );
  }

  if (isDesktopWeb && isPatientUser(user)) {
    return (
      <PatientPrescriptionsWebView
        recordId={recordId}
        initialRecordId={parseRecordId(paramRecordId)}
        onSelectRecord={selectRecord}
        prescriptions={listQuery.data ?? []}
        isLoading={listQuery.isLoading}
        isError={listQuery.isError}
        onRetry={() => void listQuery.refetch()}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateFollowUp={(id) =>
          router.push(
            id
              ? ({
                  pathname: '/patient/follow-up' as '/patient/follow-up',
                  params: { recordId: String(id) },
                } as never)
              : ('/patient/follow-up' as never),
          )
        }
      />
    );
  }

  const submit = (values: PrescriptionFormValues) => {
    if (!recordId || !canPrescribe || !selected || submitting.current) return;
    submitting.current = true;
    createMutation.mutate(
      {
        medical_record_id: recordId,
        exam_id: selected.exam_id,
        note: values.note?.trim() || undefined,
        items: values.items.map((item) => ({
          medicine_id: item.medicine_id?.trim() || undefined,
          medicine_name: item.medicine_name.trim(),
          dosage: item.dosage?.trim() || undefined,
          frequency: item.frequency?.trim() || undefined,
          duration: item.duration?.trim() || undefined,
          instruction: item.instruction?.trim() || undefined,
        })),
      },
      {
        onSettled: () => {
          submitting.current = false;
        },
        onSuccess: () => {
          setWritingFor(null);
          form.reset({ note: '', items: [{ ...EMPTY_ITEM }] });
        },
      },
    );
  };

  return (
    <Screen header={<AppHeader title="Đơn thuốc" onBack={onBack} />}>
      <View className="gap-3 roomy:gap-4">
        <RecordSelector
          value={recordId}
          onChange={selectRecord}
          disabled={createMutation.isPending}
          initialRecordId={parseRecordId(paramRecordId)}
        />

        {detail.isError && <ErrorState onRetry={() => void detail.refetch()} />}
        {recordId !== null && canPrescribe && !!listQuery.data?.length && writingFor !== recordId && (
          <Button title="Kê đơn cho lần tái khám" onPress={() => setWritingFor(recordId)} />
        )}
        {recordId !== null &&
          canPrescribe &&
          listQuery.isSuccess &&
          (!listQuery.data?.length || writingFor === recordId) && (
            <Card padding="lg" className="gap-3 roomy:gap-4">
              <SectionHeader title="Kê đơn thuốc" className="mb-0 mt-0" />
              {visits.isLoading ? (
                <Spinner />
              ) : visits.isError ? (
                <ErrorState onRetry={() => void visits.refetch()} />
              ) : !visits.data?.length ? (
                <Button
                  title="Tạo lần khám trước khi kê đơn"
                  onPress={() =>
                    router.push({ pathname: '/doctor/exams', params: { recordId: String(recordId) } })
                  }
                />
              ) : (
                <SelectField
                  required
                  label="Lần khám"
                  disabled={createMutation.isPending}
                  value={selected?.exam_id ?? null}
                  onChange={setSelectedExam}
                  options={visits.data.map((v) => ({
                    value: v.exam_id,
                    label:
                      'Lần ' +
                      (v.visit_number ?? v.exam_id) +
                      (v.exam_date ? ' · ' + formatDate(v.exam_date) : ''),
                  }))}
                />
              )}

              {fields.map((fieldItem, index) => (
                <View key={fieldItem.id} className="gap-3 rounded-card border border-border bg-bg p-3">
                  <View className="flex-row items-center gap-2">
                    <Text variant="label" className="min-w-0 flex-1">
                      Thuốc {index + 1}
                    </Text>
                    {fields.length > 1 && (
                      <Button
                        title="Xóa"
                        variant="danger-soft"
                        size="sm"
                        leftIcon={Trash2}
                        onPress={() => remove(index)}
                      />
                    )}
                  </View>

                  {(medicinesQuery.data?.length ?? 0) > 0 && (
                    <>
                      {treatmentGroups.length > 0 && (
                        <SelectField
                          label="Nhóm điều trị"
                          value={groups[fieldItem.id] || 'all'}
                          options={['all', ...treatmentGroups].map((value) => ({
                            value,
                            label: value === 'all' ? 'Tất cả' : (groupNames[value] ?? value),
                          }))}
                          onChange={(value) => {
                            setGroups((prev) => ({ ...prev, [fieldItem.id]: value }));
                            const selected = watchedItems?.[index]?.medicine_id;
                            if (
                              selected &&
                              value !== 'all' &&
                              !medicinesQuery.data?.some(
                                (m) => m.medicine_id === selected && m.treatment_group === value,
                              )
                            ) {
                              form.setValue(`items.${index}.medicine_id`, '', { shouldDirty: true });
                              form.setValue(`items.${index}.medicine_name`, '', { shouldDirty: true });
                            }
                          }}
                        />
                      )}
                      <SelectField
                        label="Chọn từ danh mục thuốc"
                        placeholder="Hoặc tự nhập tên thuốc bên dưới"
                        options={(medicinesQuery.data ?? [])
                          .filter(
                            (m) =>
                              !groups[fieldItem.id] ||
                              groups[fieldItem.id] === 'all' ||
                              groups[fieldItem.id] === m.treatment_group,
                          )
                          .map((m) => ({
                            value: m.medicine_id,
                            label: m.medicine_name,
                            description:
                              [m.active_ingredient, m.treatment_group].filter(Boolean).join(' · ') ||
                              undefined,
                          }))}
                        value={watchedItems?.[index]?.medicine_id || null}
                        onChange={(medId) => {
                          const picked = medicinesQuery.data?.find((m) => m.medicine_id === medId);
                          form.setValue(`items.${index}.medicine_id`, medId, { shouldDirty: true });
                          if (picked) {
                            form.setValue(`items.${index}.medicine_name`, picked.medicine_name, {
                              shouldDirty: true,
                            });
                          }
                        }}
                      />
                    </>
                  )}

                  <FormField
                    control={form.control}
                    name={`items.${index}.medicine_name`}
                    render={(field) => (
                      <TextField
                        label="Tên thuốc"
                        required
                        placeholder="VD: Loratadine 10mg"
                        value={field.value}
                        onChange={(nextName) => {
                          field.onChange(nextName);
                          const currentMedId = watchedItems?.[index]?.medicine_id;
                          if (currentMedId) {
                            const picked = medicinesQuery.data?.find((m) => m.medicine_id === currentMedId);
                            if (!picked || picked.medicine_name !== nextName.trim()) {
                              form.setValue(`items.${index}.medicine_id`, '');
                            }
                          }
                        }}
                        onBlur={field.onBlur}
                        error={field.error}
                      />
                    )}
                  />

                  <View className="gap-3 roomy:flex-row">
                    <View className="min-w-0 roomy:flex-1">
                      <FormField
                        control={form.control}
                        name={`items.${index}.dosage`}
                        render={(field) => (
                          <TextField
                            label="Liều dùng"
                            required
                            error={field.error}
                            placeholder="VD: 10mg"
                            value={field.value}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                          />
                        )}
                      />
                    </View>
                    <View className="min-w-0 roomy:flex-1">
                      <FormField
                        control={form.control}
                        name={`items.${index}.duration`}
                        render={(field) => (
                          <TextField
                            label="Thời gian dùng"
                            required
                            error={field.error}
                            placeholder="VD: 7 ngày"
                            value={field.value}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                          />
                        )}
                      />
                    </View>
                  </View>

                  <FormField
                    control={form.control}
                    name={`items.${index}.frequency`}
                    render={(field) => (
                      <TextField
                        label="Tần suất"
                        placeholder="VD: 1 viên/ngày"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`items.${index}.instruction`}
                    render={(field) => (
                      <TextField
                        label="Hướng dẫn sử dụng"
                        placeholder="VD: Uống sau bữa ăn sáng"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                </View>
              ))}

              <FormField
                control={form.control}
                name="note"
                render={(field) => (
                  <TextField
                    label="Ghi chú đơn thuốc"
                    placeholder="Lời dặn thêm cho bệnh nhân..."
                    multiline
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />

              <View className="gap-2">
                <Button
                  title="Thêm dòng thuốc"
                  variant="soft"
                  leftIcon={Plus}
                  fullWidth
                  onPress={() => append({ ...EMPTY_ITEM })}
                />
                <Button
                  title={createMutation.isPending ? 'Đang lưu...' : 'Lưu đơn thuốc'}
                  fullWidth
                  disabled={!selected}
                  loading={createMutation.isPending}
                  onPress={() => void form.handleSubmit(submit)()}
                />
              </View>
            </Card>
          )}

        {recordId !== null && (
          <Card padding="lg" className="gap-3">
            <SectionHeader title="Đơn thuốc đã kê" className="mb-0 mt-0" />
            {listQuery.isLoading ? (
              <Spinner />
            ) : listQuery.isError ? (
              <ErrorState onRetry={() => void listQuery.refetch()} />
            ) : (listQuery.data?.length ?? 0) === 0 ? (
              <EmptyState icon={Pill} title="Chưa có đơn thuốc" />
            ) : (
              <View className="gap-3 roomy:gap-4">
                {listQuery.data!.map((rx, rxIndex) => (
                  <View key={rx.id} className="gap-2">
                    {rxIndex > 0 && <Divider className="mb-2" />}
                    <View className="flex-row items-center justify-between gap-2">
                      <Badge label={`Đơn #${rx.id}`} tone="primary" />
                      <Text variant="caption" tone="muted">
                        {rx.exam_id ? 'Lần khám #' + rx.exam_id + ' · ' : ''}
                        {formatDateTime(rx.created_at)}
                      </Text>
                    </View>
                    {rx.doctor_name && <InfoRow label="Bác sĩ kê đơn" value={rx.doctor_name} />}
                    {rx.items.map((item, idx) => (
                      <View
                        key={item.id ?? `${rx.id}-${item.medicine_name}-${idx}`}
                        className="rounded-input border border-border bg-bg p-3"
                      >
                        <Text weight="bold">{item.medicine_name}</Text>
                        <Text variant="caption" tone="muted" className="mt-1">
                          {[item.dosage, item.frequency, item.duration].filter(Boolean).join(' · ') ||
                            'Chưa ghi liều dùng'}
                        </Text>
                        {item.instruction && (
                          <Text variant="caption" className="mt-1">
                            Hướng dẫn: {item.instruction}
                          </Text>
                        )}
                      </View>
                    ))}
                    {rx.note && (
                      <Text variant="caption" tone="muted">
                        Ghi chú: {rx.note}
                      </Text>
                    )}
                    {rx.medications_to_stop_before_follow_up && (
                      <Text variant="caption" tone="warning">
                        Thuốc cần ngưng trước tái khám: {rx.medications_to_stop_before_follow_up}
                      </Text>
                    )}
                    {canPrescribe && (
                      <Button
                        title="Cập nhật hướng dẫn ngưng thuốc"
                        variant="ghost"
                        size="sm"
                        className="self-start"
                        onPress={() => {
                          setStopTargetId(rx.id);
                          setStopMedName('');
                          setStopDays('5');
                          setStopPurpose('');
                          setOtherPurpose('');
                          setStopDate(toApiDate(new Date()));
                        }}
                      />
                    )}
                  </View>
                ))}
              </View>
            )}
          </Card>
        )}
      </View>
      <ContentModal
        visible={stopTargetId !== null}
        title="Hướng dẫn ngưng thuốc trước tái khám"
        onClose={() => setStopTargetId(null)}
      >
        <View className="gap-3">
          {stopQuery.isError ? (
            <ErrorState onRetry={() => void stopQuery.refetch()} />
          ) : stopQuery.isLoading ? (
            <Spinner />
          ) : (stopQuery.data?.instructions?.length ?? 0) > 0 ? (
            <View className="gap-2">
              <Text variant="label" tone="muted">
                Danh sách thuốc đang hướng dẫn ngưng
              </Text>
              {stopQuery.data!.instructions.map((ins, idx) => (
                <View
                  key={ins.stop_instruction_id ?? `${ins.medication_to_stop}-${idx}`}
                  className="flex-row items-center justify-between gap-2 rounded-input border border-border bg-bg p-2.5"
                >
                  <View className="min-w-0 flex-1">
                    <Text weight="semibold">{ins.medication_to_stop}</Text>
                    <Text variant="caption" tone="muted">
                      {[
                        ins.duration_off_days != null ? `Ngưng ${ins.duration_off_days} ngày` : null,
                        ins.purpose && (purposes[ins.purpose] ?? ins.purpose),
                        ins.other_purpose_details,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Theo chỉ định'}
                    </Text>
                  </View>
                  <Button
                    title="Xóa"
                    size="sm"
                    variant="danger-soft"
                    leftIcon={Trash2}
                    disabled={stopMutation.isPending}
                    onPress={() => {
                      if (!stopTargetId) return;
                      const remaining: StopInstruction[] = stopQuery
                        .data!.instructions.filter((_, i) => i !== idx)
                        .map((item) => ({
                          medication_to_stop: item.medication_to_stop,
                          stop_from_date: item.stop_from_date ?? toApiDate(new Date()),
                          duration_off_days: item.duration_off_days ?? undefined,
                          purpose: item.purpose ?? undefined,
                          other_purpose_details: item.other_purpose_details ?? undefined,
                        }));
                      stopMutation.mutate({ prescriptionId: stopTargetId, instructions: remaining });
                    }}
                  />
                </View>
              ))}
            </View>
          ) : null}
          <TextField
            label="Thêm thuốc cần ngưng"
            placeholder="VD: Kháng histamin H1"
            value={stopMedName}
            onChange={setStopMedName}
          />
          <TextField
            label="Số ngày ngưng"
            keyboardType="number-pad"
            value={stopDays}
            onChange={setStopDays}
          />
          <DateField label="Bắt đầu ngừng thuốc" value={stopDate} onChange={setStopDate} />
          <SelectField
            label="Mục đích"
            options={Object.entries(purposes).map(([value, label]) => ({ value, label }))}
            value={stopPurpose || null}
            onChange={setStopPurpose}
          />
          {stopPurpose === 'Khac' && (
            <TextField label="Ghi rõ mục đích" value={otherPurpose} onChange={setOtherPurpose} />
          )}
          {!/^[1-9]\d*$/.test(stopDays) && <Text tone="danger">Số ngày phải là số nguyên dương.</Text>}
          <Button
            title="Lưu hướng dẫn"
            loading={stopMutation.isPending}
            disabled={
              !stopQuery.isSuccess ||
              !stopDate ||
              !stopMedName.trim() ||
              !/^[1-9]\d*$/.test(stopDays) ||
              (stopPurpose === 'Khac' && !otherPurpose.trim())
            }
            onPress={() => {
              if (!stopTargetId || !stopMedName.trim()) return;
              const nextItem: StopInstruction = {
                medication_to_stop: stopMedName.trim(),
                stop_from_date: stopDate,
                duration_off_days: Number(stopDays),
                other_purpose_details: stopPurpose === 'Khac' ? otherPurpose.trim() : undefined,
                purpose: stopPurpose.trim() || undefined,
              };
              const existing: StopInstruction[] = (stopQuery.data?.instructions ?? []).map((item) => ({
                medication_to_stop: item.medication_to_stop,
                stop_from_date: item.stop_from_date ?? toApiDate(new Date()),
                duration_off_days: item.duration_off_days ?? undefined,
                purpose: item.purpose ?? undefined,
                other_purpose_details: item.other_purpose_details ?? undefined,
              }));
              const merged = existing.filter(
                (e) => e.medication_to_stop.toLowerCase() !== nextItem.medication_to_stop.toLowerCase(),
              );
              merged.push(nextItem);
              stopMutation.mutate(
                { prescriptionId: stopTargetId, instructions: merged },
                {
                  onSuccess: () => {
                    setStopMedName('');
                    setStopPurpose('');
                    setStopTargetId(null);
                  },
                },
              );
            }}
          />
        </View>
      </ContentModal>
      <ConfirmDialog
        visible={nextRecordId !== null}
        title="Đổi bệnh án?"
        description="Đổi bệnh án sẽ xóa nội dung đang nhập."
        confirmLabel="Đổi bệnh án"
        cancelLabel="Tiếp tục nhập"
        onCancel={() => setNextRecordId(null)}
        onConfirm={() => {
          if (nextRecordId === null) return;
          form.reset({ note: '', items: [{ ...EMPTY_ITEM }] });
          setRecordId(nextRecordId);
          setNextRecordId(null);
        }}
      />
      {confirmDialog}
    </Screen>
  );
}
