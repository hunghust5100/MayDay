import { usePathname, useRouter, type Href } from 'expo-router';
import {
  Activity,
  Bell,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  ClipboardPlus,
  FlaskConical,
  House,
  KeyRound,
  LogOut,
  NotebookPen,
  Pill,
  ScanFace,
  ShieldAlert,
  UserRound,
  UserRoundPen,
} from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { ROLE_GROUP_LABELS, useSession } from '@/core/auth';
import { useLogout } from '@/features/auth';
import { useNotifications } from '@/features/notifications';
import { INTAKE_START, usePatientIntake } from '@/features/patient-intake';
import {
  ConfirmDialog,
  DesktopAppShell,
  Icon,
  Text,
  type DesktopNavGroup,
  type DesktopUserMenuItem,
} from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

/** Khung Desktop Web (Topbar 58px + Sidebar nhóm theo hành trình + badge thông báo) cho phân hệ Bệnh nhân. */
export function PatientWebShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useSession();
  const logout = useLogout();
  const { unreadCount } = useNotifications();
  const { draft, hasResumeDraft } = usePatientIntake();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const user = auth.status === 'signedIn' ? auth.user : null;
  const intakeHref =
    hasResumeDraft && draft.lastRoute ? draft.lastRoute : INTAKE_START;

  const navGroups = useMemo<readonly DesktopNavGroup[]>(
    () => [
      {
        key: 'patient-overview',
        label: 'Tổng quan & Khám bệnh',
        items: [
          {
            key: 'home',
            label: 'Trang chủ',
            href: '/patient',
            icon: House,
            exact: true,
          },
          {
            key: 'intake',
            label: hasResumeDraft ? 'Tiếp tục khai báo' : 'Khai báo bệnh án',
            href: intakeHref,
            icon: ClipboardPlus,
            badge: hasResumeDraft ? 'Nháp' : undefined,
            matchPrefixes: ['/patient/intake'],
          },
          {
            key: 'records',
            label: 'Hồ sơ bệnh án',
            href: '/patient/records',
            icon: ClipboardList,
            matchPrefixes: ['/patient/records'],
          },
          {
            key: 'follow-up',
            label: 'Dặn dò & Tái khám',
            href: '/patient/follow-up',
            icon: CalendarClock,
            matchPrefixes: ['/patient/follow-up'],
          },
        ],
      },
      {
        key: 'patient-tracking',
        label: 'Theo dõi hằng ngày',
        items: [
          {
            key: 'tracking',
            label: 'Tổng quan theo dõi',
            href: '/patient/tracking',
            icon: Activity,
            exact: true,
          },
          {
            key: 'uas7',
            label: 'Nhật ký UAS7',
            href: '/patient/uas7',
            icon: NotebookPen,
            matchPrefixes: ['/patient/uas7'],
          },
          {
            key: 'aas7',
            label: 'Nhật ký AAS7',
            href: '/patient/aas7',
            icon: ClipboardCheck,
            matchPrefixes: ['/patient/aas7'],
          },
          {
            key: 'lesions',
            label: 'Tổn thương da',
            href: '/patient/lesions',
            icon: ScanFace,
            matchPrefixes: ['/patient/lesions'],
          },
        ],
      },
      {
        key: 'patient-treatment',
        label: 'Điều trị & Tiện ích',
        items: [
          {
            key: 'prescriptions',
            label: 'Đơn thuốc',
            href: '/patient/prescriptions',
            icon: Pill,
            matchPrefixes: ['/patient/prescriptions'],
          },
          {
            key: 'labs',
            label: 'Kết quả xét nghiệm',
            href: '/patient/labs',
            icon: FlaskConical,
            matchPrefixes: ['/patient/labs'],
          },
          {
            key: 'triage',
            label: 'Sàng lọc khẩn cấp',
            href: '/patient/triage',
            icon: ShieldAlert,
            tone: 'danger',
            matchPrefixes: ['/patient/triage'],
          },
          {
            key: 'notifications',
            label: 'Thông báo',
            href: '/patient/notifications',
            icon: Bell,
            badge: unreadCount > 0 ? unreadCount : undefined,
            matchPrefixes: ['/patient/notifications'],
          },
          {
            key: 'account',
            label: 'Hồ sơ & Tài khoản',
            href: '/patient/account',
            icon: UserRound,
            matchPrefixes: ['/patient/account', '/patient/profile', '/change-password'],
          },
        ],
      },
    ],
    [hasResumeDraft, intakeHref, unreadCount],
  );

  const userMenuItems = useMemo<readonly DesktopUserMenuItem[]>(
    () => [
      {
        key: 'profile',
        label: 'Hồ sơ cá nhân',
        icon: UserRoundPen,
        onPress: () => router.navigate('/patient/profile'),
      },
      {
        key: 'account',
        label: 'Cài đặt tài khoản',
        icon: UserRound,
        onPress: () => router.navigate('/patient/account'),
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

  const topbarNotificationButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : 'Thông báo'
      }
      onPress={() => router.navigate('/patient/notifications')}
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
        portalLabel="Cổng bệnh nhân"
        pathname={pathname}
        groups={navGroups}
        storageKey="mayday.web.sidebar.patient"
        onBrandPress={() => router.navigate('/patient')}
        onNavigate={(href) => router.navigate(href as Href)}
        topbarRight={topbarNotificationButton}
        user={{
          name: user?.display_name || user?.full_name || 'Bệnh nhân',
          roleLabel: ROLE_GROUP_LABELS.patient,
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
        description="Bạn sẽ cần đăng nhập lại để tiếp tục theo dõi hồ sơ bệnh án."
        confirmLabel="Đăng xuất"
        loading={logout.isPending}
        onCancel={() => setConfirmingLogout(false)}
        onConfirm={() => logout.mutate()}
      />
    </>
  );
}
