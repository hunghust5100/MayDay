import type { ConditionRules, ShowIfAnswer, TemplateQuestion } from '../types';

export const byOrder = <T extends { order: number }>(items: readonly T[] | null | undefined): T[] =>
  Array.isArray(items) ? [...items].sort((a, b) => a.order - b.order) : [];

/** Chuẩn hóa mọi định dạng `show_if_answer` BE có thể trả về (`{ option_values }`, `{ value }`, `{ in }`, JSON string...) */
export function extractShowIfOptionValues(raw: unknown): string[] | null {
  if (raw == null || raw === '') return null;
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      const trimmed = raw.trim();
      return trimmed ? [trimmed] : null;
    }
  }
  if (Array.isArray(parsed)) {
    const values = parsed.map(String).filter(Boolean);
    return values.length ? values : null;
  }
  if (typeof parsed === 'object' && parsed !== null) {
    if ('option_values' in parsed) {
      const optionValues = (parsed as { option_values?: unknown }).option_values;
      if (Array.isArray(optionValues)) return optionValues.map(String).filter(Boolean);
    }
    if ('in' in parsed) {
      const inValues = (parsed as { in?: unknown }).in;
      if (Array.isArray(inValues)) return inValues.map(String).filter(Boolean);
    }
    if ('value' in parsed) {
      const value = (parsed as { value?: unknown }).value;
      if (Array.isArray(value)) return value.map(String).filter(Boolean);
      if (value != null && value !== '') return [String(value)];
    }
  }
  return null;
}

export function normalizeShowIfAnswer(raw: unknown): ShowIfAnswer | null {
  const values = extractShowIfOptionValues(raw);
  return values && values.length > 0 ? { option_values: values } : null;
}

export function normalizeConditionRules(raw: unknown): ConditionRules | null {
  if (raw == null || raw === '') return null;
  let parsed: unknown = raw;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const candidate = parsed as { logic?: unknown; rules?: unknown };
  if (!Array.isArray(candidate.rules)) return null;
  const logic = candidate.logic === 'OR' ? 'OR' : 'AND';
  return { logic, rules: candidate.rules as ConditionRules['rules'] };
}

/** API returns a flat list. Keep every question visible, even for malformed/orphan trees. */
export function questionTree(questions: readonly TemplateQuestion[]) {
  const ordered = byOrder(questions);
  const ids = new Set(ordered.map((q) => q.question_id));
  const children = new Map<string, TemplateQuestion[]>();
  for (const q of ordered) {
    if (!q.parent_question_id) continue;
    children.set(q.parent_question_id, [...(children.get(q.parent_question_id) ?? []), q]);
  }
  const result: { question: TemplateQuestion; depth: number }[] = [];
  const visited = new Set<string>();
  const visit = (root: TemplateQuestion) => {
    const stack = [{ question: root, depth: 0 }];
    while (stack.length) {
      const node = stack.pop()!;
      if (visited.has(node.question.question_id)) continue;
      visited.add(node.question.question_id);
      result.push(node);
      const descendants = children.get(node.question.question_id) ?? [];
      for (let i = descendants.length - 1; i >= 0; i--) stack.push({ question: descendants[i], depth: node.depth + 1 });
    }
  };
  ordered.filter((q) => !q.parent_question_id || !ids.has(q.parent_question_id)).forEach(visit);
  ordered.forEach(visit);
  return result;
}

export function descendantIds(questions: readonly TemplateQuestion[], id: string) {
  const ids = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const q of questions) {
      if (q.parent_question_id && ids.has(q.parent_question_id) && !ids.has(q.question_id)) {
        ids.add(q.question_id); changed = true;
      }
    }
  }
  return ids;
}

export const QUESTION_LABELS: Record<TemplateQuestion['type_question'], string> = {
  text: 'Văn bản',
  number: 'Số',
  date: 'Ngày',
  radio: 'Chọn một',
  checkbox: 'Chọn nhiều',
  image_upload: 'Ảnh',
  label: 'Nhãn thông tin',
};
export const FILLED_BY_LABELS: Record<TemplateQuestion extends never ? never : 'patient' | 'doctor' | 'patdoc', string> = {
  patient: 'Bệnh nhân',
  doctor: 'Bác sĩ',
  patdoc: 'Bệnh nhân và bác sĩ',
};

export function getQuestionLabel(type: string | undefined | null): string {
  if (!type) return 'Không xác định';
  return (QUESTION_LABELS as Record<string, string>)[type] ?? type;
}

export function getFilledByLabel(filledBy: string | undefined | null): string {
  if (!filledBy) return 'Chưa chỉ định';
  if (filledBy === 'both') return 'Bệnh nhân và bác sĩ';
  return (FILLED_BY_LABELS as Record<string, string>)[filledBy] ?? filledBy;
}
