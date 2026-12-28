import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  CreditCard,
  Phone,
  Plus,
  Stethoscope,
  UserRound,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { canCreatePatient, useSession } from '@/core/auth';
import { RecordList } from '@/features/medical-records';
import { occupationLabel } from '@/features/profile';
import { genderLabel } from '@/shared/constants';
import { useLayoutMode } from '@/shared/hooks';
import { shadowStyle } from '@/shared/theme';
import {
  AppHeader,
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  Icon,
  InfoRow,
  Screen,
  Text,
} from '@/shared/ui';
import { formatDate, formatPhone, toApiDate } from '@/shared/utils';

import { PatientHistoryWebView } from '../components/web/PatientHistoryWebView';
import { usePatientDetail } from '../hooks/usePatients';

export function PatientHistoryScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showProfile, setShowProfile] = useState(false);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/doctor/patients'));
  const { user } = useSession();
  const patientIdNum = /^[1-9]\d*$/.test(id ?? '') ? Number(id) : undefined;
  const patientQuery = usePatientDetail(patientIdNum);
  const patient = patientQuery.data;
  const canCreate = Boolean(user && canCreatePatient(user.role_id, user.role_name));

  if (!patientIdNum) {
    return (
      <Screen header={<AppHeader title="Bệnh nhân" onBack={back} />}>
        <EmptyState title="Bệnh nhân không hợp lệ" />
      </Screen>
    );
  }

  if (isDesktopWeb) {
    return (
      <PatientHistoryWebView
        patientId={patientIdNum}
        patient={patient}
        patientLoading={patientQuery.isLoading}
        patientError={patientQuery.error}
        onRetryPatient={() => void patientQuery.refetch()}
        canCreateRecord={canCreate}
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

  const patientName = patient?.full_name ?? `Bệnh nhân #${id}`;
  const address = patient
    ? [patient.hamlet_address, patient.commune_address, patient.city_address].filter(Boolean).join(', ')
    : '';
  const bhytValidUntil = patient?.health_insurance_validate ?? null;
  const bhytExpired = bhytValidUntil ? bhytValidUntil.slice(0, 10) < toApiDate(new Date()) : false;

  const infoRows = patient
    ? (
        [
          ['Mã HIS', patient.his_code],
          ['Số điện thoại', formatPhone(patient.phone)],
          ['Giới tính', genderLabel(patient.gender)],
          [
            'Ngày / năm sinh',
            patient.birth_date ? formatDate(patient.birth_date) : patient.year_of_birth,
          ],
          ['Địa chỉ', address || null],
          ['Nghề nghiệp', occupationLabel(patient.career) ?? patient.career],
          ['Dân tộc', patient.ethnic],
          ['Nơi làm việc', patient.work_place],
          ['Số thẻ BHYT', patient.health_insurance_number],
          ['Hạn BHYT', bhytValidUntil ? formatDate(bhytValidUntil) : null],
          ['Người nhà', patient.next_of_kin_name],
          [
            'SĐT người nhà',
            patient.next_of_kin_phone ? formatPhone(patient.next_of_kin_phone) : null,
          ],
        ] as const
      ).filter(([, value]) => value != null && value !== '')
    : [];

  const current = patient?.current_record;
  const latest = current?.latest_exam;

  const historyHeader = (
    <View className="gap-3 pt-1">
      {/* Hero Card bệnh nhân */}
      <Card padding="md" className="gap-3" style={shadowStyle.card}>
        <View className="flex-row items-center gap-3.5">
          <Avatar name={patientName} size="lg" />
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="h2" numberOfLines={2}>
              {patientName}
            </Text>
            {patient?.phone ? (
              <View className="flex-row items-center gap-1.5">
                <Icon as={Phone} size={14} color="primary" />
                <Text variant="caption" tone="muted">
                  {formatPhone(patient.phone)}
                </Text>
              </View>
            ) : null}
            <View className="flex-row flex-wrap items-center gap-1.5">
              {patient?.his_code ? (
                <Badge label={`HIS: ${patient.his_code}`} tone="neutral" dot={false} />
              ) : null}
              {patient?.gender || patient?.year_of_birth ? (
                <Badge
                  label={[genderLabel(patient.gender), patient.year_of_birth]
                    .filter(Boolean)
                    .join(' · ')}
                  tone="info"
                  dot={false}
                />
              ) : null}
              {bhytValidUntil ? (
                <Badge
                  label={bhytExpired ? 'BHYT hết hạn' : 'BHYT còn hạn'}
                  tone={bhytExpired ? 'danger' : 'success'}
                />
              ) : null}
            </View>
          </View>
        </View>
      </Card>

      {/* Bệnh án hiện tại */}
      {current ? (
        <Card padding="md" className="gap-2 border-primary/30">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-row items-center gap-1.5">
              <Icon as={Stethoscope} size={17} color="primary" />
              <Text variant="h3">Bệnh án hiện tại #{current.record_id}</Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              {current.latest_uas7?.latest_score != null ? (
                <Badge label={`UAS7 ${current.latest_uas7.latest_score}`} tone="info" dot={false} />
              ) : null}
              {current.latest_uct?.uct_score != null ? (
                <Badge
                  label={`UCT ${current.latest_uct.uct_score}`}
                  tone={current.latest_uct.uct_score >= 12 ? 'success' : 'warning'}
                  dot={false}
                />
              ) : null}
            </View>
          </View>
          {current.initial_clinic_diagnosis ? (
            <InfoRow label="Chẩn đoán ban đầu" value={current.initial_clinic_diagnosis} />
          ) : null}
          {current.primary_diagnosis ? (
            <InfoRow label="Chẩn đoán chính" value={current.primary_diagnosis} />
          ) : null}
          {latest?.follow_up_diagnosis ? (
            <InfoRow label="Chẩn đoán tái khám" value={latest.follow_up_diagnosis} />
          ) : null}
          <View className="flex-row flex-wrap gap-2 pt-1">
            {latest ? (
              <Button
                size="sm"
                title={`Mở khám L${latest.visit_number}${latest.exam_date ? ` · ${formatDate(latest.exam_date)}` : ''}`}
                onPress={() =>
                  router.push({
                    pathname: '/doctor/exams/consultation',
                    params: { examId: String(latest.exam_id) },
                  })
                }
              />
            ) : (
              <Button
                size="sm"
                title="Khám mới"
                onPress={() =>
                  router.push({
                    pathname: '/doctor/exams',
                    params: { recordId: String(current.record_id) },
                  })
                }
              />
            )}
            <Button
              size="sm"
              variant="soft"
              title="Hồ sơ & Tự khai"
              onPress={() =>
                router.push({
                  pathname: '/doctor/records/[id]',
                  params: { id: String(current.record_id) },
                })
              }
            />
          </View>
        </Card>
      ) : null}

      {/* Accordion Hành chính & BHYT */}
      {infoRows.length > 0 ? (
        <Card padding="none" className="overflow-hidden">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showProfile }}
            onPress={() => setShowProfile((v) => !v)}
            className="flex-row items-center justify-between px-4 py-3 active:bg-bg"
          >
            <View className="flex-row items-center gap-2">
              <Icon as={CreditCard} size={17} color="primary" />
              <Text variant="label" weight="semibold">
                Thông tin hành chính & BHYT
              </Text>
            </View>
            <Icon as={showProfile ? ChevronUp : ChevronDown} size={18} color="muted" />
          </Pressable>
          {showProfile ? (
            <View className="border-t border-border px-4 py-1">
              {infoRows.map(([label, value], index) => (
                <View key={label}>
                  {index > 0 && <Divider />}
                  <InfoRow
                    label={label}
                    value={value}
                    layout={label === 'Địa chỉ' || label === 'Người nhà' ? 'stacked' : 'inline'}
                  />
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}
    </View>
  );

  return (
    <Screen
      scroll={false}
      safeTop={false}
      header={
        <View className="relative overflow-hidden">
          <View pointerEvents="none" className="absolute inset-0">
            <Svg width="100%" height="100%" viewBox="0 0 400 100" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="patientStickyGrad" x1="0" y1="0" x2="1" y2="0.4">
                  <Stop offset="0" stopColor="#064E47" />
                  <Stop offset="0.6" stopColor="#08665D" />
                  <Stop offset="1" stopColor="#128071" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="100" fill="url(#patientStickyGrad)" />
            </Svg>
          </View>
          <View
            className="flex-row items-center justify-between px-3 pb-3 roomy:px-5"
            style={{ paddingTop: Math.max(insets.top, 12) + 8 }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={back}
              className="h-[44px] w-[44px] items-center justify-center rounded-btn border border-white/25 bg-white/15 active:opacity-75"
            >
              <Icon as={ChevronLeft} size={22} color="on-primary" />
            </Pressable>
            <View className="min-w-0 flex-1 flex-row items-center justify-center gap-1.5 px-2">
              <Icon as={UserRound} size={17} color="on-primary" />
              <Text
                variant="h2"
                numberOfLines={1}
                accessibilityRole="header"
                className="text-center text-on-primary"
              >
                {patientName}
              </Text>
            </View>
            {canCreate ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tạo bệnh án"
                onPress={() =>
                  router.push({ pathname: '/doctor/records/new', params: { patientId: id } })
                }
                className="h-[44px] w-[44px] items-center justify-center rounded-btn border border-white/25 bg-white/15 active:opacity-75"
              >
                <Icon as={Plus} size={20} color="on-primary" />
              </Pressable>
            ) : (
              <View className="h-[44px] w-[44px]" />
            )}
          </View>
        </View>
      }
    >
      <StatusBar style="light" />
      <RecordList
        patientId={patientIdNum}
        group="doctor"
        header={historyHeader}
        toolbarAction={
          canCreate ? (
            <Button
              title="Thêm BA"
              size="sm"
              leftIcon={Plus}
              onPress={() =>
                router.push({ pathname: '/doctor/records/new', params: { patientId: id } })
              }
            />
          ) : undefined
        }
      />
    </Screen>
  );
}
