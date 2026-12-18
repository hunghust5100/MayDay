import { usePathname, useRouter, type Href } from 'expo-router';
import {
  BookMarked,
  Building2,
  ClipboardList,
  FileSpreadsheet,
  KeyRound,
  LayoutGrid,
  LogOut,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';

import { ROLE_GROUP_LABELS, useSession } from '@/core/auth';
import { useLogout } from '@/features/auth';
import {
  ConfirmDialog,
  DesktopAppShell,
  type DesktopNavGroup,
  type DesktopUserMenuItem,
} from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

const ADMIN_NAV_GROUPS: readonly DesktopNavGroup[] = [
  {
    key: 'admin-core',
    label: 'Quản trị hệ thống',
    items: [
      {
        key: 'overview',
        label: 'Tổng quan',
        href: '/admin',
        icon: LayoutGrid,
        exact: true,
      },
      {
        key: 'users',
        label: 'Người dùng',
        href: '/admin/users',
        icon: UsersRound,
        matchPrefixes: ['/admin/users'],
      },
      {
        key: 'rbac',
        label: 'Phân quyền',
        href: '/admin/rbac',
        icon: ShieldCheck,
        matchPrefixes: ['/admin/rbac', '/admin/roles', '/admin/permissions'],
      },
      {
        key: 'facilities',
        label: 'Cơ sở vật chất',
        href: '/admin/facilities',
        icon: Building2,
        matchPrefixes: ['/admin/facilities'],
      },
    ],
  },
  {
    key: 'admin-clinical',
    label: 'Nghiệp vụ & Tài khoản',
    items: [
      {
        key: 'templates',
        label: 'Mẫu phiếu khám',
        href: '/admin/templates',
        icon: FileSpreadsheet,
        matchPrefixes: ['/admin/templates'],
      },
      {
        key: 'catalogs',
        label: 'Danh mục y khoa',
        href: '/admin/catalogs',
        icon: BookMarked,
        matchPrefixes: ['/admin/catalogs'],
      },
      {
        key: 'records',
        label: 'Hồ sơ bệnh án',
        href: '/admin/records',
        icon: ClipboardList,
        matchPrefixes: ['/admin/records'],
      },
      {
        key: 'account',
        label: 'Tài khoản',
        href: '/admin/account',
        icon: UserRound,
        matchPrefixes: ['/admin/account', '/change-password'],
      },
    ],
  },
];

/** Khung Desktop Web (Topbar 58px + Sidebar 8 mục) cho toàn bộ phân hệ Quản trị (Admin). */
export function AdminWebShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useSession();
  const logout = useLogout();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const user = auth.status === 'signedIn' ? auth.user : null;

  const userMenuItems = useMemo<readonly DesktopUserMenuItem[]>(
    () => [
      {
        key: 'account',
        label: 'Thông tin tài khoản',
        icon: UserRound,
        onPress: () => router.navigate('/admin/account'),
      },
      {
        key: 'change-password',
        label: 'Đổi mật khẩu',
        icon: KeyRound,
        onPress: () => router.push('/change-password'),
      },
      {
        key: 'logout',
        label: 'Đăng xuất',
        icon: LogOut,
        tone: 'danger',
        onPress: () => setConfirmingLogout(true),
      },
    ],
    [router],
  );

  return (
    <>
      <DesktopAppShell
        portalLabel="Quản trị hệ thống"
        pathname={pathname}
        groups={ADMIN_NAV_GROUPS}
        storageKey="mayday.web.sidebar.admin"
        onBrandPress={() => router.navigate('/admin')}
        onNavigate={(href) => router.navigate(href as Href)}
        user={{
          name: user?.display_name || user?.full_name || 'Quản trị viên',
          roleLabel: ROLE_GROUP_LABELS.admin,
          subtitle: user?.phone ? formatPhone(user.phone) : undefined,
          avatarUrl: user?.avatar_url,
        }}
        userMenuItems={userMenuItems}
      >
        {children}
      </DesktopAppShell>

      <ConfirmDialog
        visible={confirmingLogout}
        icon={LogOut}
        destructive
        title="Đăng xuất?"
        description="Bạn sẽ cần đăng nhập lại để tiếp tục quản trị hệ thống."
        confirmLabel="Đăng xuất"
        loading={logout.isPending}
        onCancel={() => setConfirmingLogout(false)}
        onConfirm={() => logout.mutate()}
      />
    </>
  );
}
