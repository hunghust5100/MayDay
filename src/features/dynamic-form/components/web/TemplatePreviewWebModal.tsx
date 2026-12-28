import { CheckCircle2, FileText, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { CheckboxGroup, DateField, RadioGroup, TextField } from '@/shared/form';
import { Button, Card, EmptyState, Text, WebModal, type ImageItem } from '@/shared/ui';

import type { TemplateDetail, TemplateQuestion } from '../../types';
import {
  evaluateBranching,
  previewErrors,
  requiresTriggeredImage,
  type Answer,
  type Answers,
} from '../../utils/branching';
import { byOrder, getFilledByLabel, questionTree } from '../../utils/tree';
import { PreviewImageField } from '../PreviewImageField';

function PreviewQuestion({
  question: q,
  answer,
  onChange,
  images,
  onImages,
  error,
}: {
  question: TemplateQuestion;
  answer: Answer | undefined;
  onChange: (value: Answer) => void;
  images: ImageItem[];
  onImages: (images: ImageItem[]) => void;
  error?: string;
}) {
  const [numberText, setNumberText] = useState(answer == null ? '' : String(answer));
  const scalar = typeof answer === 'string' || typeof answer === 'number' ? String(answer) : '';
  const props = {
    label: q.question_text,
    required: q.is_required === 1,
    hint: q.help_text || undefined,
    error,
  };
  const options = byOrder(q.options).map((o) => ({
    value: o.option_value,
    label: o.option_text,
    description: o.trigger_image_upload === 1 ? 'Bắt buộc có ảnh khi chọn' : undefined,
  }));
  const triggered = requiresTriggeredImage(q, answer);

  return (
    <View className="gap-3 border-t border-border pt-4">
      {q.type_question === 'label' && (
        <View className="rounded-input border border-info/30 bg-info-soft/50 px-3.5 py-2.5">
          <Text weight="semibold" className="text-info-strong">{q.question_text}</Text>
          {Boolean(q.help_text) && (
            <Text variant="caption" tone="muted" className="mt-1">{q.help_text}</Text>
          )}
        </View>
      )}
      {q.type_question === 'text' && (
        <TextField
          {...props}
          value={scalar}
          onChange={onChange}
          placeholder={q.placeholder ?? undefined}
          multiline
        />
      )}
      {q.type_question === 'number' && (
        <TextField
          {...props}
          value={numberText}
          keyboardType="numbers-and-punctuation"
          placeholder={q.placeholder ?? undefined}
          onChange={(text) => {
            setNumberText(text);
            const n = Number(text.replace(',', '.'));
            onChange(text.trim() === '' ? null : Number.isFinite(n) ? n : text);
          }}
          error={
            numberText.trim() !== '' && !Number.isFinite(Number(numberText.replace(',', '.')))
              ? 'Vui lòng nhập một số hợp lệ.'
              : error
          }
        />
      )}
      {q.type_question === 'date' && (
        <DateField
          {...props}
          presentation="dialog"
          value={scalar}
          onChange={onChange}
          placeholder={q.placeholder ?? undefined}
        />
      )}
      {q.type_question === 'radio' && (
        <RadioGroup {...props} options={options} value={scalar} onChange={onChange} />
      )}
      {q.type_question === 'checkbox' && (
        <CheckboxGroup
          {...props}
          options={options}
          value={Array.isArray(answer) ? answer : []}
          onChange={onChange}
        />
      )}
      {q.type_question === 'image_upload' && Boolean(q.help_text) && (
        <Text tone="muted">{q.help_text}</Text>
      )}
      {(q.type_question === 'image_upload' || q.allow_image === 1 || triggered) && (
        <PreviewImageField
          label={
            q.type_question === 'image_upload'
              ? q.question_text
              : triggered
                ? 'Tải ảnh lên — bắt buộc theo lựa chọn'
                : 'Ảnh đính kèm (tùy chọn)'
          }
          required={triggered || (q.type_question === 'image_upload' && q.is_required === 1)}
          value={images}
          onChange={onImages}
          error={error}
        />
      )}
    </View>
  );
}

/** Modal Desktop Web xem thử & kiểm tra logic rẽ nhánh của mẫu phiếu khám. */
export function TemplatePreviewWebModal({
  visible,
  template,
  onClose,
}: {
  visible: boolean;
  template: TemplateDetail;
  onClose: () => void;
}) {
  const [answers, setAnswers] = useState<Answers>({});
  const [images, setImages] = useState<Record<string, ImageItem[]>>({});
  const [checked, setChecked] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  const result = evaluateBranching(template, answers);
  const errors = previewErrors(
    template,
    answers,
    Object.fromEntries(Object.entries(images).map(([id, items]) => [id, items.length])),
  );

  const change = (id: string, value: Answer) => {
    const next = { ...answers, [id]: value };
    const evaluated = evaluateBranching(template, next);
    setAnswers(evaluated.answers);
    const questions = template.sections.flatMap((section) => section.questions);
    setImages(
      Object.fromEntries(
        Object.entries(images).filter(([key]) => {
          const q = questions.find((question) => question.question_id === key);
          return (
            evaluated.visible[key] &&
            q &&
            (q.type_question === 'image_upload' ||
              q.allow_image === 1 ||
              requiresTriggeredImage(q, next[key]))
          );
        }),
      ),
    );
  };

  const resetPreview = () => {
    setAnswers({});
    setImages({});
    setChecked(false);
    setResetKey((v) => v + 1);
  };

  return (
    <WebModal
      visible={visible}
      onClose={onClose}
      title="Xem thử mẫu phiếu"
      subtitle={`${template.name} · Phiên bản ${template.version}`}
      size="xl"
      footer={
        <View className="w-full flex-row flex-wrap items-center justify-between gap-3">
          <View className="min-w-0 flex-1">
            {checked ? (
              <Text
                accessibilityRole="alert"
                variant="caption"
                weight="semibold"
                tone={Object.keys(errors).length ? 'danger' : 'primary'}
              >
                {Object.keys(errors).length
                  ? `Còn ${Object.keys(errors).length} câu cần trả lời hoặc bổ sung ảnh.`
                  : 'Các câu đang hiển thị đã đủ thông tin bắt buộc.'}
              </Text>
            ) : (
              <Text variant="caption" tone="muted">
                Thử chọn đáp án để kiểm tra điều kiện rẽ nhánh và bắt buộc ảnh.
              </Text>
            )}
          </View>

          <View className="flex-row items-center gap-2">
            {template.sections.length > 0 && (
              <>
                <Button
                  title="Xóa nhập thử"
                  size="sm"
                  variant="outline"
                  leftIcon={RotateCcw}
                  onPress={resetPreview}
                />
                <Button
                  title="Kiểm tra"
                  size="sm"
                  leftIcon={CheckCircle2}
                  onPress={() => setChecked(true)}
                />
              </>
            )}
            <Button title="Đóng" size="sm" variant="ghost" onPress={onClose} />
          </View>
        </View>
      }
    >
      <View className="gap-4">
        {!template.sections.length ? (
          <EmptyState
            icon={FileText}
            title="Mẫu chưa có nội dung"
            description="Hãy thêm phần và câu hỏi trước khi xem thử."
            className="py-10"
          />
        ) : (
          byOrder(template.sections).map((section, idx) => (
            <Card key={section.section_id} padding="md" className="gap-3">
              <View className="gap-0.5">
                <Text variant="h3">
                  {idx + 1}. {section.title}
                </Text>
                <Text variant="caption" tone="muted">
                  {getFilledByLabel(section.filled_by)} ·{' '}
                  {section.is_required === 1 ? 'Phần bắt buộc' : 'Phần không bắt buộc'}
                </Text>
              </View>

              {questionTree(section.questions)
                .filter(({ question }) => result.visible[question.question_id])
                .map(({ question }) => (
                  <PreviewQuestion
                    key={`${resetKey}-${question.question_id}`}
                    question={question}
                    answer={answers[question.question_id]}
                    onChange={(value) => change(question.question_id, value)}
                    images={images[question.question_id] ?? []}
                    onImages={(value) =>
                      setImages((prev) => ({ ...prev, [question.question_id]: value }))
                    }
                    error={checked ? errors[question.question_id] : undefined}
                  />
                ))}

              {section.questions.length > 0 &&
                !section.questions.some((q) => result.visible[q.question_id]) && (
                  <Text variant="caption" tone="muted">
                    Chưa có câu hỏi thỏa điều kiện hiển thị.
                  </Text>
                )}
            </Card>
          ))
        )}
      </View>
    </WebModal>
  );
}
