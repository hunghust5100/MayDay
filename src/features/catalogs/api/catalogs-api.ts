import { api } from '@/core/api';

import type { MedicineItem, TestTypeItem, WhealCharacteristicItem } from '../types';

export const catalogsApi = {
  medicines: async (signal?: AbortSignal): Promise<MedicineItem[]> => {
    const rows = await api.get<MedicineItem[]>('/medicines', { signal });
    return Array.isArray(rows) ? rows : [];
  },
  createMedicine: (body: MedicineItem) => api.post<MedicineItem>('/medicines', body),
  updateMedicine: (id: string, body: Omit<MedicineItem, 'medicine_id'>) =>
    api.put<MedicineItem>(`/medicines/${encodeURIComponent(id)}`, body),
  deleteMedicine: (id: string) => api.delete<void>(`/medicines/${encodeURIComponent(id)}`),

  testTypes: async (signal?: AbortSignal): Promise<TestTypeItem[]> => {
    const rows = await api.get<TestTypeItem[]>('/test-types', { signal });
    return Array.isArray(rows) ? rows : [];
  },
  createTestType: (body: Omit<TestTypeItem, 'test_type_id'>) =>
    api.post<TestTypeItem>('/test-types', body),
  updateTestType: (id: number, body: Omit<TestTypeItem, 'test_type_id'>) =>
    api.put<TestTypeItem>(`/test-types/${id}`, body),
  deleteTestType: (id: number) => api.delete<void>(`/test-types/${id}`),

  whealCharacteristics: async (signal?: AbortSignal): Promise<WhealCharacteristicItem[]> => {
    const rows = await api.get<WhealCharacteristicItem[]>('/wheal-characteristics', { signal });
    return Array.isArray(rows) ? rows : [];
  },
  createWhealCharacteristic: (body: Omit<WhealCharacteristicItem, 'wheal_characteristic_id'>) =>
    api.post<WhealCharacteristicItem>('/wheal-characteristics', body),
  updateWhealCharacteristic: (id: number, body: Omit<WhealCharacteristicItem, 'wheal_characteristic_id'>) =>
    api.put<WhealCharacteristicItem>(`/wheal-characteristics/${id}`, body),
  deleteWhealCharacteristic: (id: number) => api.delete<void>(`/wheal-characteristics/${id}`),
};
