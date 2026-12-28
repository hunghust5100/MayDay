import { Redirect, type Href } from 'expo-router';

import { getRoleGroup, peekPostAuthRedirect, ROLE_HOME, useSession } from '@/core/auth';
import { initialTriage } from '@/core/storage';
import { useLayoutMode } from '@/shared/hooks';

/** Điểm vào: Desktop Web hoặc máy đã qua lần đầu vào thẳng `/login`; Mobile lần đầu mở app vào Kiểm tra nhanh `/triage`. */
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

  if (isDesktopWeb || initialTriage.hasCompleted()) {
    return <Redirect href="/login" />;
  }

  return <Redirect href="/triage" />;
}
