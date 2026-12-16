import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';

import { canCreatePatient, useSession } from '@/core/auth';
import { RecordList, useRecords } from '@/features/medical-records';
import { genderLabel } from '@/shared/constants';
import { AppHeader, Button, Card, Divider, EmptyState, InfoRow, Screen } from '@/shared/ui';
import { formatDate, formatPhone } from '@/shared/utils';

import type { Patient } from '../types';

export function PatientHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [showProfile, setShowProfile] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/doctor/patients'));
  const client = useQueryClient();
  const { user } = useSession();
  const patientIdNum = /^[1-9]\d*$/.test(id ?? '') ? Number(id) : undefined;
  const patient = patientIdNum ? client.getQueryData<Patient>(['patients', 'selected', patientIdNum]) : undefined;
  const recordsPreview = useRecords({}, patientIdNum);
  const patientName = patient?.full_name ?? recordsPreview.items[0]?.patient_name;
  if (!patientIdNum)
    return (
      <Screen header={<AppHeader title="Bệnh nhân" onBack={back} />}>
        <EmptyState title="Bệnh nhân không hợp lệ" />
      </Screen>
    );

  const address = patient
    ? [patient.hamlet_address, patient.commune_address, patient.city_address].filter(Boolean).join(', ')
    : '';
  const infoRows = patient
    ? (
        [
          ['Số điện thoại', formatPhone(patient.phone)],
          ['Giới tính', genderLabel(patient.gender)],
          ['Năm sinh', patient.year_of_birth],
          ['Địa chỉ', address || null],
          ['Nghề nghiệp', patient.career],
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

  const historyHeader = infoRows.length > 0 ? (
    <View className="gap-3">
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
    <Screen
      scroll={false}
      header={<AppHeader title={patientName ?? `Bệnh nhân #${id}`} onBack={back} />}
    >
      <RecordList
        patientId={patientIdNum}
        group="doctor"
        header={historyHeader}
        toolbarAction={
          user && canCreatePatient(user.role_id) ? (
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
