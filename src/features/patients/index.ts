// Public API: feature bác sĩ tìm kiếm & tạo bệnh nhân
export { PatientCreateScreen } from './screens/PatientCreateScreen';
export { PatientSearchScreen } from './screens/PatientSearchScreen';
export { PatientHistoryScreen } from './screens/PatientHistoryScreen';
export { usePatientDetail, usePatientsPage } from './hooks/usePatients';
export { useDoctorRecordStats, useVisitQueuePage } from './hooks/useVisitQueuePage';
export type { VisitKind, VisitQueueRow } from './hooks/useVisitQueuePage';
export type { Patient } from './types';
