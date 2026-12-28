import { useRouter } from 'expo-router';
import { View } from 'react-native';
import {
  Bell,
  ClipboardList,
  FlaskConical,
  Images,
  Inbox,
  Pill,
  Search,
  Stethoscope,
  UserPlus,
} from 'lucide-react-native';

import { canCreatePatient, useSession } from '@/core/auth';
import { useLayoutMode } from '@/shared/hooks';
import { IconButton, Screen, ScreenTitle, SectionHeader } from '@/shared/ui';

import { ActionBanner } from '../components/ActionBanner';
import { QuickActions } from '../components/QuickActions';
import { DoctorHomeWebView } from '../components/web/DoctorHomeWebView';

/** Trang chủ nhân viên y tế (bác sĩ, điều dưỡng…). */
export function DoctorHomeScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;

  if (isDesktopWeb) {
    return (
      <DoctorHomeWebView
        doctorName={user?.display_name ?? user?.full_name ?? ''}
        canCreatePatient={Boolean(user && canCreatePatient(user.role_id, user.role_name))}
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

  return (
    <Screen
      header={
        <ScreenTitle
          title={`Xin chào, ${user?.display_name ?? ''}`}
          right={
            <IconButton
              icon={Bell}
              accessibilityLabel="Thông báo"
              onPress={() => router.push('/doctor/notifications')}
            />
          }
        />
      }
    >
      <View className="gap-4 lg:flex-row lg:items-start lg:gap-6">
        <View className="min-w-0 lg:flex-1">
          <ActionBanner
            icon={Inbox}
            title="Khám mới và tái khám"
            description="Tìm bệnh nhân, xem phiếu tự khai và lịch sử khám."
            actionLabel="Danh sách bệnh nhân"
            onPress={() => router.push('/doctor/patients')}
          />
        </View>
        <View className="min-w-0 lg:flex-1">
          <SectionHeader title="Công việc" className="mb-2 mt-0" />
          <QuickActions
            actions={[
              {
                label: 'Mọi bệnh án',
                icon: ClipboardList,
                onPress: () => router.push({ pathname: '/doctor/records', params: { status: 'all' } }),
              },
              { label: 'Chờ tiếp nhận', icon: Search, onPress: () => router.push({pathname:'/doctor/records',params:{status:'pending'}}) },
              { label: 'Thêm bệnh nhân', icon: UserPlus, onPress: () => router.push('/doctor/patients/new') },
              { label: 'Lần khám', icon: Stethoscope, onPress: () => router.push('/doctor/exams') },
              { label: 'Kê đơn thuốc', icon: Pill, onPress: () => router.push('/doctor/prescriptions') },
              { label: 'Xét nghiệm', icon: FlaskConical, onPress: () => router.push('/doctor/labs') },
              { label: 'Kho ảnh', icon: Images, onPress: () => router.push('/doctor/media') },
            ]}
          />
        </View>
      </View>
    </Screen>
  );
}
