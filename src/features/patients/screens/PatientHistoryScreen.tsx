import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { canCreatePatient, useSession } from '@/core/auth';
import { RecordList, useRecords } from '@/features/medical-records';
import { occupationLabel } from '@/features/profile';
import { genderLabel } from '@/shared/constants';
import { useLayoutMode } from '@/shared/hooks';
import { AppHeader, Button, Card, Divider, EmptyState, InfoRow, Screen } from '@/shared/ui';
import { formatDate, formatPhone } from '@/shared/utils';

import { PatientHistoryWebView } from '../components/web/PatientHistoryWebView';
import { usePatientDetail } from '../hooks/usePatients';

export function PatientHistoryScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [showProfile, setShowProfile] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/doctor/patients'));
  const { user } = useSession();
  const patientIdNum = /^[1-9]\d*$/.test(id ?? '') ? Number(id) : undefined;
  const patientQuery = usePatientDetail(patientIdNum);
  const patient = patientQuery.data;
  const recordsPreview = useRecords({}, patientIdNum, !isDesktopWeb);
  const patientName = patient?.full_name ?? recordsPreview.items[0]?.patient_name;
  if (!patientIdNum)
    return (
      <Screen header={<AppHeader title="Bệnh nhân" onBack={back} />}>
        <EmptyState title="Bệnh nhân không hợp lệ" />
      </Screen>
    );

  if (isDesktopWeb) {
    return (
      <PatientHistoryWebView
        patientId={patientIdNum}
        patient={patient}
        patientLoading={patientQuery.isLoading}
        patientError={patientQuery.error}
        onRetryPatient={() => void patientQuery.refetch()}
        canCreateRecord={Boolean(user && canCreatePatient(user.role_id, user.role_name))}
        onBack={back}
        onNavigateHome={() => router.navigate('/doctor')}
        onNavigatePatients={() => router.navigate('/doctor/patients')}
        onCreateRecord={() =>
          router.push({ pathname: '/doctor/records/new', params: { patientId: String(patientIdNum) } })
        }
        onOpenRecord={(recordId) => router.push(`/doctor/records/${recordId}`)}
        onOpenConsultation={(examId) =>
          router.push({
            pathname: '/doctor/exams/consultation',
            params: { examId: String(examId) },
          })
        }
        onOpenExams={(recordId) =>
          router.push({ pathname: '/doctor/exams', params: { recordId: String(recordId) } })
        }
      />
    );
  }

  const address = patient
    ? [patient.hamlet_address, patient.commune_address, patient.city_address].filter(Boolean).join(', ')
    : '';
  const infoRows = patient
    ? (
        [
          ['Mã HIS', patient.his_code],
          ['Số điện thoại', formatPhone(patient.phone)],
          ['Giới tính', genderLabel(patient.gender)],
          ['Năm sinh', patient.year_of_birth],
          ['Địa chỉ', address || null],
          ['Nghề nghiệp', occupationLabel(patient.career)],
          ['Dân tộc', patient.ethnic],
          ['Nơi làm việc', patient.work_place],
          ['Số BHYT', patient.health_insurance_number],
          [
            'Hạn BHYT',
            patient.health_insurance_validate ? formatDate(patient.health_insurance_validate) : null,
          ],
          ['Người nhà', patient.next_of_kin_name],
          ['SĐT người nhà', patient.next_of_kin_phone ? formatPhone(patient.next_of_kin_phone) : null],
        ] as const
      ).filter(([, value]) => value != null && value !== '')
    : [];

  const current = patient?.current_record;
  const latest = current?.latest_exam;
  const historyHeader =
    infoRows.length > 0 || current ? (
      <View className="gap-3">
        {current && (
          <Card className="gap-2">
            <InfoRow label="Bệnh án hiện tại" value={'#' + current.record_id} />
            {current.initial_clinic_diagnosis && (
              <InfoRow label="Chẩn đoán ban đầu" value={current.initial_clinic_diagnosis} />
            )}
            {current.primary_diagnosis && (
              <InfoRow label="Chẩn đoán chính" value={current.primary_diagnosis} />
            )}
            {latest?.follow_up_diagnosis && (
              <InfoRow label="Chẩn đoán tái khám" value={latest.follow_up_diagnosis} />
            )}
            {current.latest_uas7?.latest_score != null && (
              <InfoRow label="UAS7" value={String(current.latest_uas7.latest_score)} />
            )}
            {current.latest_uct?.uct_score != null && (
              <InfoRow label="UCT" value={String(current.latest_uct.uct_score)} />
            )}
            <View className="flex-row flex-wrap gap-2">
              <Button
                size="sm"
                title="Hồ sơ và tự khai"
                onPress={() =>
                  router.push({ pathname: '/doctor/records/[id]', params: { id: String(current.record_id) } })
                }
              />
              {latest && (
                <Button
                  size="sm"
                  variant="soft"
                  title={
                    'Lần ' +
                    latest.visit_number +
                    (latest.exam_date ? ' · ' + formatDate(latest.exam_date) : '')
                  }
                  onPress={() =>
                    router.push({
                      pathname: '/doctor/exams/consultation',
                      params: { examId: String(latest.exam_id) },
                    })
                  }
                />
              )}
            </View>
          </Card>
        )}
        <Button
          title={showProfile ? 'Thu gọn thông tin bệnh nhân' : 'Xem thông tin bệnh nhân'}
          variant="soft"
          accessibilityState={{ expanded: showProfile }}
          onPress={() => setShowProfile(!showProfile)}
        />
        {showProfile && (
          <Card className="py-1">
            {infoRows.map(([label, value], index) => (
              <View key={label}>
                {index > 0 && <Divider />}
                <InfoRow label={label} value={value} layout={label === 'Địa chỉ' ? 'stacked' : 'inline'} />
              </View>
            ))}
          </Card>
        )}
      </View>
    ) : undefined;
  return (
    <Screen scroll={false} header={<AppHeader title={patientName ?? `Bệnh nhân #${id}`} onBack={back} />}>
      <RecordList
        patientId={patientIdNum}
        group="doctor"
        header={historyHeader}
        toolbarAction={
          user && canCreatePatient(user.role_id, user.role_name) ? (
            <Button
              title="Tạo bệnh án"
              size="sm"
              leftIcon={Plus}
              onPress={() => router.push({ pathname: '/doctor/records/new', params: { patientId: id } })}
            />
          ) : undefined
        }
      />
    </Screen>
  );
}
