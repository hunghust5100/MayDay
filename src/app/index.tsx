import { Redirect, type Href } from 'expo-router';

import { getRoleGroup, peekPostAuthRedirect, ROLE_HOME, useSession } from '@/core/auth';
import { useLayoutMode } from '@/shared/hooks';

/** Điểm vào: Desktop Web chưa đăng nhập vào `/login`; Mobile chưa đăng nhập luôn qua Bước 0 Sàng lọc nguy hiểm `/triage`. */
export default function Index() {
  const auth = useSession();
  const { isDesktopWeb } = useLayoutMode();

  if (auth.status === 'signedIn') {
    const pendingRedirect = peekPostAuthRedirect(auth.user.user_id);
    const group = getRoleGroup(auth.user.role_id, auth.user.role_name);
    if (group === 'patient' && pendingRedirect) {
      return <Redirect href={pendingRedirect as Href} />;
    }
    return <Redirect href={ROLE_HOME[group]} />;
  }

  if (isDesktopWeb) {
    return <Redirect href="/login" />;
  }

  return <Redirect href="/triage" />;
}
