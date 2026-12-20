import { canEditClinicalRecord, useSession } from '@/core/auth';
import { useRecordDetail } from '@/features/medical-records';

export function useVisitAccess(recordId?: number | null) {
  const { user } = useSession();
  const record = useRecordDetail(recordId ?? 0);
  const data = record.data;
  const editable = !!(
    user &&
    data &&
    !record.isError &&
    canEditClinicalRecord(user.role_id, user.role_name) &&
    !['completed', 'cancelled'].includes(data.status) &&
    (!data.assigned_doctor_id || data.assigned_doctor_id === (user.person_id ?? user.user_id))
  );
  return { record, editable };
}
