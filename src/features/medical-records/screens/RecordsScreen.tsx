import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Plus } from 'lucide-react-native';

import { canCreatePatient, useSession, getRoleGroup } from '@/core/auth';
import { INTAKE_START, usePatientIntake } from '@/features/patient-intake';
import { useLayoutMode } from '@/shared/hooks';
import { AppHeader, Button, Screen, ScreenTitle } from '@/shared/ui';
import { MEDICAL_RECORD_STATUS } from '@/shared/constants';
import type { MedicalRecordStatus } from '@/shared/types';

import { RecordList } from '../components/RecordList';
import { AdminRecordsWebView } from '../components/web/AdminRecordsWebView';
import { PatientRecordsWebView } from '../components/web/PatientRecordsWebView';

export function RecordsScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const { user } = useSession();
  const router = useRouter();
  const { status } = useLocalSearchParams<{ status?: string }>();
  const { draft, hasResumeDraft } = usePatientIntake();
  if (!user) return null;
  const group = getRoleGroup(user.role_id, user.role_name);
  const canCreate = group === 'patient' || canCreatePatient(user.role_id, user.role_name);

  const initialStatus: '' | MedicalRecordStatus =
    status && Object.prototype.hasOwnProperty.call(MEDICAL_RECORD_STATUS, status)
      ? (status as MedicalRecordStatus)
      : '';

  if (isDesktopWeb && (group === 'admin' || group === 'staff')) {
    const base = group === 'admin' ? '/admin' : '/doctor';
    return (
      <AdminRecordsWebView
        key={`${group}-${initialStatus}`}
        title={group === 'admin' ? 'Quản lý hồ sơ bệnh án' : 'Hồ sơ bệnh án'}
        initialStatus={initialStatus}
        canCreate={canCreate}
        onNavigateHome={() => router.navigate(base)}
        onCreate={() => router.push(`${base}/records/new` as Href)}
        onOpenRecord={(recordId) => router.push(`${base}/records/${recordId}` as Href)}
      />
    );
  }

  if (isDesktopWeb && group === 'patient') {
    return (
      <PatientRecordsWebView
        patientId={user.person_id ?? user.user_id}
        onNavigateHome={() => router.navigate('/patient')}
        onStartIntake={() => router.push(INTAKE_START)}
        onResumeIntake={
          hasResumeDraft && draft.lastRoute
            ? () => router.push(draft.lastRoute as Href)
            : undefined
        }
        onCreateDirect={() => router.push('/patient/records/new')}
        onOpenRecord={(recordId) => router.push(`/patient/records/${recordId}`)}
      />
    );
  }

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
                    ? INTAKE_START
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
