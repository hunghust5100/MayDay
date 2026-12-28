import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { toast } from '@/shared/ui';

import { aas7Api, uas7Api } from '../api/uas7-api';
import type { CreateAas7Payload, CreateUas7Payload, UpdateAas7Payload, UpdateUas7Payload } from '../types';

export function useUas7Eligibility(enabled = true) {
  return useQuery({
    queryKey: ['uas7', 'eligibility'],
    queryFn: ({ signal }) => uas7Api.checkEligibility(signal),
    enabled,
  });
}

export function useUas7History(patientId?: number) {
  return useQuery({
    queryKey: ['uas7', 'history', patientId],
    queryFn: ({ signal }) => uas7Api.getHistory(patientId!, signal),
    enabled: Number.isInteger(patientId) && (patientId ?? 0) > 0,
  });
}

export function useUas7Cycles(patientId?: number) {
  return useQuery({
    queryKey: ['uas7', 'cycles', patientId],
    queryFn: ({ signal }) => uas7Api.cycles(patientId!, signal),
    enabled: Number.isInteger(patientId) && (patientId ?? 0) > 0,
  });
}

export function useCreateUas7Score() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUas7Payload) => uas7Api.createScore(payload),
    onSuccess: () => {
      toast.success('Đã ghi nhận điểm UAS7 hôm nay.');
      return queryClient.invalidateQueries({ queryKey: ['uas7'] });
    },
  });
}

export function useUpdateUas7Score() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateUas7Payload) => uas7Api.updateScore(payload),
    onSuccess: () => {
      toast.success('Đã cập nhật điểm UAS7.');
      return queryClient.invalidateQueries({ queryKey: ['uas7'] });
    },
  });
}

export function useCreateUas7Cycle(patientId?: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (startDate: string) => uas7Api.createCycle(patientId!, startDate),
    onSuccess: () => {
      toast.success('Đã bắt đầu chu kỳ UAS7 mới.');
      return queryClient.invalidateQueries({ queryKey: ['uas7'] });
    },
  });
}

export function useAas7History(
  patientId?: number,
  range?: { from_date?: string; to_date?: string },
) {
  return useQuery({
    queryKey: ['aas7', 'history', patientId ?? 0, range?.from_date ?? '', range?.to_date ?? ''],
    queryFn: ({ signal }) => aas7Api.listByPatient(patientId!, range, signal),
    enabled: Number.isInteger(patientId) && (patientId ?? 0) > 0,
  });
}

export function useCreateAas7Score() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAas7Payload) => aas7Api.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['aas7'] }),
  });
}

export function useUpdateAas7Score() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAas7Payload) => aas7Api.update(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['aas7'] }),
  });
}
