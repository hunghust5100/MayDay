import { useRouter, type Href } from 'expo-router';
import {
  Activity,
  Bell,
  CalendarClock,
  ClipboardPlus,
  FlaskConical,
  Pill,
  ScanFace,
  ShieldAlert,
  Stethoscope,
  UserRoundPen,
} from 'lucide-react-native';
import { View } from 'react-native';

import { useSession } from '@/core/auth';
import { useExamsList } from '@/features/exams';
import { getPatientRecordDescription, getPatientRecordTitle, useRecords } from '@/features/medical-records';
import { INTAKE_START, usePatientIntake } from '@/features/patient-intake';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import {
  Badge,
  Button,
  Card,
  Icon,
  IconButton,
  ListItem,
  Screen,
  ScreenTitle,
  SectionHeader,
  StatusBadge,
  Text,
} from '@/shared/ui';
import { formatDate, parseApiDate, startOfDay } from '@/shared/utils';

import { ActionBanner } from '../components/ActionBanner';
import { QuickActions } from '../components/QuickActions';
import { PatientHomeWebView } from '../components/web/PatientHomeWebView';

function daysRemaining(dateStr: string | null | undefined): number | null {
  const target = parseApiDate(dateStr);
  if (!target) return null;
  return Math.round((startOfDay(target).getTime() - startOfDay(new Date()).getTime()) / 86400000);
}

/** Trang chủ bệnh nhân — lối vào các chức năng Mobile. */
export function PatientHomeScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const lazyEnabled = useLazyTabEnabled();
  const router = useRouter();
  const auth = useSession();
  const user = auth.status === 'signedIn' ? auth.user : null;
  const records = useRecords(
    {},
    user ? (user.person_id ?? user.user_id) : undefined,
    Boolean(user) && lazyEnabled,
  );
  const latest = records.items[0];
  const examsQuery = useExamsList(latest?.medical_record_id ?? 0);
  const { draft, hasResumeDraft, resetDraft } = usePatientIntake();

  const upcomingExam =
    (examsQuery.data ?? []).find((e) => {
      const days = daysRemaining(e.follow_up_date);
      return days !== null && days >= 0;
    }) ?? (examsQuery.data ?? [])[0];
  const followUpDays = daysRemaining(upcomingExam?.follow_up_date);
  const hasAdviceOrFollowUp = Boolean(
    upcomingExam?.follow_up_date || upcomingExam?.instructions || latest?.instructions,
  );

  if (isDesktopWeb) {
    return (
      <PatientHomeWebView
        user={user}
        records={records.items}
        recordsPending={records.isPending}
        recordsError={records.isError}
        onRetryRecords={() => void records.refetch()}
        latest={latest}
        upcomingExam={upcomingExam}
        followUpDays={followUpDays}
        hasAdviceOrFollowUp={hasAdviceOrFollowUp}
        hasResumeDraft={hasResumeDraft}
        draftLastRoute={draft.lastRoute}
        onResetDraft={() => void resetDraft()}
        onResumeDraft={(route) => router.push(route as Href)}
        onStartIntake={() => router.push(INTAKE_START)}
        onNavigateTriage={() => router.push('/patient/triage')}
        onNavigateFollowUp={(recordId) =>
          router.push(
            recordId
              ? ({
                  pathname: '/patient/follow-up' as '/patient/follow-up',
                  params: { recordId: String(recordId) },
                } as Href)
              : ('/patient/follow-up' as Href),
          )
        }
        onNavigatePreVisit={(recordId) =>
          router.push({
            pathname: '/patient/intake/pre-visit' as '/patient/intake/pre-visit',
            params: { recordId: String(recordId) },
          } as Href)
        }
        onNavigateRecords={() => router.push('/patient/records')}
        onOpenRecord={(recordId) => router.push(`/patient/records/${recordId}`)}
        onNavigateUas7={() => router.push('/patient/uas7')}
        onNavigateAas7={() => router.push('/patient/aas7' as Href)}
        onNavigateLesions={() => router.push('/patient/lesions')}
        onNavigatePrescriptions={() => router.push('/patient/prescriptions')}
        onNavigateLabs={() => router.push('/patient/labs')}
        onNavigateNotifications={() => router.push('/patient/notifications')}
      />
    );
  }

  return (
    <Screen
      header={
        <ScreenTitle
          title={user?.display_name ? `Xin chào, ${user.display_name}` : 'Trang chủ'}
          right={
            <IconButton
              icon={Bell}
              accessibilityLabel="Thông báo"
              onPress={() => router.push('/patient/notifications')}
            />
          }
        />
      }
    >
      <View className="gap-4 pb-4 lg:flex-row lg:items-start lg:gap-6">
        <View className="min-w-0 gap-4 lg:flex-1">
          {hasResumeDraft && draft.lastRoute && (
            <Card padding="lg" className="gap-3 border-primary bg-primary-soft/55">
              <View className="flex-row items-center justify-between gap-2">
                <Text variant="h3" tone="primary" className="min-w-0 flex-1">
                  Tiếp tục khai báo bệnh án dở
                </Text>
                <View className="shrink-0">
                  <Badge label="Đã tự lưu" tone="primary" />
                </View>
              </View>
              <Text variant="caption" tone="muted" className="text-[14px]">
                Bạn có bản khai báo đang thực hiện chưa gửi. Bấm tiếp tục để điền tiếp từ bước đang dừng.
              </Text>
              <View className="flex-row gap-2">
                <Button
                  title="Tiếp tục khai báo"
                  size="sm"
                  className="flex-1"
                  onPress={() => router.push(draft.lastRoute as Href)}
                />
                <Button
                  title="Bỏ bản nháp"
                  size="sm"
                  variant="ghost"
                  onPress={() => void resetDraft()}
                />
              </View>
            </Card>
          )}

          {hasAdviceOrFollowUp && latest && (
            <Card padding="lg" className="gap-3 border-primary/40">
              <View className="flex-row items-center justify-between gap-2">
                <View className="min-w-0 flex-1 flex-row items-center gap-2">
                  <Icon as={CalendarClock} size={18} color="primary" />
                  <Text variant="h3" className="min-w-0 flex-1">
                    Lịch tái khám &amp; Dặn dò
                  </Text>
                </View>
                {followUpDays !== null && followUpDays >= 0 && (
                  <View className="shrink-0">
                    <Badge
                      label={followUpDays === 0 ? 'Hôm nay' : `Còn ${followUpDays} ngày`}
                      tone={followUpDays <= 3 ? 'warning' : 'primary'}
                    />
                  </View>
                )}
              </View>
              {upcomingExam?.follow_up_date ? (
                <Text weight="semibold" tone="primary" className="text-[15px]">
                  Hẹn tái khám: {formatDate(upcomingExam.follow_up_date)}
                  {upcomingExam.clinic?.clinic_name ? ` · ${upcomingExam.clinic.clinic_name}` : ''}
                </Text>
              ) : null}
              {(upcomingExam?.instructions || latest.instructions) ? (
                <Text variant="caption" tone="muted" numberOfLines={2} className="text-[14px]">
                  Dặn dò: {upcomingExam?.instructions || latest.instructions}
                </Text>
              ) : null}
              <View className="flex-row gap-2">
                <Button
                  title="Xem dặn dò"
                  size="sm"
                  variant="soft"
                  className="flex-1"
                  onPress={() =>
                    router.push({
                      pathname: '/patient/follow-up' as '/patient/follow-up',
                      params: { recordId: String(latest.medical_record_id) },
                    } as Href)
                  }
                />
                {followUpDays !== null && followUpDays >= 0 && followUpDays <= 3 && (
                  <Button
                    title="Khai báo B.9–B.10"
                    size="sm"
                    className="flex-1"
                    onPress={() =>
                      router.push({
                        pathname: '/patient/intake/pre-visit' as '/patient/intake/pre-visit',
                        params: { recordId: String(latest.medical_record_id) },
                      } as Href)
                    }
                  />
                )}
              </View>
            </Card>
          )}

          {latest && (
            <ActionBanner
              icon={Activity}
              title="Nhật ký UAS7"
              description="Theo dõi mức độ ngứa và nốt sẩn trong 7 ngày."
              actionLabel="Mở nhật ký"
              onPress={() => router.push('/patient/uas7')}
            />
          )}

          <View>
            <SectionHeader
              title="Bệnh án gần nhất"
              actionLabel="Xem tất cả"
              onAction={() => router.push('/patient/records')}
              className="mb-2 mt-0"
            />
            <Card padding="none" className="px-3">
              {latest ? (
                <ListItem
                  title={getPatientRecordTitle(latest)}
                  description={getPatientRecordDescription(latest)}
                  trailing={<StatusBadge status={latest.status} />}
                  onPress={() => router.push(`/patient/records/${latest.medical_record_id}`)}
                  chevron={false}
                />
              ) : (
                <Text tone="muted" className="py-3">
                  {records.isPending
                    ? 'Đang tải…'
                    : records.isError
                      ? 'Chưa tải được bệnh án.'
                      : 'Bạn chưa có bệnh án.'}
                </Text>
              )}
            </Card>
          </View>
        </View>

        <View className="min-w-0 lg:flex-1">
          <SectionHeader title="Truy cập nhanh" className="mb-2 mt-0" />
          <QuickActions
            actions={[
              {
                label: 'Sàng lọc cấp cứu',
                icon: ShieldAlert,
                onPress: () => router.push('/patient/triage'),
              },
              {
                label: 'Khai báo bệnh án',
                icon: ClipboardPlus,
                onPress: () => router.push(INTAKE_START),
              },
              {
                label: 'Dặn dò & Tái khám',
                icon: Stethoscope,
                onPress: () => router.push('/patient/follow-up' as Href),
              },
              {
                label: 'Nhật ký AAS7',
                icon: Activity,
                onPress: () => router.push('/patient/aas7' as Href),
              },
              {
                label: 'Ghi nhận tổn thương',
                icon: ScanFace,
                onPress: () => router.push('/patient/lesions'),
              },
              { label: 'Đơn thuốc', icon: Pill, onPress: () => router.push('/patient/prescriptions') },
              { label: 'Xét nghiệm', icon: FlaskConical, onPress: () => router.push('/patient/labs') },
              { label: 'Hồ sơ cá nhân', icon: UserRoundPen, onPress: () => router.push('/patient/profile') },
            ]}
          />
        </View>
      </View>
    </Screen>
  );
}
