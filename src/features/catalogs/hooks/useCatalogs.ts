import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { catalogsApi } from '../api/catalogs-api';
import type { MedicineItem, TestTypeItem, WhealCharacteristicItem } from '../types';

export function useCatalogs() {
  const client = useQueryClient();
  const medicines = useQuery({
    queryKey: ['catalogs', 'medicines'],
    queryFn: ({ signal }) => catalogsApi.medicines(signal),
  });
  const testTypes = useQuery({
    queryKey: ['catalogs', 'test-types'],
    queryFn: ({ signal }) => catalogsApi.testTypes(signal),
  });
  const wheals = useQuery({
    queryKey: ['catalogs', 'wheal-characteristics'],
    queryFn: ({ signal }) => catalogsApi.whealCharacteristics(signal),
  });

  const invalidate = () => client.invalidateQueries({ queryKey: ['catalogs'] });

  const saveMedicine = useMutation({
    mutationFn: ({ isEdit, data }: { isEdit: boolean; data: MedicineItem }) =>
      isEdit
        ? catalogsApi.updateMedicine(data.medicine_id, {
            medicine_name: data.medicine_name,
            active_ingredient: data.active_ingredient,
            treatment_group: data.treatment_group,
          })
        : catalogsApi.createMedicine(data),
    onSuccess: invalidate,
  });
  const deleteMedicine = useMutation({
    mutationFn: (id: string) => catalogsApi.deleteMedicine(id),
    onSuccess: invalidate,
  });

  const saveTestType = useMutation({
    mutationFn: ({ id, data }: { id?: number; data: Omit<TestTypeItem, 'test_type_id'> }) =>
      id ? catalogsApi.updateTestType(id, data) : catalogsApi.createTestType(data),
    onSuccess: invalidate,
  });
  const deleteTestType = useMutation({
    mutationFn: (id: number) => catalogsApi.deleteTestType(id),
    onSuccess: invalidate,
  });

  const saveWheal = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id?: number;
      data: Omit<WhealCharacteristicItem, 'wheal_characteristic_id'>;
    }) => (id ? catalogsApi.updateWhealCharacteristic(id, data) : catalogsApi.createWhealCharacteristic(data)),
    onSuccess: invalidate,
  });
  const deleteWheal = useMutation({
    mutationFn: (id: number) => catalogsApi.deleteWhealCharacteristic(id),
    onSuccess: invalidate,
  });

  return {
    medicines,
    testTypes,
    wheals,
    saveMedicine,
    deleteMedicine,
    saveTestType,
    deleteTestType,
    saveWheal,
    deleteWheal,
  };
}
