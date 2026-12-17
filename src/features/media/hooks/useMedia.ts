import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UploadFile } from '@/core/api';
import type { ImageSelections } from '@/shared/types/clinical-form';
import { mediaApi } from '../api/media-api';
import type { UploadContext } from '../types';

export function useMedia(userId?: number, recordId?: number) {
  return useQuery({
    queryKey: ['media', 'list', userId ?? 0, recordId ?? 0],
    queryFn: ({ signal }) => mediaApi.list(userId!, recordId, signal),
    enabled: userId != null && (!recordId || recordId > 0),
  });
}

export function useUploadMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ file, context }: { file: UploadFile & { size?: number }; context?: UploadContext }) =>
      mediaApi.upload(file, context),
    onSuccess: () => client.invalidateQueries({ queryKey: ['media'] }),
  });
}

export function useDeleteMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: mediaApi.remove,
    onSuccess: () => client.invalidateQueries({ queryKey: ['media'] }),
  });
}

export function useRecordImages(answers: { id: number; question_id: string }[]) {
  const queries = useQueries({
    queries: answers.map((answer) => ({
      queryKey: ['media', 'answer', answer.id],
      queryFn: ({ signal }: { signal: AbortSignal }) => mediaApi.answerImages(answer.id, signal),
      enabled: answer.id > 0,
    })),
  });
  const images: ImageSelections = {};
  answers.forEach((answer, index) => {
    const items = queries[index]?.data;
    if (items?.length) {
      images[answer.question_id] = items.map((item) => ({
        attachment_id: item.attachment.attachment_id,
        file_url: item.attachment.file_url,
        file_name: item.attachment.file_name,
        option_value: item.option_value ?? undefined,
      }));
    }
  });
  return { images, loading: queries.some((query) => query.isLoading) };
}

export { syncAnswerImages } from '../api/answer-images';
