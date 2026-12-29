import Constants from 'expo-constants';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  Building2,
  Camera,
  CircleUserRound,
  Hospital,
  KeyRound,
  LogOut,
  Phone,
  UserRound,
  UserRoundPen,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { getRoleGroup, ROLE_GROUP_LABELS, useSession } from '@/core/auth';
import { useLogout } from '@/features/auth';
import { useBranches } from '@/features/facilities';
import { APP_NAME } from '@/shared/constants';
import { useLayoutMode, useLazyTabEnabled } from '@/shared/hooks';
import { shadowStyle } from '@/shared/theme';
import { Avatar, Badge, Button, Card, ConfirmDialog, Divider, Icon, Screen, Spinner, Text } from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

import { AvatarPickerSheet } from '../components/AvatarPickerSheet';
import { MenuItem } from '../components/MenuItem';
import { AdminAccountWebView } from '../components/web/AdminAccountWebView';
import { DoctorAccountWebView } from '../components/web/DoctorAccountWebView';
import { PatientAccountWebView } from '../components/web/PatientAccountWebView';
import { useEmployeeProfile, useUpdateAvatar } from '../hooks/useProfile';

function SectionHeading({ icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <View className="mb-2.5 mt-6 flex-row items-center gap-2">
      <Icon as={icon} size={18} color="primary" />
      <Text variant="h3">{title}</Text>
    </View>
  );
}

/** Tab "Tài khoản" — dùng chung cho bệnh nhân, nhân viên y tế và admin. */
export function AccountScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const isFocused = useIsFocused();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const auth = useSession();
  const logout = useLogout();
  const lazyEnabled = useLazyTabEnabled();
  const updateAvatar = useUpdateAvatar();
  const employee = useEmployeeProfile(lazyEnabled);
  const isSignedIn = auth.status === 'signedIn';
  const group = isSignedIn ? getRoleGroup(auth.user.role_id, auth.user.role_name) : 'patient';
  const branches = useBranches(lazyEnabled && isSignedIn && group === 'staff');
  const [confirming, setConfirming] = useState(false);
  const [avatarSheet, setAvatarSheet] = useState(false);

  if (auth.status !== 'signedIn') return null;

  const { user } = auth;

  if (isDesktopWeb && group === 'admin') {
    return (
      <AdminAccountWebView
        user={user}
        roleLabel={ROLE_GROUP_LABELS[group]}
        avatarPending={updateAvatar.isPending}
        logoutPending={logout.isPending}
        confirmingLogout={confirming}
        onOpenLogout={() => setConfirming(true)}
        onCloseLogout={() => setConfirming(false)}
        onConfirmLogout={() => logout.mutate()}
        avatarModalOpen={avatarSheet}
        onOpenAvatarModal={() => setAvatarSheet(true)}
        onCloseAvatarModal={() => setAvatarSheet(false)}
        onSelectAvatar={(file) => updateAvatar.mutate(file)}
        onNavigateHome={() => router.navigate('/admin')}
        onChangePassword={() => router.push('/change-password')}
        appVersion={Constants.expoConfig?.version ?? '1.0.0'}
      />
    );
  }

  if (isDesktopWeb && group === 'patient') {
    return (
      <PatientAccountWebView
        user={user}
        roleLabel={ROLE_GROUP_LABELS[group]}
        avatarPending={updateAvatar.isPending}
        logoutPending={logout.isPending}
        confirmingLogout={confirming}
        onOpenLogout={() => setConfirming(true)}
        onCloseLogout={() => setConfirming(false)}
        onConfirmLogout={() => logout.mutate()}
        avatarModalOpen={avatarSheet}
        onOpenAvatarModal={() => setAvatarSheet(true)}
        onCloseAvatarModal={() => setAvatarSheet(false)}
        onSelectAvatar={(file) => updateAvatar.mutate(file)}
        onNavigateHome={() => router.navigate('/patient')}
        onNavigateProfile={() => router.push('/patient/profile')}
        onEditProfile={() => router.push('/patient/profile/edit')}
        onChangePassword={() => router.push('/change-password')}
        appVersion={Constants.expoConfig?.version ?? '1.0.0'}
      />
    );
  }

  const branchId = employee.data?.branch_id;
  const branchName = branchId
    ? (branches.data?.find((b) => b.id === branchId)?.name ?? `Chi nhánh #${branchId}`)
    : null;

  if (isDesktopWeb && group === 'staff') {
    return (
      <DoctorAccountWebView
        user={user}
        roleLabel={user.role_name === 'bac_si' ? 'Bác sĩ' : ROLE_GROUP_LABELS[group]}
        branchName={branchName}
        avatarPending={updateAvatar.isPending}
        logoutPending={logout.isPending}
        confirmingLogout={confirming}
        onOpenLogout={() => setConfirming(true)}
        onCloseLogout={() => setConfirming(false)}
        onConfirmLogout={() => logout.mutate()}
        avatarModalOpen={avatarSheet}
        onOpenAvatarModal={() => setAvatarSheet(true)}
        onCloseAvatarModal={() => setAvatarSheet(false)}
        onSelectAvatar={(file) => updateAvatar.mutate(file)}
        onNavigateHome={() => router.navigate('/doctor')}
        onChangePassword={() => router.push('/change-password')}
        appVersion={Constants.expoConfig?.version ?? '1.0.0'}
      />
    );
  }

  return (
    <Screen padded={false} safeTop={false}>
      {isFocused ? <StatusBar style="light" /> : null}
      <View className="relative overflow-hidden" style={{ minHeight: 164 + insets.top }}>
        <View pointerEvents="none" className="absolute inset-0">
          <Svg width="100%" height="100%" viewBox="0 0 400 220" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="accountHeroGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#064E47" />
                <Stop offset="0.55" stopColor="#08665D" />
                <Stop offset="1" stopColor="#1E9B87" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="400" height="220" fill="url(#accountHeroGrad)" />
            <Path d="M220,0 Q290,95 400,70 L400,0 Z" fill="rgba(255,255,255,0.06)" />
            <Path d="M0,120 Q120,70 240,125 T400,105 L400,220 L0,220 Z" fill="rgba(255,255,255,0.08)" />
            <Path d="M0,155 Q110,120 230,165 T400,145 L400,220 L0,220 Z" fill="rgba(255,255,255,0.06)" />
          </Svg>
        </View>
        <View style={{ paddingTop: Math.max(insets.top, 12) + 16 }}>
          <Text variant="h2" accessibilityRole="header" className="text-center text-on-primary">
            Tài khoản
          </Text>
        </View>
      </View>

      <View className="-mt-16 px-3 pb-6 roomy:px-5">
        <Card padding="lg" className="rounded-[20px] border-0" style={shadowStyle.raised}>
          <View className="flex-row items-center gap-4">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đổi ảnh đại diện"
              disabled={updateAvatar.isPending}
              onPress={() => setAvatarSheet(true)}
              className="relative shrink-0 active:opacity-80">
              <Avatar uri={user.avatar_url} name={user.full_name} size="xl" />
              {updateAvatar.isPending && (
                <View className="absolute inset-0 items-center justify-center rounded-full bg-text/35">
                  <Spinner size="small" />
                </View>
              )}
              <View className="absolute -bottom-0.5 -right-0.5 h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-primary">
                <Icon as={Camera} size={13} color="on-primary" />
              </View>
            </Pressable>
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
                  <Text className="font-sans-semibold text-xs text-primary-strong">
                    {ROLE_GROUP_LABELS[group]}
                  </Text>
                </View>
                <Badge label="Đang hoạt động" tone="success" />
              </View>
            </View>
          </View>
        </Card>

        {group === 'staff' && branchName && (
          <>
            <SectionHeading icon={Building2} title="Vị trí công tác" />
            <Card padding="md" className="flex-row items-center gap-3.5">
              <View className="h-12 w-12 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
                <Icon as={Hospital} size={22} color="primary-strong" />
              </View>
              <View className="min-w-0 flex-1 gap-0.5">
                <Text variant="caption" tone="muted">
                  Chi nhánh
                </Text>
                <Text weight="bold">{branchName}</Text>
              </View>
            </Card>
          </>
        )}

        <SectionHeading icon={CircleUserRound} title="Cài đặt tài khoản" />
        <Card padding="none" className="px-4">
          {group === 'patient' && (
            <>
              <MenuItem
                icon={UserRoundPen}
                title="Hồ sơ cá nhân"
                description="Thông tin hành chính, BHYT, người nhà"
                onPress={() => router.push('/patient/profile')}
              />
              <Divider />
            </>
          )}
          <MenuItem
            icon={Camera}
            title="Đổi ảnh đại diện"
            description={updateAvatar.isPending ? 'Đang cập nhật…' : 'Cập nhật ảnh hiển thị của tài khoản'}
            onPress={() => setAvatarSheet(true)}
          />
          <Divider />
          <MenuItem icon={KeyRound} title="Đổi mật khẩu" onPress={() => router.push('/change-password')} />
        </Card>

        <Button
          title="Đăng xuất"
          variant="danger-soft"
          leftIcon={LogOut}
          fullWidth
          onPress={() => setConfirming(true)}
          className="mt-6"
        />
        <Text variant="tiny" tone="subtle" align="center" className="mt-4">
          {APP_NAME} · Phiên bản {Constants.expoConfig?.version ?? '1.0.0'}
        </Text>
      </View>

      <ConfirmDialog
        visible={confirming}
        icon={LogOut}
        title="Đăng xuất?"
        description="Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng ứng dụng."
        confirmLabel="Đăng xuất"
        loading={logout.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() => logout.mutate()}
      />
      <AvatarPickerSheet
        visible={avatarSheet}
        hasAvatar={Boolean(user.avatar_url)}
        loading={updateAvatar.isPending}
        onClose={() => setAvatarSheet(false)}
        onSelect={(file) => updateAvatar.mutate(file)}
      />
    </Screen>
  );
}
