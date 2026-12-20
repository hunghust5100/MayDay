import { usePathname, useRouter, type Href } from 'expo-router';
import {
  Bell,
  ClipboardList,
  FlaskConical,
  House,
  Images,
  LogOut,
  Pill,
  Stethoscope,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';

import { getRoleGroup, useSession } from '@/core/auth';
import { useLogout } from '@/features/auth';
import { ConfirmDialog, DesktopAppShell, type DesktopNavGroup } from '@/shared/ui';

const groups: DesktopNavGroup[] = [
  {
    key: 'work',
    label: 'Khám bệnh',
    items: [
      { key: 'home', label: 'Tổng quan', href: '/doctor', icon: House, exact: true },
      { key: 'patients', label: 'Bệnh nhân', href: '/doctor/patients', icon: UsersRound },
      { key: 'records', label: 'Hồ sơ bệnh án', href: '/doctor/records', icon: ClipboardList },
      { key: 'exams', label: 'Lần khám', href: '/doctor/exams', icon: Stethoscope },
    ],
  },
  {
    key: 'care',
    label: 'Điều trị',
    items: [
      { key: 'labs', label: 'Xét nghiệm', href: '/doctor/labs', icon: FlaskConical },
      { key: 'rx', label: 'Đơn thuốc', href: '/doctor/prescriptions', icon: Pill },
      { key: 'media', label: 'Kho ảnh', href: '/doctor/media', icon: Images },
    ],
  },
  {
    key: 'personal',
    items: [
      { key: 'notifications', label: 'Thông báo', href: '/doctor/notifications', icon: Bell },
      { key: 'account', label: 'Tài khoản', href: '/doctor/account', icon: UserRound },
    ],
  },
];

export function DoctorWebShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const [confirm, setConfirm] = useState(false);
  if (!user || getRoleGroup(user.role_id, user.role_name) !== 'staff') return <>{children}</>;
  return (
    <>
      <DesktopAppShell
        portalLabel="Phòng khám"
        pathname={pathname}
        groups={groups}
        storageKey="mayday.web.sidebar.doctor"
        onBrandPress={() => router.navigate('/doctor')}
        onNavigate={(href) => router.navigate(href as Href)}
        user={{
          name: user.full_name,
          roleLabel: user.role_name === 'bac_si' ? 'Bác sĩ' : 'Nhân viên y tế',
          avatarUrl: user.avatar_url,
        }}
        userMenuItems={[
          {
            key: 'account',
            label: 'Tài khoản',
            icon: UserRound,
            onPress: () => router.navigate('/doctor/account'),
          },
          {
            key: 'logout',
            label: 'Đăng xuất',
            icon: LogOut,
            tone: 'danger',
            onPress: () => setConfirm(true),
          },
        ]}
      >
        {children}
      </DesktopAppShell>
      <ConfirmDialog
        visible={confirm}
        title="Đăng xuất?"
        description="Hãy lưu nháp lần khám đang nhập trước khi đăng xuất."
        confirmLabel="Đăng xuất"
        destructive
        loading={logout.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => logout.mutate()}
      />
    </>
  );
}
