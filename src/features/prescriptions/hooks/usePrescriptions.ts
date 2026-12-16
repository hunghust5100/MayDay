import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { toast } from '@/shared/ui';

import { prescriptionsApi } from '../api/prescriptions-api';
import type { CreatePrescriptionPayload, StopInstruction } from '../types';

export function usePrescriptions(recordId: number | null) {
  const valid = recordId !== null && Number.isInteger(recordId) && recordId > 0;
  return useQuery({
    queryKey: ['prescriptions', 'by-record', recordId],
    queryFn: ({ signal }) => prescriptionsApi.listByRecord(recordId!, signal),
    enabled: valid,
  });
}

export function useMedicinesCatalog(enabled = true) {
  return useQuery({
    queryKey: ['catalogs', 'medicines'],
    queryFn: ({ signal }) => prescriptionsApi.medicines(undefined, signal),
    enabled,
    staleTime: 60_000,
  });
}

export function useStopInstructions(prescriptionId: number | null) {
  return useQuery({
    queryKey: ['prescriptions', 'stop-instructions', prescriptionId],
    queryFn: ({ signal }) => prescriptionsApi.stopInstructions(prescriptionId!, signal),
    enabled: Boolean(prescriptionId && prescriptionId > 0),
  });
}

export function useCreatePrescription(recordId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePrescriptionPayload) => prescriptionsApi.create(payload),
    onSuccess: () => {
      toast.success('Đã lưu đơn thuốc cho bệnh nhân.');
      return queryClient.invalidateQueries({ queryKey: ['prescriptions', 'by-record', recordId] });
    },
  });
}

export function useUpsertStopInstructions(recordId: number | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ prescriptionId, instructions }: { prescriptionId: number; instructions: StopInstruction[] }) =>
      prescriptionsApi.upsertStopInstructions(prescriptionId, instructions),
    onSuccess: (_data, variables) => {
      toast.success('Đã lưu hướng dẫn ngưng thuốc.');
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['prescriptions', 'by-record', recordId] }),
        queryClient.invalidateQueries({ queryKey: ['prescriptions', 'stop-instructions', variables.prescriptionId] }),
      ]);
    },
  });
}
