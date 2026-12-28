import { getRoleGroup, useSession } from '@/core/auth';
import { ChangePasswordScreen } from '@/features/auth';
import { AdminWebShell, DoctorWebShell, PatientWebShell } from '@/features/home';
import { useLayoutMode } from '@/shared/hooks';

export default function ChangePasswordRoute() {
  const { isDesktopWeb } = useLayoutMode();
  const auth = useSession();

  if (isDesktopWeb && auth.status === 'signedIn') {
    const group = getRoleGroup(auth.user.role_id, auth.user.role_name);
    if (group === 'admin') {
      return (
        <AdminWebShell>
          <ChangePasswordScreen />
        </AdminWebShell>
      );
    }
    if (group === 'staff') {
      return (
        <DoctorWebShell>
          <ChangePasswordScreen />
        </DoctorWebShell>
      );
    }
    if (group === 'patient') {
      return (
        <PatientWebShell>
          <ChangePasswordScreen />
        </PatientWebShell>
      );
    }
  }

  return <ChangePasswordScreen />;
}
