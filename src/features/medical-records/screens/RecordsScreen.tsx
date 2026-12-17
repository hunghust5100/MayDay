import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';

import { canCreatePatient, useSession, getRoleGroup } from '@/core/auth';
import { AppHeader, Button, Screen, ScreenTitle } from '@/shared/ui';
import { MEDICAL_RECORD_STATUS } from '@/shared/constants';
import type { MedicalRecordStatus } from '@/shared/types';

import { RecordList } from '../components/RecordList';

export function RecordsScreen() {
  const { user } = useSession();
  const router = useRouter();
  const { status } = useLocalSearchParams<{ status?: string }>();
  if (!user) return null;
  const group = getRoleGroup(user.role_id, user.role_name);
  const canCreate = group === 'patient' || canCreatePatient(user.role_id, user.role_name);

  return (
    <Screen
      scroll={false}
      header={
        group === 'admin' ? (
          <AppHeader
            title="Quản lý bệnh án"
            onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin'))}
          />
        ) : (
          <ScreenTitle title="Bệnh án" />
        )
      }
    >
      <RecordList
        patientId={group === 'patient' ? user.user_id : undefined}
        group={group === 'staff' ? 'doctor' : group}
        toolbarAction={
          canCreate ? (
            <Button
              title={group === 'patient' ? 'Khai báo bệnh án' : 'Tạo bệnh án'}
              size="sm"
              leftIcon={Plus}
              onPress={() =>
                router.push(
                  group === 'patient'
                    ? '/patient/records/new'
                    : group === 'admin'
                      ? '/admin/records/new'
                      : '/doctor/patients',
                )
              }
            />
          ) : undefined
        }
        statusFilter={
          group === 'staff'
            ? {
                value:
                  status && Object.prototype.hasOwnProperty.call(MEDICAL_RECORD_STATUS, status)
                    ? (status as MedicalRecordStatus)
                    : '',
                onChange: (next) => router.setParams({ status: next || 'all' }),
              }
            : undefined
        }
      />
    </Screen>
  );
}
