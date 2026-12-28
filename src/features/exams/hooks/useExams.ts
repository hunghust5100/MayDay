import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { examsApi } from '../api/exams-api';
import type { AddVitalSignsInput, CreateExamInput, UpsertPreVisitReportInput } from '../types';

export function useExamsList(recordId: number | null) {
  return useQuery({
    queryKey: ['exams', 'list', recordId ?? 0],
    queryFn: ({ signal }) => examsApi.list(recordId!, signal),
    enabled: Boolean(recordId && recordId > 0),
  });
}

export function useExamDetail(examId: number) {
  return useQuery({
    queryKey: ['exams', 'detail', examId],
    queryFn: ({ signal }) => examsApi.detail(examId, signal),
    enabled: Number.isInteger(examId) && examId > 0,
  });
}

export function useExamVitals(examId: number) {
  return useQuery({
    queryKey: ['exams', 'vitals', examId],
    queryFn: ({ signal }) => examsApi.vitals(examId, signal),
    enabled: Number.isInteger(examId) && examId > 0,
  });
}

export function useExamLesionDetails(examId: number) {
  return useQuery({
    queryKey: ['exams', 'lesion-details', examId],
    queryFn: ({ signal }) => examsApi.lesionDetails(examId, signal),
    enabled: Number.isInteger(examId) && examId > 0,
  });
}

export function useStimulationSession(recordId: number | undefined, examId: number) {
  return useQuery({
    queryKey: ['exams', 'stimulation', recordId ?? 0, examId],
    queryFn: ({ signal }) => examsApi.stimulationSession(recordId!, examId, signal),
    enabled: Boolean(recordId && recordId > 0 && examId > 0),
  });
}

export function useCreateExam(recordId: number | null) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateExamInput) => examsApi.create(body),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['exams', 'list', recordId ?? 0] }),
        client.invalidateQueries({ queryKey: ['exams', 'has-visit', recordId] }),
        client.invalidateQueries({ queryKey: ['patients', 'detail'] }),
      ]),
  });
}

export function useExamMutations(examId: number, recordId?: number) {
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries({ queryKey: ['exams'] });

  const updateExam = useMutation({
    mutationFn: (body: Omit<CreateExamInput, 'record_id' | 'visit_number'>) => examsApi.update(examId, body),
    onSuccess: invalidate,
  });
  const addVitals = useMutation({
    mutationFn: (body: AddVitalSignsInput) => examsApi.addVitals(body),
    onSuccess: invalidate,
  });
  const upsertAcuteFindings = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      examsApi.upsertAcuteFindings({ ...body, exam_id: String(examId) }),
    onSuccess: invalidate,
  });
  const upsertChronicFindings = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      examsApi.upsertChronicFindings({ ...body, exam_id: String(examId) }),
    onSuccess: invalidate,
  });
  const addLesionDetail = useMutation({
    mutationFn: (item: Record<string, unknown>) => examsApi.addLesionDetails(examId, [item]),
    onSuccess: invalidate,
  });
  const updateLesionDetail = useMutation({
    mutationFn: ({
      recordType,
      detailId,
      body,
    }: {
      recordType: string;
      detailId: number;
      body: Record<string, unknown>;
    }) => examsApi.updateLesionDetail(recordType, detailId, body),
    onSuccess: invalidate,
  });
  const deleteLesionDetail = useMutation({
    mutationFn: ({ recordType, detailId }: { recordType: string; detailId: number }) =>
      examsApi.deleteLesionDetail(recordType, detailId),
    onSuccess: invalidate,
  });
  const upsertStimSession = useMutation({
    mutationFn: (body: {
      antihistamine_discontinued?: boolean;
      antihistamine_discontinuation_days?: number;
      corticosteroid_discontinued?: boolean;
      corticosteroid_discontinuation_days?: number;
    }) => examsApi.upsertStimulationSession(recordId!, examId, body),
    onSuccess: invalidate,
  });
  const addStimResult = useMutation({
    mutationFn: (item: Record<string, unknown>) => examsApi.addStimulationResults(recordId!, examId, [item]),
    onSuccess: invalidate,
  });
  const updateStimResult = useMutation({
    mutationFn: ({ resultId, body }: { resultId: number; body: Record<string, unknown> }) =>
      examsApi.updateStimulationResult(resultId, body),
    onSuccess: invalidate,
  });
  const deleteStimResult = useMutation({
    mutationFn: (resultId: number) => examsApi.deleteStimulationResult(resultId),
    onSuccess: invalidate,
  });

  return {
    updateExam,
    addVitals,
    upsertAcuteFindings,
    upsertChronicFindings,
    addLesionDetail,
    updateLesionDetail,
    deleteLesionDetail,
    upsertStimSession,
    addStimResult,
    updateStimResult,
    deleteStimResult,
  };
}

export function usePreVisitReport(examId: number | null | undefined) {
  return useQuery({
    queryKey: ['exams', 'pre-visit-report', examId ?? 0],
    queryFn: ({ signal }) => examsApi.getPreVisitReport(examId!, signal),
    enabled: Boolean(examId && examId > 0),
  });
}

export function useUpsertPreVisitReport(examId: number | null | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: UpsertPreVisitReportInput) => examsApi.upsertPreVisitReport(examId!, body),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ['exams', 'pre-visit-report', examId ?? 0] }),
  });
}
