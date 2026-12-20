import { RoleStack } from '@/core/auth';

import { DoctorWebShell } from '@/features/home';
import { useLayoutMode } from '@/shared/hooks';

export default function DoctorLayout() {
  const { isDesktopWeb } = useLayoutMode();
  const stack = <RoleStack group="staff" />;
  return isDesktopWeb ? <DoctorWebShell>{stack}</DoctorWebShell> : stack;
}
