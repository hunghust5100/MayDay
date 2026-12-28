import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useFormState, useWatch } from 'react-hook-form';
import { Pressable, View } from 'react-native';
import type { z } from 'zod';

import { FormField, MultiSelectField, NumberField, SelectField, SwitchField, TextField, useZodForm } from '@/shared/form';
import { Button, Card, ConfirmDialog, Icon, Text } from '@/shared/ui';

import { questionSchemaForTemplate, type questionSchema } from '../schemas';
import type { TemplateDetail, TemplateQuestion, TemplateSection } from '../types';
import { newContentCode, QUESTION_FIELD_LABELS } from '../utils/rule-editor';
import { QUESTION_LABELS, normalizeShowIfAnswer } from '../utils/tree';
import { BranchingRuleEditor, parseRulesDraft, rulesToDraft } from './BranchingRuleEditor';
import { OptionEditor } from './OptionEditor';

export type QuestionValues = z.output<typeof questionSchema>;

export function QuestionForm({
  template,
  section,
  initial,
  loading,
  errorMessage,
  onDirtyChange,
  onDraftChange,
  onSubmit,
  onCancel,
}: {
  template: TemplateDetail;
  section: TemplateSection;
  initial?: TemplateQuestion;
  loading: boolean;
  errorMessage?: string;
  onDirtyChange?: (dirty: boolean) => void;
  onDraftChange?: (draft: { text: string; type: TemplateQuestion['type_question'] }) => void;
  onSubmit: (values: QuestionValues) => void;
  onCancel: () => void;
}) {
  const [questionId] = useState(() => initial?.question_id ?? newContentCode('Q'));
  const [rules, setRules] = useState(() => rulesToDraft(initial?.condition_rules));
  const [rulesDirty, setRulesDirty] = useState(false);
  const [ruleError, setRuleError] = useState<string>();
  const [confirming, setConfirming] = useState<QuestionValues | null>(null);
  const [branchingOpen, setBranchingOpen] = useState(() =>
    Boolean(initial?.parent_question_id || initial?.condition_rules),
  );

  const schema = useMemo(
    () => questionSchemaForTemplate(template, section.section_id, initial?.question_id),
    [template, section.section_id, initial?.question_id],
  );
  const form = useZodForm(schema, {
    defaultValues: {
      question_id: questionId,
      question_text: initial?.question_text ?? '',
      type_question: initial?.type_question ?? 'text',
      order: initial?.order ?? Math.max(0, ...section.questions.map((q) => q.order)) + 1,
      placeholder: initial?.placeholder ?? '',
      help_text: initial?.help_text ?? '',
      is_required: initial?.is_required ?? 0,
      allow_image: initial?.allow_image ?? 0,
      parent_question_id: initial?.parent_question_id ?? null,
      show_if_answer: normalizeShowIfAnswer(initial?.show_if_answer),
      condition_rules: initial?.condition_rules ?? null,
      options: initial?.options ?? [],
    },
  });

  const { isDirty, errors } = useFormState({ control: form.control });

  useEffect(() => {
    onDirtyChange?.(isDirty || rulesDirty);
  }, [isDirty, rulesDirty, onDirtyChange]);

  const questionText = useWatch({ control: form.control, name: 'question_text' });
  const typeQuestion = useWatch({ control: form.control, name: 'type_question' });
  const parentQuestionId = useWatch({ control: form.control, name: 'parent_question_id' });
  const showIfAnswer = useWatch({ control: form.control, name: 'show_if_answer' });
  const options = useWatch({ control: form.control, name: 'options' });

  useEffect(() => {
    onDraftChange?.({
      text: questionText ?? '',
      type: typeQuestion ?? 'text',
    });
  }, [questionText, typeQuestion, onDraftChange]);
  const parent = section.questions.find((q) => q.question_id === parentQuestionId);
  const choices = typeQuestion === 'radio' || typeQuestion === 'checkbox';

  const submit = () => {
    if (loading) return;
    try {
      form.setValue(
        'condition_rules',
        parseRulesDraft(rules, template.sections.flatMap((s) => s.questions)),
      );
      setRuleError(undefined);
    } catch (error) {
      setRuleError(error instanceof Error ? error.message : 'Vui lòng kiểm tra lại điều kiện hiển thị.');
      return;
    }
    void form.handleSubmit((data) => {
      const destructive =
        initial &&
        (data.type_question !== initial.type_question ||
          initial.options.some((o) => !data.options.some((n) => n.id === o.id)));
      if (destructive) setConfirming(data);
      else onSubmit(data);
    })();
  };

  return (
    <View className="flex-1 justify-between gap-4">
      <View className="gap-4">
        <Card className="gap-4">
          <Text variant="h3">Nội dung câu hỏi</Text>
          <FormField
            control={form.control}
            name="question_text"
            render={(field) => (
              <TextField
                {...field}
                label="Nội dung câu hỏi"
                required
                placeholder="VD: Bạn có tiền sử dị ứng thuốc nào không?"
                disabled={loading}
                multiline
              />
            )}
          />
          <FormField
            control={form.control}
            name="type_question"
            render={(field) => (
              <SelectField
                {...field}
                presentation="dialog"
                label="Loại câu hỏi"
                disabled={loading}
                options={Object.entries(QUESTION_LABELS).map(([value, label]) => ({
                  value: value as TemplateQuestion['type_question'],
                  label,
                }))}
                onChange={(type) => {
                  field.onChange(type);
                  if (type === 'radio' || type === 'checkbox') {
                    if (form.getValues('options').length === 0) {
                      form.setValue(
                        'options',
                        [
                          { option_text: '', option_value: newContentCode('OPT'), order: 1, trigger_image_upload: 0 },
                          { option_text: '', option_value: newContentCode('OPT'), order: 2, trigger_image_upload: 0 },
                        ],
                        { shouldDirty: true },
                      );
                    }
                  } else {
                    form.setValue('options', []);
                  }
                }}
              />
            )}
          />
          {choices && (
            <OptionEditor
              value={options}
              onChange={(v) =>
                form.setValue(
                  'options',
                  v.map((o) => ({ ...o, trigger_image_upload: o.trigger_image_upload ?? 0 })),
                  { shouldDirty: true },
                )
              }
              disabled={loading}
            />
          )}
        </Card>

        <Card className="gap-4">
          <Text variant="h3">Cài đặt câu hỏi</Text>
          <FormField
            control={form.control}
            name="is_required"
            render={({ value, onChange }) => (
              <SwitchField
                label="Câu hỏi bắt buộc"
                value={value === 1}
                onChange={(v) => onChange(v ? 1 : 0)}
                disabled={loading}
              />
            )}
          />
          <FormField
            control={form.control}
            name="allow_image"
            render={({ value, onChange }) => (
              <SwitchField
                label="Cho phép đính kèm ảnh"
                value={value === 1}
                onChange={(v) => onChange(v ? 1 : 0)}
                disabled={loading}
              />
            )}
          />
          <FormField
            control={form.control}
            name="order"
            render={(field) => (
              <NumberField
                {...field}
                onChange={(v) => field.onChange(v ?? 0)}
                label="Thứ tự câu hỏi"
                required
                disabled={loading}
              />
            )}
          />
          <FormField
            control={form.control}
            name="placeholder"
            render={(field) => (
              <TextField
                {...field}
                label="Gợi ý nhập liệu"
                multiline
                containerClassName="min-h-[54px] py-2"
                inputClassName="min-h-[36px]"
                disabled={loading}
              />
            )}
          />
          <FormField
            control={form.control}
            name="help_text"
            render={(field) => <TextField {...field} label="Giải thích thêm" disabled={loading} multiline />}
          />
        </Card>

        <Card className="gap-4">
          <Pressable
            accessibilityRole="button"
            onPress={() => setBranchingOpen((prev) => !prev)}
            className="flex-row items-center justify-between gap-2 active:opacity-75">
            <View className="min-w-0 flex-1">
              <Text variant="h3">Rẽ nhánh & điều kiện hiển thị</Text>
            </View>
            <Icon as={branchingOpen ? ChevronUp : ChevronDown} size={18} color="muted" />
          </Pressable>

          {branchingOpen && (
            <View className="gap-4 border-t border-border pt-3">
              <FormField
                control={form.control}
                name="parent_question_id"
                render={({ value, onChange, error }) => (
                  <SelectField
                    presentation="dialog"
                    label="Câu hỏi cha"
                    error={error}
                    value={value ?? ''}
                    disabled={loading}
                    options={[
                      { value: '', label: 'Không có câu cha' },
                      ...section.questions
                        .filter((q) => q.question_id !== initial?.question_id)
                        .map((q) => ({ value: q.question_id, label: q.question_text })),
                    ]}
                    onChange={(id) => {
                      onChange(id || null);
                      form.setValue('show_if_answer', null, { shouldDirty: true });
                    }}
                  />
                )}
              />
              <SwitchField
                label="Hiện theo đáp án câu cha"
                value={showIfAnswer != null}
                disabled={loading || !parent || !['radio', 'checkbox'].includes(parent.type_question)}
                onChange={(v) =>
                  form.setValue('show_if_answer', v ? { option_values: [] } : null, { shouldDirty: true })
                }
              />
              {showIfAnswer != null && (
                <MultiSelectField
                  presentation="dialog"
                  label="Đáp án để hiện câu con"
                  value={showIfAnswer.option_values ?? []}
                  disabled={loading}
                  options={(parent?.options ?? []).map((o) => ({
                    value: o.option_value,
                    label: o.option_text,
                  }))}
                  onChange={(option_values) =>
                    form.setValue('show_if_answer', { option_values }, { shouldDirty: true })
                  }
                />
              )}
              <BranchingRuleEditor
                value={rules}
                onChange={(value) => {
                  setRules(value);
                  setRulesDirty(true);
                  setRuleError(undefined);
                }}
                questions={template.sections
                  .flatMap((s) => s.questions)
                  .filter((q) => q.question_id !== initial?.question_id)}
                disabled={loading}
              />
            </View>
          )}
        </Card>

        {Object.entries(errors).map(([key, error]) => (
          <Text key={key} tone="danger" accessibilityRole="alert">
            {QUESTION_FIELD_LABELS[key] ?? 'Thông tin câu hỏi'}:{' '}
            {error?.message ? String(error.message) : 'Vui lòng kiểm tra các thông tin trong mục này.'}
          </Text>
        ))}
        {Boolean(ruleError) && (
          <Text tone="danger" accessibilityRole="alert">
            {ruleError}
          </Text>
        )}
        {Boolean(errorMessage) && (
          <Text tone="danger" accessibilityRole="alert">
            {errorMessage}
          </Text>
        )}
      </View>

      <View className="flex-row gap-3">
        <Button title="Hủy" variant="outline" className="flex-1" disabled={loading} onPress={onCancel} />
        <Button
          title={initial ? 'Lưu thay đổi' : 'Lưu câu hỏi'}
          className="flex-1"
          loading={loading}
          onPress={submit}
        />
      </View>

      <ConfirmDialog
        visible={confirming !== null}
        title="Thay đổi cấu trúc câu hỏi?"
        destructive
        description="Đổi loại hoặc bỏ lựa chọn có thể làm mất lựa chọn cũ. Nếu mẫu đã được dùng trong bệnh án, bạn cần tạo mẫu mới để giữ nguyên dữ liệu đã ghi nhận."
        confirmLabel="Lưu thay đổi cấu trúc"
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) onSubmit(confirming);
          setConfirming(null);
        }}
      />
    </View>
  );
}
