import { api, ApiError } from '@/core/api';

import type {
  CreateQuestionRequest,
  CreateSectionRequest,
  CreateTemplateRequest,
  Flag,
  OptionInput,
  QuestionOption,
  QuestionResult,
  SectionResult,
  TemplateDetail,
  TemplateFilters,
  TemplateQuestion,
  TemplateSection,
  TemplateSummary,
  UpdateQuestionRequest,
  UpdateSectionRequest,
  UpdateTemplateRequest,
} from '../types';
import { normalizeConditionRules, normalizeShowIfAnswer } from '../utils/tree';

const segment = encodeURIComponent;
type Empty = Record<string, never>;

const toFlag = (v: unknown): Flag => (v === true || v === 1 || v === '1' ? 1 : 0);
const toBool = (v: unknown): boolean | undefined => (v === undefined ? undefined : v === true || v === 1 || v === '1');

function normalizeOption(raw: QuestionOption): QuestionOption {
  return {
    ...raw,
    has_text_input: toFlag(raw.has_text_input),
    trigger_image_upload: toFlag(raw.trigger_image_upload),
    image_upload_label: raw.image_upload_label ?? null,
  };
}

function normalizeQuestion(raw: TemplateQuestion): TemplateQuestion {
  return {
    ...raw,
    is_required: toFlag(raw.is_required),
    allow_image: toFlag(raw.allow_image),
    show_if_answer: normalizeShowIfAnswer(raw.show_if_answer),
    condition_rules: normalizeConditionRules(raw.condition_rules),
    options: Array.isArray(raw.options) ? raw.options.map(normalizeOption) : [],
  };
}

function normalizeSection(raw: TemplateSection): TemplateSection {
  return {
    ...raw,
    is_required: toFlag(raw.is_required),
    questions: Array.isArray(raw.questions) ? raw.questions.map(normalizeQuestion) : [],
  };
}

function normalizeTemplateSummary(raw: TemplateSummary): TemplateSummary {
  return {
    ...raw,
    is_active: toFlag(raw.is_active),
  };
}

function normalizeTemplateDetail(raw: TemplateDetail): TemplateDetail {
  return {
    ...raw,
    is_active: toFlag(raw.is_active),
    sections: Array.isArray(raw.sections) ? raw.sections.map(normalizeSection) : [],
  };
}

function mapOptionsToBackend(options?: (Omit<OptionInput, 'id'> | (Omit<OptionInput, 'order'> & { order?: number }))[]) {
  return options?.map((opt, idx) => ({
    ...opt,
    order: opt.order ?? idx + 1,
    trigger_image_upload: toBool(opt.trigger_image_upload) ?? false,
  }));
}

export const templatesApi = {
  list: async ({ signal, ...query }: TemplateFilters & { page: number; limit: number; signal?: AbortSignal }) => {
    const res = await api.getPage<TemplateSummary>('/templates/all', {
      query: {
        page: query.page,
        limit: query.limit,
        is_active: query.is_active === undefined ? undefined : Boolean(query.is_active),
      },
      signal,
    });
    return { ...res, items: res.items.map(normalizeTemplateSummary) };
  },

  getDetail: async (id: string, signal?: AbortSignal) => {
    const raw = await api.get<TemplateDetail>(`/templates/${segment(id)}`, { signal });
    // The shared read endpoint also serves legacy clinical fixtures. They are not editable builder DTOs.
    if (
      !raw ||
      typeof raw.version !== 'string' ||
      !Array.isArray(raw.sections) ||
      raw.sections.some((section) => typeof section.section_id !== 'number' || !Array.isArray(section.questions))
    ) {
      throw new ApiError('BAD_RESPONSE', { serverMessage: 'Template does not support the builder contract' });
    }
    return normalizeTemplateDetail(raw);
  },

  createTemplate: async (body: CreateTemplateRequest) =>
    normalizeTemplateSummary(
      await api.post<TemplateSummary>('/templates', {
        ...body,
        is_active: toBool(body.is_active),
      }),
    ),

  updateTemplate: async (id: string, body: UpdateTemplateRequest) =>
    normalizeTemplateSummary(
      await api.put<TemplateSummary>(`/templates/${segment(id)}`, {
        ...body,
        is_active: toBool(body.is_active),
      }),
    ),

  deleteTemplate: (id: string) => api.delete<Empty>(`/templates/${segment(id)}`),

  createSection: async (templateId: string, body: CreateSectionRequest) => {
    const raw = await api.post<SectionResult>(`/templates/${segment(templateId)}/sections`, {
      ...body,
      is_required: toBool(body.is_required),
    });
    return { ...raw, is_required: toFlag(raw.is_required) };
  },

  updateSection: async (id: number, body: UpdateSectionRequest) => {
    const raw = await api.put<SectionResult>(`/templates/sections/${id}`, {
      ...body,
      is_required: toBool(body.is_required),
    });
    return { ...raw, is_required: toFlag(raw.is_required) };
  },

  deleteSection: (id: number) => api.delete<Empty>(`/templates/sections/${id}`),

  createQuestion: async (sectionId: number, body: CreateQuestionRequest) => {
    const raw = await api.post<QuestionResult>(`/templates/sections/${sectionId}/questions`, {
      ...body,
      is_required: toBool(body.is_required),
      allow_image: toBool(body.allow_image),
      options: mapOptionsToBackend(body.options),
    });
    return { ...normalizeQuestion(raw), section_id: raw.section_id };
  },

  updateQuestion: async (id: string, body: UpdateQuestionRequest) => {
    const raw = await api.put<QuestionResult>(`/templates/questions/${segment(id)}`, {
      ...body,
      is_required: toBool(body.is_required),
      allow_image: toBool(body.allow_image),
      options: mapOptionsToBackend(body.options),
    });
    return { ...normalizeQuestion(raw), section_id: raw.section_id };
  },

  deleteQuestion: (id: string) => api.delete<Empty>(`/templates/questions/${segment(id)}`),
};
