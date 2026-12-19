import {
  Camera,
  CircleUserRound,
  KeyRound,
  LogOut,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  UserRound,
  UserRoundPen,
} from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import type { UploadFile } from '@/core/api';
import type { SessionUser } from '@/core/auth';
import { APP_NAME, genderLabel } from '@/shared/constants';
import {
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  Icon,
  InfoGrid,
  Spinner,
  Text,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatDate, formatPhone } from '@/shared/utils';

import { useProfile } from '../../hooks/useProfile';
import { occupationLabel } from '../../types';
import { AvatarPickerWebModal } from './AvatarPickerWebModal';

export type PatientAccountWebViewProps = {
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
  onNavigateProfile: () => void;
  onEditProfile: () => void;
  onChangePassword: () => void;
  appVersion: string;
};

/**
 * Giao diện Tài khoản Bệnh nhân Desktop Web:
 * - Bố cục 2 cột: Trái là Hồ sơ, Avatar (đổi/xóa ảnh) & Tóm tắt Hành chính/BHYT/Khẩn cấp;
 * - Phải là Lối tắt hồ sơ & Bảo mật (Đổi mật khẩu, Đăng xuất). Cỡ chữ >= 15px.
 */
export function PatientAccountWebView({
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
  onNavigateProfile,
  onEditProfile,
  onChangePassword,
  appVersion,
}: PatientAccountWebViewProps) {
  const profileQuery = useProfile();
  const profile = profileQuery.data;

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1160px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Hồ sơ & Tài khoản' },
            ]}
            title="Hồ sơ & Tài khoản"
            subtitle="Quản lý thông tin hành chính, bảo hiểm y tế, liên hệ khẩn cấp, ảnh đại diện và bảo mật tài khoản."
            actions={
              <>
                <Button
                  title="Xem hồ sơ đầy đủ"
                  variant="outline"
                  size="sm"
                  leftIcon={UserRoundPen}
                  onPress={onNavigateProfile}
                />
                <Button
                  title="Sửa hồ sơ"
                  size="sm"
                  leftIcon={Pencil}
                  onPress={onEditProfile}
                />
              </>
            }
          />

          <WebDetailLayout
            asideWidth={360}
            asidePosition="right"
            main={
              <Card padding="lg" className="gap-5">
                <View className="flex-row items-center gap-2">
                  <Icon as={CircleUserRound} size={20} color="primary" />
                  <Text variant="h3">Thông tin cá nhân &amp; Ảnh đại diện</Text>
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
                        <Icon as={Phone} size={15} color="primary" />
                        <Text className="text-[15px] text-muted">
                          {formatPhone(user.phone)}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row flex-wrap items-center gap-2">
                      <View className="flex-row items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1">
                        <Icon as={UserRound} size={13} color="primary-strong" />
                        <Text className="font-sans-semibold text-[13px] text-primary-strong">
                          {roleLabel}
                        </Text>
                      </View>
                      <WebStatusPill label="Đang hoạt động" tone="success" size="md" />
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

                {profileQuery.isLoading ? (
                  <View className="items-center py-6">
                    <Spinner />
                  </View>
                ) : (
                  <InfoGrid
                    columns={2}
                    items={[
                      {
                        label: 'Giới tính',
                        value: genderLabel(profile?.gender) ?? '—',
                      },
                      {
                        label: 'Năm sinh',
                        value: profile?.year_of_birth ?? '—',
                      },
                      {
                        label: 'Nghề nghiệp',
                        value: occupationLabel(profile?.career) ?? '—',
                      },
                      {
                        label: 'Số thẻ BHYT',
                        value: profile?.health_insurance_number || '—',
                      },
                      {
                        label: 'Hạn sử dụng BHYT',
                        value: profile?.health_insurance_validate
                          ? formatDate(profile.health_insurance_validate)
                          : '—',
                      },
                      {
                        label: 'Liên hệ khẩn cấp',
                        value: profile?.next_of_kin_name
                          ? `${profile.next_of_kin_name}${
                              profile.next_of_kin_phone
                                ? ` (${formatPhone(profile.next_of_kin_phone)})`
                                : ''
                            }`
                          : '—',
                      },
                    ]}
                  />
                )}
              </Card>
            }
            aside={
              <>
                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row items-center gap-2">
                    <Icon as={UserRoundPen} size={20} color="primary" />
                    <Text variant="h3">Hồ sơ bệnh nhân</Text>
                  </View>
                  <Divider />
                  <Text className="text-[15px] leading-[22px] text-muted">
                    Xem hoặc cập nhật đầy đủ địa chỉ, bảo hiểm y tế và thông tin người thân liên hệ khi cần thiết.
                  </Text>
                  <Button
                    title="Xem chi tiết hồ sơ"
                    variant="soft"
                    leftIcon={UserRoundPen}
                    fullWidth
                    onPress={onNavigateProfile}
                  />
                  <Button
                    title="Chỉnh sửa hồ sơ"
                    variant="outline"
                    leftIcon={Pencil}
                    fullWidth
                    onPress={onEditProfile}
                  />
                </Card>

                <Card padding="lg" className="gap-3.5">
                  <View className="flex-row items-center gap-2">
                    <Icon as={ShieldCheck} size={20} color="primary" />
                    <Text variant="h3">Bảo mật &amp; Phiên đăng nhập</Text>
                  </View>
                  <Divider />
                  <Text className="text-[15px] leading-[22px] text-muted">
                    Nên đổi mật khẩu định kỳ để bảo vệ thông tin bệnh án cá nhân của bạn.
                  </Text>
                  <Button
                    title="Đổi mật khẩu"
                    variant="outline"
                    leftIcon={KeyRound}
                    fullWidth
                    onPress={onChangePassword}
                  />
                  <Divider />
                  <Button
                    title="Đăng xuất"
                    variant="danger-soft"
                    leftIcon={LogOut}
                    fullWidth
                    onPress={onOpenLogout}
                  />
                </Card>

                <Card padding="md" className="gap-1 bg-surface-2/60">
                  <Text weight="semibold" className="text-[15px]">
                    {APP_NAME} · Cổng Bệnh nhân
                  </Text>
                  <Text className="text-[13.5px] text-muted">Phiên bản {appVersion}</Text>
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
