import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { Camera, KeyRound, LogOut, UserRoundPen } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getRoleGroup, ROLE_GROUP_LABELS, useSession } from '@/core/auth';
import { useLogout } from '@/features/auth';
import { APP_NAME } from '@/shared/constants';
import { Avatar, Badge, Button, Card, ConfirmDialog, Divider, Icon, Screen, ScreenTitle, Text } from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

import { AvatarPickerSheet } from '../components/AvatarPickerSheet';
import { MenuItem } from '../components/MenuItem';
import { useEmployeeProfile, useUpdateAvatar } from '../hooks/useProfile';

/** Tab "Tài khoản" — dùng chung cho bệnh nhân, nhân viên y tế và admin. */
export function AccountScreen() {
  const router = useRouter();
  const auth = useSession();
  const logout = useLogout();
  const updateAvatar = useUpdateAvatar();
  const employee = useEmployeeProfile();
  const [confirming, setConfirming] = useState(false);
  const [avatarSheet, setAvatarSheet] = useState(false);
  if (auth.status !== 'signedIn') return null;

  const { user } = auth;
  const group = getRoleGroup(user.role_id, user.role_name);

  return (
    <Screen header={<ScreenTitle title="Tài khoản" />}>
      <Card padding="lg" className="flex-row items-center gap-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đổi ảnh đại diện"
          disabled={updateAvatar.isPending}
          onPress={() => setAvatarSheet(true)}
          className="relative active:opacity-80"
        >
          <Avatar uri={user.avatar_url} name={user.full_name} size="lg" />
          <View className="absolute -bottom-0.5 -right-0.5 h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-primary">
            <Icon as={Camera} size={12} color="on-primary" />
          </View>
        </Pressable>
        <View className="flex-1 gap-1">
          <Text variant="h3" numberOfLines={1}>
            {user.full_name}
          </Text>
          <Text variant="caption" tone="muted">
            {formatPhone(user.phone)}
          </Text>
          <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
            <Badge label={ROLE_GROUP_LABELS[group]} tone="primary" dot={false} />
            {group !== 'patient' && employee.data?.branch_id ? (
              <Badge label={`Chi nhánh #${employee.data.branch_id}`} tone="neutral" dot={false} />
            ) : null}
          </View>
        </View>
      </Card>

      <Text variant="label" tone="muted" className="mb-2 mt-6">
        Cài đặt tài khoản
      </Text>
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
        variant="outline"
        leftIcon={LogOut}
        fullWidth
        onPress={() => setConfirming(true)}
        className="mt-6"
      />
      <Text variant="tiny" tone="subtle" align="center" className="mt-4">
        {APP_NAME} · Phiên bản {Constants.expoConfig?.version ?? '1.0.0'}
      </Text>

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
