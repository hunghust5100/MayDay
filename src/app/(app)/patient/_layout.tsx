import { getRoleGroup, RoleStack, useSession } from '@/core/auth';
import { PatientWebShell } from '@/features/home';
import { useLayoutMode } from '@/shared/hooks';

export default function PatientLayout() {
  const { isDesktopWeb } = useLayoutMode();
  const auth = useSession();
  const isPatient =
    auth.status === 'signedIn' && getRoleGroup(auth.user.role_id, auth.user.role_name) === 'patient';

  if (isDesktopWeb && isPatient) {
    return (
      <PatientWebShell>
        <RoleStack group="patient" />
      </PatientWebShell>
    );
  }

  return <RoleStack group="patient" />;
}
