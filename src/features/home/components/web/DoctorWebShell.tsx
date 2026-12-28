import { usePathname, useRouter, type Href } from 'expo-router';
import {
  Bell,
  ClipboardList,
  FlaskConical,
  House,
  Images,
  KeyRound,
  LogOut,
  Pill,
  Stethoscope,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { getRoleGroup, useSession } from '@/core/auth';
import { useLogout } from '@/features/auth';
import { useNotifications } from '@/features/notifications';
import {
  ConfirmDialog,
  DesktopAppShell,
  Icon,
  Text,
  type DesktopNavGroup,
  type DesktopUserMenuItem,
} from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

export function DoctorWebShell({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const { unreadCount } = useNotifications();
  const [confirm, setConfirm] = useState(false);

  const groups = useMemo<readonly DesktopNavGroup[]>(
    () => [
      {
        key: 'work',
        items: [
          { key: 'home', label: 'Tổng quan', href: '/doctor', icon: House, exact: true },
          {
            key: 'patients',
            label: 'Bệnh nhân',
            href: '/doctor/patients',
            icon: UsersRound,
            matchPrefixes: ['/doctor/patients'],
          },
          {
            key: 'records',
            label: 'Hồ sơ bệnh án',
            href: '/doctor/records',
            icon: ClipboardList,
            matchPrefixes: ['/doctor/records'],
          },
          {
            key: 'exams',
            label: 'Lần khám',
            href: '/doctor/exams',
            icon: Stethoscope,
            matchPrefixes: ['/doctor/exams'],
          },
        ],
      },
      {
        key: 'care',
        label: 'Điều trị & Cận lâm sàng',
        items: [
          {
            key: 'labs',
            label: 'Xét nghiệm',
            href: '/doctor/labs',
            icon: FlaskConical,
            matchPrefixes: ['/doctor/labs'],
          },
          {
            key: 'rx',
            label: 'Đơn thuốc',
            href: '/doctor/prescriptions',
            icon: Pill,
            matchPrefixes: ['/doctor/prescriptions'],
          },
          {
            key: 'media',
            label: 'Kho ảnh',
            href: '/doctor/media',
            icon: Images,
            matchPrefixes: ['/doctor/media'],
          },
        ],
      },
      {
        key: 'personal',
        label: 'Cá nhân',
        items: [
          {
            key: 'notifications',
            label: 'Thông báo',
            href: '/doctor/notifications',
            icon: Bell,
            badge: unreadCount > 0 ? unreadCount : undefined,
            matchPrefixes: ['/doctor/notifications'],
          },
          {
            key: 'account',
            label: 'Tài khoản',
            href: '/doctor/account',
            icon: UserRound,
            matchPrefixes: ['/doctor/account', '/change-password'],
          },
        ],
      },
    ],
    [unreadCount],
  );

  const userMenuItems = useMemo<readonly DesktopUserMenuItem[]>(
    () => [
      {
        key: 'account',
        label: 'Thông tin tài khoản',
        icon: UserRound,
        onPress: () => router.navigate('/doctor/account'),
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
        onPress: () => setConfirm(true),
      },
    ],
    [router],
  );

  if (!user || getRoleGroup(user.role_id, user.role_name) !== 'staff') return <>{children}</>;

  const topbarNotificationButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'
      }
      onPress={() => router.navigate('/doctor/notifications')}
      className="relative h-9 w-9 items-center justify-center rounded-[10px] border border-white/20 bg-white/10 hover:bg-white/20 active:opacity-80"
    >
      <Icon as={Bell} size={18} color="on-primary" />
      {unreadCount > 0 && (
        <View className="absolute -right-1.5 -top-1.5 h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-primary bg-danger px-1">
          <Text className="font-sans-bold text-[10px] leading-3 text-on-primary">
            {unreadCount > 99 ? '99+' : unreadCount}
          </Text>
        </View>
      )}
    </Pressable>
  );

  return (
    <>
      <DesktopAppShell
        pathname={pathname}
        groups={groups}
        storageKey="mayday.web.sidebar.doctor"
        onBrandPress={() => router.navigate('/doctor')}
        onNavigate={(href) => router.navigate(href as Href)}
        topbarRight={topbarNotificationButton}
        user={{
          name: user.display_name || user.full_name,
          roleLabel: user.role_name === 'bac_si' ? 'Bác sĩ' : 'Nhân viên y tế',
          subtitle: user.phone ? formatPhone(user.phone) : undefined,
          avatarUrl: user.avatar_url,
        }}
        userMenuItems={userMenuItems}
      >
        {children}
      </DesktopAppShell>
      <ConfirmDialog
        visible={confirm}
        icon={LogOut}
        title="Đăng xuất?"
        description="Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng."
        confirmLabel="Đăng xuất"
        destructive
        loading={logout.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => logout.mutate()}
      />
    </>
  );
}
