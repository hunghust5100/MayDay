import { api, ApiError, createFormData, resolveMediaUrl, type UploadFile } from '@/core/api';
import { IMAGE_UPLOAD } from '@/shared/constants';

import type { AnswerImage, MediaAttachment, UploadContext } from '../types';

export function normalizeAttachment(raw: MediaAttachment & Record<string, unknown>): MediaAttachment {
  const id = String(raw.attachment_id ?? raw.id ?? '');
  const recordIdRaw = raw.record_id ?? raw.medical_record_id;
  return {
    ...raw,
    id,
    file_url: resolveMediaUrl(raw.file_url) ?? raw.file_url,
    user_id: raw.user_id == null ? undefined : Number(raw.user_id),
    medical_record_id: recordIdRaw == null ? null : Number(recordIdRaw),
    question_id: raw.question_id ?? null,
    file_name: raw.original_file_name
      ? String(raw.original_file_name)
      : raw.file_name
        ? String(raw.file_name)
        : undefined,
    file_type: String(raw.file_format ?? raw.file_type ?? 'image/jpeg'),
    description: raw.file_description
      ? String(raw.file_description)
      : raw.description
        ? String(raw.description)
        : null,
    category: raw.purpose_category
      ? String(raw.purpose_category)
      : raw.category
        ? String(raw.category)
        : null,
    created_at: String(raw.created_at ?? ''),
  };
}

export const mediaApi = {
  list: async (_userId: number, recordId?: number, signal?: AbortSignal) => {
    const rows = await api.get<(MediaAttachment & Record<string, unknown>)[]>('/attachments', {
      query: { record_id: recordId },
      signal,
    });
    return (Array.isArray(rows) ? rows : []).map(normalizeAttachment);
  },

  upload: async (file: UploadFile & { size?: number }, context: UploadContext = {}) => {
    if (!IMAGE_UPLOAD.mimeTypes.includes(file.mimeType)) throw new ApiError('6002');
    if (file.size != null && file.size > IMAGE_UPLOAD.maxFileSize) throw new ApiError('6003');
    const form = await createFormData({}, { file });
    const raw = await api.upload<MediaAttachment & Record<string, unknown>>('/attachments', form, {
      query: {
        record_id: context.medical_record_id,
        purpose_category: context.category,
        file_description: context.description,
      },
    });
    return normalizeAttachment(raw);
  },

  remove: (id: string) => api.delete(`/attachments/${encodeURIComponent(id)}`),

  answerImages: async (answerId: number, signal?: AbortSignal) => {
    const rows = await api.get<AnswerImage[]>(`/answer-images/${answerId}`, { signal });
    return (Array.isArray(rows) ? rows : [])
      .filter((row) => Boolean(row && row.attachment))
      .map((row) => ({
        ...row,
        id: String(row.id),
        attachment: {
          ...row.attachment,
          attachment_id: String(row.attachment.attachment_id),
          file_url: resolveMediaUrl(row.attachment.file_url) ?? row.attachment.file_url,
        },
      }));
  },

  attach: (body: { answer_id: string | number; attachment_id: string | number; option_value?: string | null }) =>
    api.post('/answer-images', {
      answer_id: Number(body.answer_id),
      attachment_id: Number(body.attachment_id),
      option_value: body.option_value || undefined,
    }),

  detach: (id: string) => api.delete(`/answer-images/${encodeURIComponent(id)}`),
};
