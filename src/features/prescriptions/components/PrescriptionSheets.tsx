import { Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { useFieldArray, useFormState, useWatch } from 'react-hook-form';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { DateField, FormField, SelectField, TextField, useZodForm } from '@/shared/form';
import { BottomSheet, Button, ConfirmDialog, ErrorState, Spinner, Text } from '@/shared/ui';
import { formatDate, toApiDate } from '@/shared/utils';

import {
  useCreatePrescription,
  useMedicinesCatalog,
  useStopInstructions,
  useUpsertStopInstructions,
} from '../hooks/usePrescriptions';
import { prescriptionSchema, type PrescriptionFormValues } from '../schemas';
import type { StopInstruction } from '../types';

export const PRESCRIPTION_GROUP_NAMES: Record<string, string> = {
  'Khang histamine H1 TH2': 'Kháng histamine H1 thế hệ 2',
  'Sinh hoc/dich': 'Sinh học / đích',
  'Uc che mien dich': 'Ức chế miễn dịch',
  'Corticosteroid toan than': 'Corticosteroid toàn thân',
  Khac: 'Khác',
};

export const STOP_PURPOSES: Record<string, string> = {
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

export type ExamOptionItem = {
  exam_id: number;
  visit_number?: number | null;
  exam_date?: string | null;
};

export function CreatePrescriptionSheet({
  visible,
  recordId,
  lockedExamId,
  exams,
  examsLoading,
  examsError,
  onRetryExams,
  onCreateExamFirst,
  onClose,
}: {
  visible: boolean;
  recordId: number | null;
  lockedExamId?: number | null;
  exams?: readonly ExamOptionItem[];
  examsLoading?: boolean;
  examsError?: boolean;
  onRetryExams?: () => void;
  onCreateExamFirst?: () => void;
  onClose: () => void;
}) {
  const medicinesQuery = useMedicinesCatalog(visible);
  const createMutation = useCreatePrescription(recordId);

  const [selectedExam, setSelectedExam] = useState<number | null>(lockedExamId ?? null);
  const [groups, setGroups] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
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

  const medicines = useMemo(() => medicinesQuery.data ?? [], [medicinesQuery.data]);
  const treatmentGroups = useMemo(
    () => Array.from(new Set(medicines.flatMap((m) => (m.treatment_group ? [m.treatment_group] : [])))),
    [medicines],
  );

  const resolvedExamId = useMemo(() => {
    if (lockedExamId && lockedExamId > 0) return lockedExamId;
    if (selectedExam && exams?.some((v) => v.exam_id === selectedExam)) return selectedExam;
    if (exams?.length === 1) return exams[0].exam_id;
    return null;
  }, [exams, lockedExamId, selectedExam]);

  const closeClean = () => {
    setFormError(null);
    setConfirmDiscard(false);
    form.reset({ note: '', items: [{ ...EMPTY_ITEM }] });
    setGroups({});
    onClose();
  };

  const requestClose = () => {
    if (createMutation.isPending) return;
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    closeClean();
  };

  const submit = (values: PrescriptionFormValues) => {
    if (!recordId || !resolvedExamId || submitting.current) {
      if (!resolvedExamId) setFormError('Vui lòng chọn lần khám trước khi lưu đơn thuốc.');
      return;
    }
    setFormError(null);
    submitting.current = true;
    createMutation.mutate(
      {
        medical_record_id: recordId,
        exam_id: resolvedExamId,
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
          closeClean();
        },
        onError: (e) => {
          setFormError(getErrorMessage(e));
        },
      },
    );
  };

  return (
    <>
      <BottomSheet
        visible={visible && !confirmDiscard}
        fixedHeight
        title="Kê đơn thuốc mới"
        onClose={requestClose}
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Hủy"
              size="sm"
              variant="outline"
              className="min-w-0 flex-1 self-stretch"
              disabled={createMutation.isPending}
              onPress={requestClose}
            />
            <Button
              title="Lưu đơn thuốc"
              size="sm"
              className="min-w-0 flex-1 self-stretch"
              disabled={!resolvedExamId}
              loading={createMutation.isPending}
              onPress={() => void form.handleSubmit(submit)()}
            />
          </View>
        }
      >
        <ScrollView
          className="flex-1"
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-3 pb-4"
        >
          {formError ? (
            <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
              <Text variant="caption" tone="danger">
                {formError}
              </Text>
            </View>
          ) : null}

          {!lockedExamId ? (
            examsLoading ? (
              <Spinner />
            ) : examsError ? (
              <ErrorState onRetry={onRetryExams} />
            ) : !exams?.length ? (
              <View className="gap-2 rounded-card border border-border bg-bg p-3">
                <Text variant="caption" tone="muted">
                  Bệnh án chưa có lần khám nào để gắn đơn thuốc.
                </Text>
                {onCreateExamFirst ? (
                  <Button
                    title="Tạo lần khám trước"
                    size="sm"
                    variant="soft"
                    onPress={() => {
                      closeClean();
                      onCreateExamFirst();
                    }}
                  />
                ) : null}
              </View>
            ) : (
              <SelectField
                required
                label="Lần khám"
                disabled={createMutation.isPending}
                value={resolvedExamId}
                onChange={setSelectedExam}
                options={exams.map((v) => ({
                  value: v.exam_id,
                  label:
                    'Lần ' +
                    (v.visit_number ?? v.exam_id) +
                    (v.exam_date ? ' · ' + formatDate(v.exam_date) : ''),
                }))}
              />
            )
          ) : null}

          {fields.map((fieldItem, index) => (
            <View key={fieldItem.id} className="gap-3 rounded-card border border-border bg-bg p-3">
              <View className="flex-row items-center gap-2">
                <Text variant="label" className="min-w-0 flex-1">
                  Thuốc {index + 1}
                </Text>
                {fields.length > 1 ? (
                  <Button
                    title="Xóa"
                    variant="danger-soft"
                    size="sm"
                    leftIcon={Trash2}
                    onPress={() => remove(index)}
                  />
                ) : null}
              </View>

              {medicines.length > 0 ? (
                <>
                  {treatmentGroups.length > 0 ? (
                    <SelectField
                      label="Nhóm điều trị"
                      value={groups[fieldItem.id] || 'all'}
                      options={['all', ...treatmentGroups].map((value) => ({
                        value,
                        label: value === 'all' ? 'Tất cả nhóm' : (PRESCRIPTION_GROUP_NAMES[value] ?? value),
                      }))}
                      onChange={(value) => {
                        setGroups((prev) => ({ ...prev, [fieldItem.id]: value }));
                        const currentSelected = watchedItems?.[index]?.medicine_id;
                        if (
                          currentSelected &&
                          value !== 'all' &&
                          !medicines.some(
                            (m) => m.medicine_id === currentSelected && m.treatment_group === value,
                          )
                        ) {
                          form.setValue(`items.${index}.medicine_id`, '', { shouldDirty: true });
                          form.setValue(`items.${index}.medicine_name`, '', { shouldDirty: true });
                        }
                      }}
                    />
                  ) : null}
                  <SelectField
                    label="Chọn từ danh mục thuốc"
                    placeholder="Hoặc tự nhập tên thuốc bên dưới"
                    options={medicines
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
                          [
                            m.active_ingredient,
                            m.treatment_group
                              ? (PRESCRIPTION_GROUP_NAMES[m.treatment_group] ?? m.treatment_group)
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ') || undefined,
                      }))}
                    value={watchedItems?.[index]?.medicine_id || null}
                    onChange={(medId) => {
                      const picked = medicines.find((m) => m.medicine_id === medId);
                      form.setValue(`items.${index}.medicine_id`, medId, { shouldDirty: true });
                      if (picked) {
                        form.setValue(`items.${index}.medicine_name`, picked.medicine_name, {
                          shouldDirty: true,
                        });
                      }
                    }}
                  />
                </>
              ) : null}

              <FormField
                control={form.control}
                name={`items.${index}.medicine_name`}
                render={(field) => (
                  <TextField
                    label="Tên thuốc"
                    required
                    placeholder="VD: Bilastine 20mg"
                    value={field.value}
                    onChange={(nextName) => {
                      field.onChange(nextName);
                      const currentMedId = watchedItems?.[index]?.medicine_id;
                      if (currentMedId) {
                        const picked = medicines.find((m) => m.medicine_id === currentMedId);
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

              <View className="flex-row gap-2.5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={form.control}
                    name={`items.${index}.dosage`}
                    render={(field) => (
                      <TextField
                        label="Liều dùng"
                        required
                        error={field.error}
                        placeholder="VD: 20mg"
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={form.control}
                    name={`items.${index}.duration`}
                    render={(field) => (
                      <TextField
                        label="Thời gian"
                        required
                        error={field.error}
                        placeholder="VD: 14 ngày"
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
                    placeholder="VD: Uống trước ăn 1 giờ"
                    multiline
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </View>
          ))}

          <Button
            title="Thêm dòng thuốc"
            size="sm"
            variant="soft"
            leftIcon={Plus}
            onPress={() => append({ ...EMPTY_ITEM })}
          />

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
        </ScrollView>
      </BottomSheet>

      <ConfirmDialog
        visible={confirmDiscard}
        title="Hủy đơn thuốc đang soạn?"
        description="Nội dung đơn thuốc chưa lưu sẽ bị xóa."
        confirmLabel="Hủy bỏ"
        cancelLabel="Tiếp tục soạn"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={closeClean}
      />
    </>
  );
}

export function StopInstructionsSheet({
  visible,
  recordId,
  prescriptionId,
  onClose,
}: {
  visible: boolean;
  recordId: number | null;
  prescriptionId: number | null;
  onClose: () => void;
}) {
  const stopQuery = useStopInstructions(visible ? prescriptionId : null);
  const stopMutation = useUpsertStopInstructions(recordId);

  const [stopMedName, setStopMedName] = useState('');
  const [stopDays, setStopDays] = useState('5');
  const [stopDate, setStopDate] = useState(() => toApiDate(new Date()));
  const [stopPurpose, setStopPurpose] = useState('');
  const [otherPurpose, setOtherPurpose] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const validDays = /^[1-9]\d*$/.test(stopDays);
  const canSubmit =
    Boolean(prescriptionId) &&
    stopQuery.isSuccess &&
    Boolean(stopDate) &&
    Boolean(stopMedName.trim()) &&
    validDays &&
    (stopPurpose !== 'Khac' || Boolean(otherPurpose.trim()));

  const handleClose = () => {
    setFormError(null);
    setStopMedName('');
    setStopDays('5');
    setStopPurpose('');
    setOtherPurpose('');
    onClose();
  };

  const handleAdd = () => {
    if (!prescriptionId || !canSubmit) return;
    setFormError(null);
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
      { prescriptionId, instructions: merged },
      {
        onSuccess: () => {
          setStopMedName('');
          setStopPurpose('');
          setOtherPurpose('');
          handleClose();
        },
        onError: (e) => setFormError(getErrorMessage(e)),
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      title="Hướng dẫn ngưng thuốc trước tái khám"
      onClose={handleClose}
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Đóng"
            size="sm"
            variant="outline"
            className="min-w-0 flex-1 self-stretch"
            onPress={handleClose}
          />
          <Button
            title="Lưu hướng dẫn"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            loading={stopMutation.isPending}
            disabled={!canSubmit}
            onPress={handleAdd}
          />
        </View>
      }
    >
      <ScrollView
        className="shrink"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3 pb-3"
      >
        {formError ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {formError}
            </Text>
          </View>
        ) : null}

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
                      ins.purpose && (STOP_PURPOSES[ins.purpose] ?? ins.purpose),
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
                    if (!prescriptionId) return;
                    const remaining: StopInstruction[] = stopQuery
                      .data!.instructions.filter((_, i) => i !== idx)
                      .map((item) => ({
                        medication_to_stop: item.medication_to_stop,
                        stop_from_date: item.stop_from_date ?? toApiDate(new Date()),
                        duration_off_days: item.duration_off_days ?? undefined,
                        purpose: item.purpose ?? undefined,
                        other_purpose_details: item.other_purpose_details ?? undefined,
                      }));
                    stopMutation.mutate(
                      { prescriptionId, instructions: remaining },
                      { onError: (e) => setFormError(getErrorMessage(e)) },
                    );
                  }}
                />
              </View>
            ))}
          </View>
        ) : null}

        <TextField
          label="Thuốc cần ngưng"
          required
          placeholder="VD: Kháng histamin H1"
          value={stopMedName}
          onChange={setStopMedName}
        />
        <View className="flex-row gap-2.5">
          <View className="min-w-0 flex-1">
            <TextField
              label="Số ngày ngưng"
              required
              keyboardType="number-pad"
              value={stopDays}
              onChange={setStopDays}
              error={stopDays && !validDays ? 'Số nguyên dương' : undefined}
            />
          </View>
          <View className="min-w-0 flex-1">
            <DateField label="Bắt đầu ngưng" value={stopDate} onChange={setStopDate} />
          </View>
        </View>
        <SelectField
          label="Mục đích"
          placeholder="Chọn mục đích ngưng thuốc"
          options={Object.entries(STOP_PURPOSES).map(([value, label]) => ({ value, label }))}
          value={stopPurpose || null}
          onChange={setStopPurpose}
        />
        {stopPurpose === 'Khac' ? (
          <TextField
            label="Ghi rõ mục đích"
            required
            multiline
            value={otherPurpose}
            onChange={setOtherPurpose}
          />
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
