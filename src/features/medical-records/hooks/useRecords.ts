import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePageQuery, usePaginatedQuery, WEB_DEFAULT_PAGE_SIZE } from '@/core/api';
import type { AnswerInput } from '@/shared/types/clinical-form';

import { recordsApi } from '../api/records-api';
import type {
  CreateRecordRequest,
  RecordFilters,
  UpdateRecordRequest,
  UpsertAcuteDiagnosisRequest,
  UpsertAllergyContextRequest,
  UpsertChronicDiagnosisRequest,
  UpsertInfectionStatusRequest,
  UpsertPreviousEpisodesRequest,
  UpsertSelfHistoryRequest,
} from '../types';

export function useRecords(filters: RecordFilters, patientId?: number, enabled = true) {
  return usePaginatedQuery({
    queryKey: ['medical-records', 'list', patientId ?? 'all', filters],
    queryFn: ({ page, limit, signal }) =>
      patientId
        ? recordsApi.history(patientId, page, limit, filters.status, signal)
        : recordsApi.all({ ...filters, page, limit }, signal),
    enabled,
    pageErrorFeedback: true,
  });
}

export function useRecordsPage(
  filters: RecordFilters,
  options: { page: number; limit?: number; enabled?: boolean },
) {
  return usePageQuery({
    queryKey: ['medical-records', 'page', filters],
    queryFn: ({ page, limit, signal }) => recordsApi.all({ ...filters, page, limit }, signal),
    page: options.page,
    limit: options.limit ?? WEB_DEFAULT_PAGE_SIZE,
    enabled: options.enabled,
  });
}

export function useRecordDetail(id: number) {
  return useQuery({
    queryKey: ['medical-records', 'detail', id],
    queryFn: ({ signal }) => recordsApi.detail(id, signal),
    enabled: id > 0,
  });
}

export function useRecord(id: number) {
  const detail = useRecordDetail(id);
  const templateId = detail.data?.template_id;
  const answers = useQuery({
    queryKey: ['medical-records', 'answers', id],
    queryFn: ({ signal }) => recordsApi.answers(id, signal),
    enabled: id > 0 && Boolean(templateId),
  });
  const summary = {
    data: detail.data ? recordsApi.summaryFromRecord(detail.data) : undefined,
    isLoading: detail.isLoading,
    refetch: detail.refetch,
  };
  return { detail, summary, answers };
}

export function useRecordMutations(id: number) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: ['medical-records'] });

  const saveAnswers = useMutation({
    mutationFn: (answers: AnswerInput[]) => recordsApi.saveAnswers(id, answers),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: (body: UpdateRecordRequest) => recordsApi.update(id, body),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => recordsApi.remove(id),
    onSuccess: async () => {
      client.removeQueries({ queryKey: ['medical-records', 'detail', id] });
      client.removeQueries({ queryKey: ['medical-records', 'answers', id] });
      await refresh();
    },
  });
  const upsertSelfHistory = useMutation({
    mutationFn: (body: Omit<UpsertSelfHistoryRequest, 'record_id'>) =>
      recordsApi.upsertSelfHistory({ ...body, record_id: id }),
    onSuccess: refresh,
  });
  const upsertAllergyContext = useMutation({
    mutationFn: (body: Omit<UpsertAllergyContextRequest, 'record_id'>) =>
      recordsApi.upsertAllergyContext({ ...body, record_id: id }),
    onSuccess: refresh,
  });
  const upsertInfectionStatus = useMutation({
    mutationFn: (body: Omit<UpsertInfectionStatusRequest, 'record_id'>) =>
      recordsApi.upsertInfectionStatus({ ...body, record_id: id }),
    onSuccess: refresh,
  });
  const upsertPreviousEpisodes = useMutation({
    mutationFn: (body: Omit<UpsertPreviousEpisodesRequest, 'record_id'>) =>
      recordsApi.upsertPreviousEpisodes({ ...body, record_id: id }),
    onSuccess: refresh,
  });
  const upsertAcuteDiagnosis = useMutation({
    mutationFn: (body: Omit<UpsertAcuteDiagnosisRequest, 'record_id'>) =>
      recordsApi.upsertAcuteDiagnosis({ ...body, record_id: id }),
    onSuccess: refresh,
  });
  const upsertChronicDiagnosis = useMutation({
    mutationFn: (body: Omit<UpsertChronicDiagnosisRequest, 'record_id'>) =>
      recordsApi.upsertChronicDiagnosis({ ...body, record_id: id }),
    onSuccess: refresh,
  });

  return {
    saveAnswers,
    update,
    remove,
    upsertSelfHistory,
    upsertAllergyContext,
    upsertInfectionStatus,
    upsertPreviousEpisodes,
    upsertAcuteDiagnosis,
    upsertChronicDiagnosis,
  };
}

export function useCreateRecord() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRecordRequest) => recordsApi.create(body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['medical-records'] }),
  });
}
