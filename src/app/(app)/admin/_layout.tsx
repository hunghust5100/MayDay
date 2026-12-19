import { getRoleGroup, RoleStack, useSession } from '@/core/auth';
import { AdminWebShell } from '@/features/home';
import { useLayoutMode } from '@/shared/hooks';

export default function AdminLayout() {
  const { isDesktopWeb } = useLayoutMode();
  const auth = useSession();
  const isAdmin =
    auth.status === 'signedIn' && getRoleGroup(auth.user.role_id, auth.user.role_name) === 'admin';

  if (isDesktopWeb && isAdmin) {
    return (
      <AdminWebShell>
        <RoleStack group="admin" />
      </AdminWebShell>
    );
  }

  return <RoleStack group="admin" />;
}
