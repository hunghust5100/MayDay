import {
  Camera,
  CircleUserRound,
  KeyRound,
  LogOut,
  Phone,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import type { UploadFile } from '@/core/api';
import type { SessionUser } from '@/core/auth';
import { APP_NAME } from '@/shared/constants';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  Icon,
  InfoGrid,
  Text,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatPhone } from '@/shared/utils';

import { AvatarPickerWebModal } from './AvatarPickerWebModal';

export type AdminAccountWebViewProps = {
  user: SessionUser;
  roleLabel: string;
  avatarPending: boolean;
  logoutPending: boolean;
  confirmingLogout: boolean;
  onOpenLogout: () => void;
  onCloseLogout: () => void;
  onConfirmLogout: () => void;
  avatarModalOpen: boolean;
  onOpenAvatarModal: () => void;
  onCloseAvatarModal: () => void;
  onSelectAvatar: (file: UploadFile | null) => void;
  onNavigateHome: () => void;
  onChangePassword: () => void;
  appVersion: string;
};

/**
 * Giao diện Tài khoản Admin Desktop Web:
 * - Bố cục 2 cột: Trái là Hồ sơ & Avatar (đổi/xóa ảnh); Phải là Bảo mật (Đổi mật khẩu & Đăng xuất).
 * - Không hiển thị Vị trí công tác đối với Admin.
 */
export function AdminAccountWebView({
  user,
  roleLabel,
  avatarPending,
  logoutPending,
  confirmingLogout,
  onOpenLogout,
  onCloseLogout,
  onConfirmLogout,
  avatarModalOpen,
  onOpenAvatarModal,
  onCloseAvatarModal,
  onSelectAvatar,
  onNavigateHome,
  onChangePassword,
  appVersion,
}: AdminAccountWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1120px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Tài khoản' },
            ]}
            title="Tài khoản quản trị"
            subtitle="Quản lý thông tin hồ sơ cá nhân, ảnh đại diện và thiết lập bảo mật đăng nhập."
          />

          <WebDetailLayout
            asideWidth={380}
            asidePosition="right"
            main={
              <Card padding="lg" className="gap-5">
                <View className="flex-row items-center gap-2">
                  <Icon as={CircleUserRound} size={18} color="primary" />
                  <Text variant="h3">Hồ sơ & Ảnh đại diện</Text>
                </View>

                <Divider />

                <View className="flex-row flex-wrap items-center gap-5 rounded-card border border-border bg-bg/60 p-5">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Đổi ảnh đại diện"
                    disabled={avatarPending}
                    onPress={onOpenAvatarModal}
                    className="relative shrink-0 active:opacity-80"
                  >
                    <Avatar uri={user.avatar_url} name={user.full_name} size="xl" />
                    <View className="absolute -bottom-0.5 -right-0.5 h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-primary">
                      <Icon as={Camera} size={14} color="on-primary" />
                    </View>
                  </Pressable>

                  <View className="min-w-0 flex-1 gap-2">
                    <View className="gap-0.5">
                      <Text variant="h2" numberOfLines={2}>
                        {user.full_name}
                      </Text>
                      <View className="flex-row items-center gap-1.5">
                        <Icon as={Phone} size={14} color="primary" />
                        <Text variant="caption" tone="muted">
                          {formatPhone(user.phone)}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row flex-wrap items-center gap-2">
                      <View className="flex-row items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1">
                        <Icon as={UserRound} size={12} color="primary-strong" />
                        <Text className="font-sans-semibold text-xs text-primary-strong">
                          {roleLabel}
                        </Text>
                      </View>
                      <WebStatusPill label="Đang hoạt động" tone="success" />
                    </View>

                    <View className="mt-1 flex-row flex-wrap items-center gap-2">
                      <Button
                        title={avatarPending ? 'Đang cập nhật…' : 'Đổi ảnh đại diện'}
                        size="sm"
                        variant="soft"
                        leftIcon={Camera}
                        loading={avatarPending}
                        onPress={onOpenAvatarModal}
                      />
                      {user.avatar_url ? (
                        <Button
                          title="Xóa ảnh"
                          size="sm"
                          variant="outline"
                          leftIcon={Trash2}
                          disabled={avatarPending}
                          onPress={() => onSelectAvatar(null)}
                        />
                      ) : null}
                    </View>
                  </View>
                </View>

                <InfoGrid
                  columns={2}
                  items={[
                    { label: 'Họ và tên', value: user.full_name },
                    { label: 'Số điện thoại', value: formatPhone(user.phone) },
                    { label: 'Vai trò hệ thống', value: roleLabel },
                    { label: 'Trạng thái tài khoản', value: 'Đang hoạt động' },
                  ]}
                />
              </Card>
            }
            aside={
              <>
                <Card padding="lg" className="gap-4">
                  <View className="flex-row items-center gap-2">
                    <Icon as={ShieldCheck} size={18} color="primary" />
                    <Text variant="h3">Bảo mật & Phiên đăng nhập</Text>
                  </View>
                  <Divider />

                  <Text variant="caption" tone="muted" className="leading-[20px]">
                    Nên đổi mật khẩu định kỳ để đảm bảo an toàn cho tài khoản quản trị hệ thống.
                  </Text>

                  <Button
                    title="Đổi mật khẩu"
                    variant="outline"
                    size="sm"
                    leftIcon={KeyRound}
                    fullWidth
                    onPress={onChangePassword}
                  />

                  <Divider />

                  <Button
                    title="Đăng xuất"
                    variant="danger-soft"
                    size="sm"
                    leftIcon={LogOut}
                    fullWidth
                    onPress={onOpenLogout}
                  />
                </Card>

                <Card padding="md" className="gap-1.5 bg-surface-2/60">
                  <Text variant="caption" weight="semibold">
                    {APP_NAME} · Cổng Quản trị
                  </Text>
                  <Text variant="tiny" tone="muted">
                    Phiên bản {appVersion}
                  </Text>
                </Card>
              </>
            }
          />
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmingLogout}
        icon={LogOut}
        destructive
        title="Đăng xuất?"
        description="Bạn sẽ cần đăng nhập lại để tiếp tục sử dụng ứng dụng."
        confirmLabel="Đăng xuất"
        loading={logoutPending}
        onCancel={onCloseLogout}
        onConfirm={onConfirmLogout}
      />

      <AvatarPickerWebModal
        visible={avatarModalOpen}
        hasAvatar={Boolean(user.avatar_url)}
        loading={avatarPending}
        onClose={onCloseAvatarModal}
        onSelect={onSelectAvatar}
      />
    </View>
  );
}
