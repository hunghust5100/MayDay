import { useQuery } from '@tanstack/react-query';

import {
  templatesApi,
  type QuestionOption,
  type TemplateDetail,
  type TemplateQuestion,
  type TemplateSection,
} from '@/features/dynamic-form';
import { byOrder } from '@/features/dynamic-form/utils/tree';

export const CAP_TEMPLATE_CODE = 'CAP_TU_KHAI' as const;
export const MAN_TEMPLATE_CODE = 'MAN_TU_KHAI' as const;
export type IntakeTemplateCode = typeof CAP_TEMPLATE_CODE | typeof MAN_TEMPLATE_CODE;

export function useIntakeTemplate(code: IntakeTemplateCode, enabled = true) {
  return useQuery({
    queryKey: ['patient-intake', 'template', code],
    enabled,
    staleTime: 10 * 60_000,
    queryFn: ({ signal }) => templatesApi.getDetail(code, signal),
  });
}

export function findTemplateSectionByOrder(
  template: TemplateDetail | null | undefined,
  order: number,
): TemplateSection | undefined {
  return template?.sections.find((s) => s.order === order);
}

export function orderedTemplateSections(
  template: TemplateDetail | null | undefined,
): TemplateSection[] {
  return byOrder(template?.sections);
}

export function findTemplateQuestion(
  template: TemplateDetail | null | undefined,
  questionId: string,
): TemplateQuestion | undefined {
  if (!template) return undefined;
  for (const section of template.sections) {
    const found = section.questions.find((q) => q.question_id === questionId);
    if (found) return found;
  }
  return undefined;
}

export function getQuestionOptions(
  template: TemplateDetail | null | undefined,
  questionId: string,
): QuestionOption[] {
  return byOrder(findTemplateQuestion(template, questionId)?.options);
}

export function getQuestionText(
  template: TemplateDetail | null | undefined,
  questionId: string,
  fallback = '',
): string {
  return findTemplateQuestion(template, questionId)?.question_text ?? fallback;
}

export function getOptionText(
  template: TemplateDetail | null | undefined,
  questionId: string,
  optionValue: string,
  fallback = optionValue,
): string {
  const opt = findTemplateQuestion(template, questionId)?.options.find(
    (o) => o.option_value === optionValue,
  );
  return opt?.option_text ?? fallback;
}
