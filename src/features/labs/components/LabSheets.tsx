import { Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { useFieldArray, useFormState } from 'react-hook-form';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import {
  ClinicalRadioChips,
  ConditionalSubBox,
  LAB_REFERENCE_RANGES,
  UnitNumberInput,
} from '@/features/exams/components/web/ClinicalWebPrimitives';
import { FormField, SelectField, TextField, useZodForm } from '@/shared/form';
import { BottomSheet, Button, ConfirmDialog, Divider, Spinner, Text } from '@/shared/ui';
import { formatDate } from '@/shared/utils';

import {
  useCreateLabRequest,
  useExamLabPanel,
  useRecordExams,
  useUpsertLabPanel,
} from '../hooks/useLabs';
import { labRequestSchema, type LabRequestFormValues } from '../schemas';
import type { LabPanelInput } from '../types';

const EMPTY_ITEM = { test_name: '', description: '' };

const LAB_3 = [
  { value: 'Duong tinh', label: 'Dương tính' },
  { value: 'Am tinh', label: 'Âm tính' },
  { value: 'Chua lam', label: 'Chưa làm' },
];
const LAB_2 = [
  { value: 'Duong tinh', label: 'Dương tính' },
  { value: 'Am tinh', label: 'Âm tính' },
];

const NUMERIC_PANEL_FIELDS: [keyof LabPanelInput, string, string][] = [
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

const PANEL_TEXT_KEYS: (keyof LabPanelInput)[] = [
  'autologous_serum_skin_test_result',
  'asst_wheal_diameter_mm',
  'basophil_activation_test_result',
  'anti_tpo_ige_result',
  'anti_il24_ige_result',
  'ana_hep2_result',
  'thyroid_ultrasound',
  'other_tests',
  'other_lab_notes',
];

function toNum(v?: string): number | undefined {
  if (!v) return undefined;
  const n = Number(v.trim().replace(',', '.'));
  return v.trim() && Number.isFinite(n) ? n : undefined;
}

/** BottomSheet chỉ định xét nghiệm cận lâm sàng (Android edge-to-edge). */
export function CreateLabRequestSheet({
  visible,
  recordId,
  onClose,
}: {
  visible: boolean;
  recordId: number | null;
  onClose: () => void;
}) {
  const createMutation = useCreateLabRequest(recordId);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const submitting = useRef(false);

  const form = useZodForm(labRequestSchema, {
    defaultValues: { note: '', items: [{ ...EMPTY_ITEM }] },
  });
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'items',
  });
  const { isDirty } = useFormState({ control: form.control });

  const closeClean = () => {
    setFormError(null);
    setConfirmDiscard(false);
    form.reset({ note: '', items: [{ ...EMPTY_ITEM }] });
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

  const submit = (values: LabRequestFormValues) => {
    if (!recordId || submitting.current) return;
    setFormError(null);
    submitting.current = true;
    createMutation.mutate(
      {
        medical_record_id: recordId,
        note: values.note?.trim() || undefined,
        items: values.items.map((item) => ({
          test_name: item.test_name.trim(),
          description: item.description?.trim() || undefined,
        })),
      },
      {
        onSettled: () => {
          submitting.current = false;
        },
        onSuccess: closeClean,
        onError: (e) => setFormError(getErrorMessage(e)),
      },
    );
  };

  return (
    <>
      <BottomSheet
        visible={visible && !confirmDiscard}
        fixedHeight
        title="Chỉ định xét nghiệm mới"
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
              title="Lưu chỉ định"
              size="sm"
              className="min-w-0 flex-1 self-stretch"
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

          {fields.map((fieldItem, index) => (
            <View key={fieldItem.id} className="gap-3 rounded-card border border-border bg-bg p-3">
              <View className="flex-row items-center gap-2">
                <Text variant="label" className="min-w-0 flex-1">
                  Xét nghiệm {index + 1}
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

              <FormField
                control={form.control}
                name={`items.${index}.test_name`}
                render={(field) => (
                  <TextField
                    label="Tên xét nghiệm"
                    required
                    placeholder="VD: Định lượng IgE toàn phần"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    error={field.error}
                  />
                )}
              />

              <FormField
                control={form.control}
                name={`items.${index}.description`}
                render={(field) => (
                  <TextField
                    label="Chi tiết chỉ định"
                    multiline
                    placeholder="VD: Đánh giá dị ứng & tự miễn"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </View>
          ))}

          <Button
            title="Thêm xét nghiệm"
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
                label="Ghi chú chung"
                placeholder="Lưu ý lấy mẫu, nhịn ăn..."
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
        title="Hủy chỉ định đang soạn?"
        description="Nội dung chỉ định xét nghiệm chưa lưu sẽ bị xóa."
        confirmLabel="Hủy bỏ"
        cancelLabel="Tiếp tục soạn"
        destructive
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={closeClean}
      />
    </>
  );
}

/**
 * BottomSheet nhập đầy đủ bảng chỉ số xét nghiệm Mục 5.1 (tự miễn) & 5.2 (sinh hóa/huyết học).
 * Luôn pre-fill dữ liệu sẵn có từ GET /lab-results?exam_id=... qua useMemo để PUT không bao giờ ghi đè rỗng.
 */
export function LabPanelSheet({
  visible,
  recordId,
  onClose,
}: {
  visible: boolean;
  recordId: number | null;
  onClose: () => void;
}) {
  const examsQuery = useRecordExams(visible ? recordId : null);
  const exams = useMemo(
    () => (examsQuery.data ?? []).filter((e) => Number(e.exam_id) > 0),
    [examsQuery.data],
  );
  const [pickedExamId, setPickedExamId] = useState<number | null>(null);
  const resolvedExamId = useMemo(() => {
    if (pickedExamId && exams.some((e) => Number(e.exam_id) === pickedExamId)) return pickedExamId;
    return exams[0]?.exam_id ? Number(exams[0].exam_id) : null;
  }, [exams, pickedExamId]);

  const panelQuery = useExamLabPanel(visible ? resolvedExamId : null);
  const upsertPanel = useUpsertLabPanel(recordId);
  const [editsByExam, setEditsByExam] = useState<Record<string, Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const examKey = resolvedExamId ? String(resolvedExamId) : 'new';

  const formValues = useMemo(() => {
    const src = panelQuery.data ?? {};
    const base: Record<string, string> = {};
    for (const [k] of NUMERIC_PANEL_FIELDS) {
      const v = src[k];
      if (v != null && v !== '') base[k] = String(v);
    }
    for (const k of PANEL_TEXT_KEYS) {
      const v = src[k];
      if (v != null && v !== '') base[k] = String(v);
    }
    return { ...base, ...(editsByExam[examKey] ?? {}) };
  }, [editsByExam, examKey, panelQuery.data]);

  const setField = (key: string, value: string) => {
    setEditsByExam((prev) => ({
      ...prev,
      [examKey]: { ...(prev[examKey] ?? {}), [key]: value },
    }));
    setFormError(null);
  };

  const handleClose = () => {
    setFormError(null);
    setEditsByExam({});
    onClose();
  };

  const handleSave = () => {
    if (!recordId || upsertPanel.isPending) return;
    setFormError(null);
    const payload: LabPanelInput = {
      record_id: recordId,
      exam_id: resolvedExamId ?? undefined,
      autologous_serum_skin_test_result:
        formValues.autologous_serum_skin_test_result?.trim() || undefined,
      asst_wheal_diameter_mm:
        formValues.autologous_serum_skin_test_result === 'Duong tinh'
          ? toNum(formValues.asst_wheal_diameter_mm)
          : undefined,
      basophil_activation_test_result:
        formValues.basophil_activation_test_result?.trim() || undefined,
      anti_tpo_ige_result: formValues.anti_tpo_ige_result?.trim() || undefined,
      anti_il24_ige_result: formValues.anti_il24_ige_result?.trim() || undefined,
      ana_hep2_result: formValues.ana_hep2_result?.trim() || undefined,
      wbc: toNum(formValues.wbc),
      crp: toNum(formValues.crp),
      total_ige: toNum(formValues.total_ige),
      eosinophils: toNum(formValues.eosinophils),
      basophils: toNum(formValues.basophils),
      neutrophils: toNum(formValues.neutrophils),
      lymphocytes: toNum(formValues.lymphocytes),
      platelets: toNum(formValues.platelets),
      esr_1h: toNum(formValues.esr_1h),
      esr_2h: toNum(formValues.esr_2h),
      tsh: toNum(formValues.tsh),
      ft4: toNum(formValues.ft4),
      ft3: toNum(formValues.ft3),
      anti_tpo: toNum(formValues.anti_tpo),
      acute_tryptase: toNum(formValues.acute_tryptase),
      baseline_tryptase: toNum(formValues.baseline_tryptase),
      thyroid_ultrasound: formValues.thyroid_ultrasound?.trim() || undefined,
      other_tests: formValues.other_tests?.trim() || undefined,
      other_lab_notes: formValues.other_lab_notes?.trim() || undefined,
    };

    upsertPanel.mutate(payload, {
      onSuccess: () => {
        setEditsByExam({});
        onClose();
      },
      onError: (e) => setFormError(getErrorMessage(e)),
    });
  };

  return (
    <BottomSheet
      visible={visible}
      fixedHeight
      title="Chỉ số cận lâm sàng (5.1 – 5.2)"
      onClose={handleClose}
      footer={
        <View className="flex-row items-stretch gap-2">
          <Button
            title="Hủy"
            size="sm"
            variant="outline"
            className="min-w-0 flex-1 self-stretch"
            onPress={handleClose}
          />
          <Button
            title="Lưu kết quả"
            size="sm"
            className="min-w-0 flex-1 self-stretch"
            loading={upsertPanel.isPending}
            disabled={panelQuery.isLoading}
            onPress={handleSave}
          />
        </View>
      }
    >
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="gap-3.5 pb-4"
      >
        {formError ? (
          <View className="rounded-input border border-danger/30 bg-danger-soft px-3 py-2">
            <Text variant="caption" tone="danger">
              {formError}
            </Text>
          </View>
        ) : null}

        {exams.length > 0 ? (
          <SelectField
            label="Lần khám áp dụng"
            value={resolvedExamId}
            onChange={setPickedExamId}
            options={exams.map((e) => ({
              value: Number(e.exam_id),
              label: `Lần ${e.visit_number ?? e.exam_id}${e.exam_date ? ` · ${formatDate(e.exam_date)}` : ''}`,
            }))}
          />
        ) : null}

        {panelQuery.isLoading ? (
          <Spinner className="my-6" />
        ) : (
          <>
            <Text variant="label" tone="primary">
              5.1 Xét nghiệm tự miễn
            </Text>

            <ClinicalRadioChips
              label="Test huyết thanh tự thân (ASST)"
              compact
              value={formValues.autologous_serum_skin_test_result ?? ''}
              onChange={(v) => setField('autologous_serum_skin_test_result', v)}
              options={LAB_3}
            />
            {formValues.autologous_serum_skin_test_result === 'Duong tinh' ? (
              <ConditionalSubBox>
                <UnitNumberInput
                  label="Đường kính sẩn ASST"
                  unit="mm"
                  decimal
                  min={0}
                  max={999}
                  value={formValues.asst_wheal_diameter_mm ?? ''}
                  onChange={(v) => setField('asst_wheal_diameter_mm', v)}
                />
              </ConditionalSubBox>
            ) : null}

            <ClinicalRadioChips
              label="Hoạt hóa bạch cầu ái kiềm (BAT)"
              compact
              value={formValues.basophil_activation_test_result ?? ''}
              onChange={(v) => setField('basophil_activation_test_result', v)}
              options={LAB_3}
            />
            <ClinicalRadioChips
              label="IgE kháng TPO"
              compact
              value={formValues.anti_tpo_ige_result ?? ''}
              onChange={(v) => setField('anti_tpo_ige_result', v)}
              options={LAB_3}
            />
            <ClinicalRadioChips
              label="IgE kháng IL-24"
              compact
              value={formValues.anti_il24_ige_result ?? ''}
              onChange={(v) => setField('anti_il24_ige_result', v)}
              options={LAB_3}
            />
            <ClinicalRadioChips
              label="ANA HEp-2"
              compact
              value={formValues.ana_hep2_result ?? ''}
              onChange={(v) => setField('ana_hep2_result', v)}
              options={LAB_2}
            />

            <Divider />

            <Text variant="label" tone="primary">
              5.2 Huyết học, sinh hóa & tuyến giáp
            </Text>

            <View className="flex-row flex-wrap gap-2.5">
              {NUMERIC_PANEL_FIELDS.map(([key, label, unit]) => (
                <View key={key} className="w-[48%]">
                  <UnitNumberInput
                    label={label}
                    unit={unit}
                    decimal
                    min={0}
                    max={999999}
                    refRange={LAB_REFERENCE_RANGES[key]}
                    value={formValues[key] ?? ''}
                    onChange={(v) => setField(key, v)}
                  />
                </View>
              ))}
            </View>

            <TextField
              label="Siêu âm tuyến giáp"
              multiline
              value={formValues.thyroid_ultrasound ?? ''}
              onChange={(v) => setField('thyroid_ultrasound', v)}
            />
            <TextField
              label="Xét nghiệm khác"
              multiline
              value={formValues.other_tests ?? ''}
              onChange={(v) => setField('other_tests', v)}
            />
            <TextField
              label="Ghi chú cận lâm sàng"
              multiline
              value={formValues.other_lab_notes ?? ''}
              onChange={(v) => setField('other_lab_notes', v)}
            />
          </>
        )}
      </ScrollView>
    </BottomSheet>
  );
}
