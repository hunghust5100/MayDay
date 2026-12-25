import type { IntakeIdentityData } from '../types';

export function canRegisterPatient({ visitMode, hisPatientCode }: IntakeIdentityData) {
  return visitMode === 'first_time' || (visitMode === 'with_his' && !!hisPatientCode.trim());
}
