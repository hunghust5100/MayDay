// Public API: feature hồ sơ bệnh án
export { DoctorAdviceScreen } from './screens/DoctorAdviceScreen';
export { DoctorRecordsScreen } from './screens/DoctorRecordsScreen';
export { MedicalRecordCreateScreen } from './screens/MedicalRecordCreateScreen';
export { PatientRecordsScreen } from './screens/PatientRecordsScreen';
export { RecordsScreen } from './screens/RecordsScreen';
export { MedicalRecordDetailScreen } from './screens/MedicalRecordDetailScreen';
export { RecordList } from './components/RecordList';
export { RecordSelector } from './components/RecordSelector';
export { recordsApi } from './api/records-api';
export { useRecord, useRecordDetail, useRecords, useRecordsPage } from './hooks/useRecords';
export { getPatientRecordDescription, getPatientRecordTitle } from './utils/patient-labels';
export type { MedicalRecord, RecordAnswer, RecordFilters, RecordType } from './types';
