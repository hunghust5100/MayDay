import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  CircleUserRound,
  Hospital,
  Lock,
  LockOpen,
  MapPin,
  Pencil,
  Phone,
  Shield,
  Trash2,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { getErrorMessage } from '@/core/api';
import { getRoleGroup, useSession } from '@/core/auth';
import type { PatientProfile } from '@/features/profile';
import { genderLabel } from '@/shared/constants';
import { useLayoutMode } from '@/shared/hooks';
import { shadowStyle } from '@/shared/theme';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  Icon,
  InfoRow,
  Screen,
  Spinner,
  Text,
  toast,
} from '@/shared/ui';
import { cn, formatDate, formatDateTime, formatPhone } from '@/shared/utils';

import { AssignWorkplaceSheet } from '../components/AssignWorkplaceSheet';
import { UserDetailWebView } from '../components/web/UserDetailWebView';
import { useWorkplaceText } from '../components/WorkplaceText';
import { useRoleLabel } from '../hooks/useRbac';
import { useDeleteUser, useEditUser, useUser } from '../hooks/useUsers';
import { isPatientDetail, type Staff, type UserDetail } from '../types';

function SectionHeading({ icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <View className="mb-2.5 mt-6 flex-row items-center gap-2">
      <Icon as={icon} size={18} color="primary" />
      <Text variant="h3">{title}</Text>
    </View>
  );
}

function PatientInfo({ profile, username }: { profile: PatientProfile; username?: string }) {
  const address = [profile.hamlet_address, profile.commune_address, profile.city_address].filter(Boolean).join(', ');
  const nextOfKin =
    profile.next_of_kin_name || profile.next_of_kin_phone
      ? [profile.next_of_kin_name, profile.next_of_kin_phone ? formatPhone(profile.next_of_kin_phone) : null]
          .filter(Boolean)
          .join(' · ')
      : null;

  return (
    <>
      <SectionHeading icon={CircleUserRound} title="Thông tin cá nhân" />
      <Card className="gap-1 py-2">
        {username ? (
          <>
            <InfoRow label="Tên đăng nhập" value={username} />
            <Divider />
          </>
        ) : null}
        <InfoRow label="Giới tính" value={genderLabel(profile.gender)} />
        <Divider />
        <InfoRow label="Năm sinh" value={profile.year_of_birth} />
        <Divider />
        <InfoRow label="Dân tộc" value={profile.ethnic} />
        <Divider />
        <InfoRow label="Nghề nghiệp" value={profile.career} />
        <Divider />
        <InfoRow label="Địa chỉ" value={address || null} layout="stacked" />
        <Divider />
        <InfoRow label="Số thẻ BHYT" value={profile.health_insurance_number} />
        <Divider />
        <InfoRow
          label="Hạn thẻ BHYT"
          value={profile.health_insurance_validate ? formatDate(profile.health_insurance_validate) : null}
        />
        <Divider />
        <InfoRow label="Người nhà" value={nextOfKin} layout="stacked" />
        {profile.first_visit ? (
          <>
            <Divider />
            <InfoRow label="Khám lần đầu" value={formatDateTime(profile.first_visit)} />
          </>
        ) : null}
      </Card>
    </>
  );
}

function CorePersonInfo({ user }: { user: UserDetail }) {
  const address = [user.street_address, user.ward_commune, user.province_city].filter(Boolean).join(', ');
  return (
    <>
      <SectionHeading icon={CircleUserRound} title="Thông tin cá nhân" />
      <Card className="gap-1 py-2">
        {user.username ? (
          <>
            <InfoRow label="Tên đăng nhập" value={user.username} />
            <Divider />
          </>
        ) : null}
        <InfoRow label="Giới tính" value={genderLabel(user.gender)} />
        <Divider />
        <InfoRow label="Năm sinh" value={user.date_of_birth ?? null} />
        <Divider />
        <InfoRow label="Địa chỉ" value={address || null} layout="stacked" />
      </Card>
    </>
  );
}

function StaffInfo({
  user,
  staff,
  onAssign,
}: {
  user: UserDetail;
  staff: Staff;
  onAssign: () => void;
}) {
  const workplace = useWorkplaceText(staff.branch_id);
  const branchText = staff.branch_name || workplace?.branch;

  return (
    <>
      <SectionHeading icon={Building2} title="Vị trí công tác" />
      <Card padding="md" className="gap-4">
        <View className="flex-row items-center gap-3.5">
          <View className="h-12 w-12 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
            <Icon as={Hospital} size={22} color="primary-strong" />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="caption" tone="muted">
              Chi nhánh
            </Text>
            {branchText ? (
              <Text weight="bold">{branchText}</Text>
            ) : (
              <Text tone="muted">Chưa được phân công vị trí công tác.</Text>
            )}
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onAssign}
          className="flex-row items-center justify-center gap-2 rounded-btn bg-primary-soft px-4 py-3 active:opacity-80">
          <Icon as={MapPin} size={17} color="primary-strong" />
          <Text weight="semibold" tone="primary">
            Phân công công tác
          </Text>
          <Icon as={ArrowRight} size={16} color="primary-strong" />
        </Pressable>
      </Card>

      <CorePersonInfo user={user} />
    </>
  );
}

/** admin03 — Chi tiết người dùng + khóa/mở khóa (admin04), xóa (admin05). */
export function UserDetailScreen() {
  const router = useRouter();
  const { isDesktopWeb } = useLayoutMode();
  const insets = useSafeAreaInsets();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const auth = useSession();
  const currentUser = auth.status === 'signedIn' ? auth.user : null;
  const roleLabel = useRoleLabel();
  const { data: user, isLoading, error, refetch } = useUser(id);
  const edit = useEditUser(id);
  const remove = useDeleteUser();
  const [dialog, setDialog] = useState<'lock' | 'delete' | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);

  const isSelf =
    currentUser !== null &&
    (currentUser.user_id === id ||
      (user?.person_id != null && currentUser.person_id != null && user.person_id === currentUser.person_id));
  const locked = user?.is_active !== 1;
  const avatarUrl = user?.avatar_url || (isSelf ? currentUser?.avatar_url : null);
  const userGroup = user ? getRoleGroup(user.role_id, user.role_name) : null;
  const staffProfile: Staff | null =
    user && userGroup === 'staff'
      ? user.profile && 'branch_id' in user.profile
        ? user.profile
        : {
            user_id: user.user_id,
            person_id: user.person_id,
            full_name: user.full_name,
            gender: user.gender ?? null,
            branch_id: null,
            created_at: user.created_at,
          }
      : null;

  const toggleLock = () =>
    edit.mutate(
      { is_active: locked },
      {
        onSuccess: () => {
          setDialog(null);
          toast.success(locked ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.');
        },
      },
    );

  const deleteUser = () =>
    remove.mutate(id, {
      onSuccess: () => {
        setDialog(null);
        toast.success('Đã xóa người dùng.');
        if (router.canGoBack()) router.back();
        else router.replace('/admin/users');
      },
    });

  if (isDesktopWeb) {
    return (
      <UserDetailWebView
        user={user}
        isLoading={isLoading}
        error={error}
        onRetry={() => void refetch()}
        isSelf={isSelf}
        locked={locked}
        avatarUrl={avatarUrl}
        userGroup={userGroup}
        staffProfile={staffProfile}
        roleName={user ? roleLabel(user.role_id) : ''}
        dialog={dialog}
        onOpenDialog={setDialog}
        onCloseDialog={() => setDialog(null)}
        onConfirmLock={toggleLock}
        lockPending={edit.isPending}
        onConfirmDelete={deleteUser}
        deletePending={remove.isPending}
        assignOpen={assignOpen}
        onOpenAssign={() => setAssignOpen(true)}
        onCloseAssign={() => setAssignOpen(false)}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin/users'))}
        onNavigateHome={() => router.navigate('/admin')}
        onNavigateUsers={() => router.navigate('/admin/users')}
        onEdit={() => router.push(`/admin/users/${id}/edit`)}
      />
    );
  }

  return (
    <Screen
      padded={false}
      safeTop={false}
      header={
        <View className="relative overflow-hidden">
          <View pointerEvents="none" className="absolute inset-0">
            <Svg width="100%" height="100%" viewBox="0 0 400 100" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="userStickyHeaderGrad" x1="0" y1="0" x2="1" y2="0.4">
                  <Stop offset="0" stopColor="#064E47" />
                  <Stop offset="0.6" stopColor="#08665D" />
                  <Stop offset="1" stopColor="#128071" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="400" height="100" fill="url(#userStickyHeaderGrad)" />
            </Svg>
          </View>
          <View
            className="flex-row items-center justify-between px-3 pb-3 roomy:px-5"
            style={{ paddingTop: Math.max(insets.top, 12) + 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/users'))}
              className="h-[44px] w-[44px] items-center justify-center rounded-btn border border-white/25 bg-white/15 active:opacity-75">
              <Icon as={ChevronLeft} size={22} color="on-primary" />
            </Pressable>
            <Text variant="h2" accessibilityRole="header" className="flex-1 text-center text-on-primary">
              Chi tiết người dùng
            </Text>
            {user ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Sửa"
                onPress={() => router.push(`/admin/users/${id}/edit`)}
                className="h-[44px] w-[44px] items-center justify-center rounded-btn border border-white/25 bg-white/15 active:opacity-75">
                <Icon as={Pencil} size={20} color="on-primary" />
              </Pressable>
            ) : (
              <View className="h-[44px] w-[44px]" />
            )}
          </View>
        </View>
      }>
      <StatusBar style="light" />
      <View className="relative overflow-hidden" style={{ height: 84 }}>
        <View pointerEvents="none" className="absolute inset-0">
          <Svg width="100%" height="100%" viewBox="0 0 400 110" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="userHeroGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#064E47" />
                <Stop offset="0.55" stopColor="#08665D" />
                <Stop offset="1" stopColor="#1E9B87" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="110" fill="url(#userHeroGrad)" />
            <Path d="M0,45 Q120,5 240,55 T400,35 L400,110 L0,110 Z" fill="rgba(255,255,255,0.08)" />
            <Path d="M0,70 Q110,40 230,80 T400,60 L400,110 L0,110 Z" fill="rgba(255,255,255,0.06)" />
          </Svg>
        </View>
      </View>

      <View className="-mt-16 px-3 pb-6 roomy:px-5">
        {isLoading && (
          <Card padding="lg" style={shadowStyle.raised} className="items-center py-10">
            <Spinner />
          </Card>
        )}
        {error && !user && (
          <Card padding="lg" style={shadowStyle.raised}>
            <ErrorState description={getErrorMessage(error)} onRetry={() => refetch()} />
          </Card>
        )}
        {user && (
          <>
            <Card padding="lg" className="rounded-[20px] border-0" style={shadowStyle.raised}>
              <View className="flex-row items-center gap-4">
                <View className="relative shrink-0">
                  <Avatar uri={avatarUrl} name={user.full_name} size="xl" />
                  <View
                    className={cn(
                      'absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-2 border-surface',
                      locked ? 'bg-danger' : 'bg-success',
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1 gap-1.5">
                  <Text variant="h2" numberOfLines={2}>
                    {user.full_name}
                  </Text>
                  <View className="flex-row items-center gap-1.5">
                    <Icon as={Phone} size={15} color="primary" />
                    <Text tone="muted">{formatPhone(user.phone)}</Text>
                  </View>
                  <View className="flex-row flex-wrap items-center gap-2">
                    <View className="min-h-[26px] flex-row items-center gap-1.5 rounded-xl bg-primary-soft px-2.5 py-1">
                      <Icon as={UserRound} size={13} color="primary-strong" />
                      <Text className="font-sans-semibold text-xs text-primary-strong">{roleLabel(user.role_id)}</Text>
                    </View>
                    <Badge label={locked ? 'Đã khóa' : 'Đang hoạt động'} tone={locked ? 'danger' : 'success'} />
                  </View>
                  <Text variant="caption" tone="muted">
                    Tạo ngày: {formatDate(user.created_at)}
                  </Text>
                </View>
              </View>
            </Card>

            {userGroup === 'patient' ? (
              isPatientDetail(user) ? (
                <PatientInfo profile={user.profile} username={user.username} />
              ) : (
                <CorePersonInfo user={user} />
              )
            ) : userGroup === 'admin' ? (
              <CorePersonInfo user={user} />
            ) : staffProfile ? (
              <StaffInfo
                user={user}
                staff={staffProfile}
                onAssign={() => setAssignOpen(true)}
              />
            ) : (
              <CorePersonInfo user={user} />
            )}

            {isSelf ? (
              <View className="mt-6 flex-row items-center gap-3 rounded-card border border-primary/20 bg-primary-soft/50 px-4 py-3.5">
                <Icon as={Shield} size={20} color="primary" />
                <Text variant="caption" className="flex-1 text-text">
                  Đây là tài khoản của bạn – không thể tự khóa hoặc xóa.
                </Text>
              </View>
            ) : (
              <View className="mt-6 gap-3">
                <Button
                  title={locked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                  variant="outline"
                  leftIcon={locked ? LockOpen : Lock}
                  fullWidth
                  onPress={() => setDialog('lock')}
                />
                <Button title="Xóa người dùng" variant="danger-soft" leftIcon={Trash2} fullWidth onPress={() => setDialog('delete')} />
              </View>
            )}

            <ConfirmDialog
              visible={dialog === 'lock'}
              icon={locked ? LockOpen : Lock}
              destructive={!locked}
              title={locked ? 'Mở khóa tài khoản?' : 'Khóa tài khoản?'}
              description={
                locked
                  ? `${user.full_name} sẽ đăng nhập lại được.`
                  : `${user.full_name} sẽ không đăng nhập được cho đến khi được mở khóa.`
              }
              confirmLabel={locked ? 'Mở khóa' : 'Khóa'}
              loading={edit.isPending}
              onCancel={() => setDialog(null)}
              onConfirm={toggleLock}
            />
            <ConfirmDialog
              visible={dialog === 'delete'}
              icon={Trash2}
              destructive
              title="Xóa người dùng?"
              description={`Xóa vĩnh viễn tài khoản ${user.full_name}. Các bệnh án liên quan vẫn được giữ lại.`}
              confirmLabel="Xóa"
              loading={remove.isPending}
              onCancel={() => setDialog(null)}
              onConfirm={deleteUser}
            />
            {staffProfile && (
              <AssignWorkplaceSheet
                visible={assignOpen}
                staff={staffProfile}
                onClose={() => setAssignOpen(false)}
              />
            )}
          </>
        )}
      </View>
    </Screen>
  );
}
