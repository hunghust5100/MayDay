import { Redirect, type Href } from 'expo-router';

import { getRoleGroup, peekPostAuthRedirect, ROLE_HOME, useSession } from '@/core/auth';
import { useLayoutMode } from '@/shared/hooks';

/** Điểm vào: Desktop Web giữ nguyên `/login`; Mobile vào Bước 0 Sàng lọc Báo động đỏ trước. */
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

  return <Redirect href={isDesktopWeb ? '/login' : '/triage'} />;
}
