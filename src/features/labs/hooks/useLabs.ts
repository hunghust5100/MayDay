import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { toast } from '@/shared/ui';

import { labsApi } from '../api/labs-api';
import type { CreateLabRequestPayload, LabPanelInput } from '../types';

export function useLabResults(recordId: number | null) {
  const valid = recordId !== null && Number.isInteger(recordId) && recordId > 0;
  return useQuery({
    queryKey: ['labs', 'results', recordId],
    queryFn: ({ signal }) => labsApi.getResults(recordId!, signal),
    enabled: valid,
  });
}

export function useRecordExams(recordId: number | null) {
  const valid = recordId !== null && Number.isInteger(recordId) && recordId > 0;
  return useQuery({
    queryKey: ['labs', 'exams', recordId],
    queryFn: ({ signal }) => labsApi.examsForRecord(recordId!, signal),
    enabled: valid,
  });
}

export function useExamLabPanel(examId: number | null) {
  const valid = examId !== null && Number.isInteger(examId) && examId > 0;
  return useQuery({
    queryKey: ['labs', 'panel', examId],
    queryFn: ({ signal }) => labsApi.getPanel(examId!, signal),
    enabled: valid,
  });
}

export function useCreateLabRequest(recordId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateLabRequestPayload) => labsApi.createRequest(payload),
    onSuccess: () => {
      toast.success('Đã lưu xét nghiệm.');
      return queryClient.invalidateQueries({ queryKey: ['labs'] });
    },
  });
}

export function useUpsertLabPanel(_recordId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LabPanelInput) => labsApi.upsertPanel(payload),
    onSuccess: () => {
      toast.success('Đã lưu kết quả chỉ số xét nghiệm.');
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['labs'] }),
        queryClient.invalidateQueries({ queryKey: ['exams', 'clinical'] }),
      ]);
    },
  });
}
