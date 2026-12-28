import { useRouter } from 'expo-router';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  FlaskConical,
  Images,
  Pill,
  Stethoscope,
  UserPlus,
  UsersRound,
} from 'lucide-react-native';
import { Pressable, RefreshControl, View } from 'react-native';

import { canCreatePatient, useSession } from '@/core/auth';
import { useNotifications } from '@/features/notifications';
import { useDoctorRecordStats } from '@/features/patients';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import { colors } from '@/shared/theme';
import { Icon, Screen, ScreenTitle, SectionHeader, StatCard, Text } from '@/shared/ui';

import { QuickActions } from '../components/QuickActions';
import { DoctorHomeWebView } from '../components/web/DoctorHomeWebView';

/** Trang chủ nhân viên y tế (bác sĩ, điều dưỡng…) — Web & Mobile Android. */
export function DoctorHomeScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const lazyEnabled = useLazyTabEnabled();
  const router = useRouter();
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const canCreate = Boolean(user && canCreatePatient(user.role_id, user.role_name));

  const statsQuery = useDoctorRecordStats(!isDesktopWeb && lazyEnabled);
  const notifQuery = useNotifications(!isDesktopWeb && lazyEnabled);

  if (isDesktopWeb) {
    return (
      <DoctorHomeWebView
        doctorName={user?.display_name ?? user?.full_name ?? ''}
        canCreatePatient={canCreate}
        onNavigatePatients={() => router.push('/doctor/patients')}
        onNavigateNewPatient={() => router.push('/doctor/patients/new')}
        onNavigateRecords={(status) =>
          router.push({ pathname: '/doctor/records', params: status ? { status } : undefined })
        }
        onNavigateExams={(recordId) =>
          router.push(
            recordId
              ? { pathname: '/doctor/exams', params: { recordId: String(recordId) } }
              : '/doctor/exams',
          )
        }
        onOpenConsultation={(examId) =>
          router.push({ pathname: '/doctor/exams/consultation', params: { examId: String(examId) } })
        }
        onOpenRecord={(recordId) => router.push(`/doctor/records/${recordId}`)}
        onOpenPatient={(patientId) => router.push(`/doctor/patients/${patientId}`)}
        onNavigatePrescriptions={() => router.push('/doctor/prescriptions')}
        onNavigateLabs={() => router.push('/doctor/labs')}
        onNavigateMedia={() => router.push('/doctor/media')}
      />
    );
  }

  const statVal = (n: number | undefined) => (n === undefined ? '–' : n);
  const unread = notifQuery.unreadCount;

  return (
    <Screen
      header={
        <ScreenTitle
          title={user?.display_name ? `Xin chào, ${user.display_name}` : 'Tổng quan'}
          right={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unread > 0 ? `Thông báo (${unread} chưa đọc)` : 'Thông báo'}
              onPress={() => router.push('/doctor/notifications')}
              className="relative h-[44px] w-[44px] items-center justify-center rounded-btn border border-border bg-surface active:opacity-75"
            >
              <Icon as={Bell} size={20} color="default" />
              {unread > 0 ? (
                <View className="absolute -right-1 -top-1 h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1">
                  <Text className="font-sans-bold text-[10px] leading-3 text-on-primary">
                    {unread > 99 ? '99+' : unread}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          }
        />
      }
      refreshControl={
        <RefreshControl
          refreshing={statsQuery.isRefetching}
          onRefresh={() => {
            void statsQuery.refetch();
            void notifQuery.refetch();
          }}
          tintColor={colors.primary.DEFAULT}
          colors={[colors.primary.DEFAULT]}
        />
      }
    >
      <SectionHeader
        title="Hồ sơ bệnh án"
        actionLabel="Xem tất cả"
        onAction={() => router.push({ pathname: '/doctor/records', params: { status: 'all' } })}
        className="mb-2 mt-0"
      />
      <View className="-mx-1 flex-row flex-wrap">
        {(
          [
            {
              label: 'Chờ tiếp nhận',
              value: statsQuery.data?.pending,
              icon: Clock,
              tone: 'amber',
              status: 'pending',
            },
            {
              label: 'Đang khám',
              value: statsQuery.data?.in_progress,
              icon: Stethoscope,
              tone: 'teal',
              status: 'in_progress',
            },
            {
              label: 'Đã hoàn tất',
              value: statsQuery.data?.completed,
              icon: CheckCircle2,
              tone: 'indigo',
              status: 'completed',
            },
            {
              label: 'Tổng bệnh án',
              value: statsQuery.data?.total,
              icon: ClipboardList,
              tone: 'rose',
              status: 'all',
            },
          ] as const
        ).map((stat) => (
          <View key={stat.label} className="mb-2 w-1/2 px-1">
            <StatCard
              label={stat.label}
              value={statVal(stat.value)}
              icon={stat.icon}
              tone={stat.tone}
              onPress={() =>
                router.push({ pathname: '/doctor/records', params: { status: stat.status } })
              }
              className="flex-1"
            />
          </View>
        ))}
      </View>

      <SectionHeader title="Công việc" className="mb-2 mt-3" />
      <QuickActions
        actions={[
          {
            label: 'Bệnh nhân & Hàng chờ',
            icon: UsersRound,
            onPress: () => router.push('/doctor/patients'),
          },
          canCreate
            ? {
                label: 'Thêm bệnh nhân',
                icon: UserPlus,
                onPress: () => router.push('/doctor/patients/new'),
              }
            : {
                label: 'Mọi bệnh án',
                icon: ClipboardList,
                onPress: () => router.push({ pathname: '/doctor/records', params: { status: 'all' } }),
              },
          { label: 'Các lần khám', icon: Stethoscope, onPress: () => router.push('/doctor/exams') },
          { label: 'Đơn thuốc', icon: Pill, onPress: () => router.push('/doctor/prescriptions') },
          { label: 'Xét nghiệm', icon: FlaskConical, onPress: () => router.push('/doctor/labs') },
          { label: 'Kho ảnh', icon: Images, onPress: () => router.push('/doctor/media') },
        ]}
      />
    </Screen>
  );
}
