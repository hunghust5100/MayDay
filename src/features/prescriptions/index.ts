// Public API: feature đơn thuốc
export { PrescriptionsScreen } from './screens/PrescriptionsScreen';
export { prescriptionsApi } from './api/prescriptions-api';
export {
  useCreatePrescription,
  useMedicinesCatalog,
  usePrescriptions,
  useStopInstructions,
  useUpsertStopInstructions,
} from './hooks/usePrescriptions';
export type { Prescription, StopInstruction, StopMedicationInfo } from './types';
