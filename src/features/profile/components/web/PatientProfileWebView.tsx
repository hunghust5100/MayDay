import {
  ArrowLeft,
  Camera,
  HeartPulse,
  KeyRound,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { Pressable, ScrollView, View } from 'react-native';

import type { UploadFile } from '@/core/api';
import { genderLabel } from '@/shared/constants';
import {
  Avatar,
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  InfoGrid,
  Skeleton,
  Text,
  WebDetailLayout,
  WebPageHeader,
  WebStatusPill,
} from '@/shared/ui';
import { formatDate, formatDateTime, formatPhone } from '@/shared/utils';

import { occupationLabel, type PatientProfile } from '../../types';
import { AvatarPickerWebModal } from './AvatarPickerWebModal';

export type PatientProfileWebViewProps = {
  profile?: PatientProfile;
  isLoading: boolean;
  error: unknown;
  avatarPending: boolean;
  avatarModalOpen: boolean;
  onOpenAvatarModal: () => void;
  onCloseAvatarModal: () => void;
  onSelectAvatar: (file: UploadFile | null) => void;
  onRetry: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateAccount: () => void;
  onEditProfile: () => void;
  onChangePassword: () => void;
};

/**
 * Hồ sơ cá nhân Bệnh nhân Desktop Web:
 * - Bố cục 2 cột: Trái gồm Hành chính, Địa chỉ, BHYT & Liên hệ khẩn cấp;
 * - Phải gồm Avatar (đổi/xóa ảnh), mốc thời gian và nút Sửa hồ sơ / Đổi mật khẩu.
 * - Cỡ chữ thân bài >= 15px dễ đọc cho người lớn tuổi.
 */
export function PatientProfileWebView({
  profile,
  isLoading,
  error,
  avatarPending,
  avatarModalOpen,
  onOpenAvatarModal,
  onCloseAvatarModal,
  onSelectAvatar,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateAccount,
  onEditProfile,
  onChangePassword,
}: PatientProfileWebViewProps) {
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
              { label: 'Hồ sơ & Tài khoản', onPress: onNavigateAccount },
              { label: 'Hồ sơ cá nhân' },
            ]}
            title="Hồ sơ cá nhân"
            subtitle="Thông tin hành chính, địa chỉ liên hệ, bảo hiểm y tế và người liên hệ khẩn cấp."
            actions={
              <>
                <Button
                  title="Quay lại"
                  variant="outline"
                  size="sm"
                  leftIcon={ArrowLeft}
                  onPress={onBack}
                />
                {profile ? (
                  <Button
                    title="Sửa hồ sơ"
                    size="sm"
                    leftIcon={Pencil}
                    onPress={onEditProfile}
                  />
                ) : null}
              </>
            }
          />

          {isLoading && !profile ? (
            <View className="gap-4">
              <Skeleton height={130} />
              <Skeleton height={260} />
            </View>
          ) : error && !profile ? (
            <Card padding="lg">
              <ErrorState onRetry={onRetry} />
            </Card>
          ) : profile ? (
            <WebDetailLayout
              asideWidth={340}
              asidePosition="right"
              main={
                <>
                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center gap-2">
                      <Icon as={UserRound} size={20} color="primary" />
                      <Text variant="h3">Thông tin hành chính</Text>
                    </View>
                    <Divider />
                    <InfoGrid
                      columns={2}
                      items={[
                        { label: 'Họ và tên', value: profile.full_name },
                        { label: 'Số điện thoại', value: formatPhone(profile.phone) },
                        { label: 'Giới tính', value: genderLabel(profile.gender) },
                        { label: 'Năm sinh', value: profile.year_of_birth },
                        { label: 'Dân tộc', value: profile.ethnic },
                        { label: 'Nghề nghiệp', value: occupationLabel(profile.career) },
                        ...(profile.work_place
                          ? [{ label: 'Nơi làm việc', value: profile.work_place }]
                          : []),
                      ]}
                    />
                  </Card>

                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center gap-2">
                      <Icon as={MapPin} size={20} color="primary" />
                      <Text variant="h3">Địa chỉ liên hệ</Text>
                    </View>
                    <Divider />
                    <InfoGrid
                      columns={2}
                      items={[
                        { label: 'Thôn / xóm / số nhà', value: profile.hamlet_address },
                        { label: 'Xã / phường', value: profile.commune_address },
                        { label: 'Tỉnh / thành phố', value: profile.city_address },
                      ]}
                    />
                  </Card>

                  <Card padding="lg" className="gap-4">
                    <View className="flex-row items-center gap-2">
                      <Icon as={HeartPulse} size={20} color="primary" />
                      <Text variant="h3">Bảo hiểm y tế &amp; Liên hệ khẩn cấp</Text>
                    </View>
                    <Divider />
                    <InfoGrid
                      columns={2}
                      items={[
                        { label: 'Số thẻ BHYT', value: profile.health_insurance_number },
                        {
                          label: 'Hạn sử dụng thẻ BHYT',
                          value:
                            profile.health_insurance_validate &&
                            formatDate(profile.health_insurance_validate),
                        },
                        { label: 'Họ tên người nhà / khẩn cấp', value: profile.next_of_kin_name },
                        {
                          label: 'Số điện thoại khẩn cấp',
                          value:
                            profile.next_of_kin_phone && formatPhone(profile.next_of_kin_phone),
                        },
                      ]}
                    />
                  </Card>
                </>
              }
              aside={
                <>
                  <Card padding="lg" className="items-center gap-3.5">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Đổi ảnh đại diện"
                      disabled={avatarPending}
                      onPress={onOpenAvatarModal}
                      className="relative active:opacity-80"
                    >
                      <Avatar uri={profile.avatar_url} name={profile.full_name} size="xl" />
                      <View className="absolute -bottom-0.5 -right-0.5 h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-primary">
                        <Icon as={Camera} size={14} color="on-primary" />
                      </View>
                    </Pressable>

                    <View className="items-center gap-1">
                      <Text variant="h2" align="center">
                        {profile.full_name}
                      </Text>
                      <View className="flex-row items-center gap-1.5">
                        <Icon as={Phone} size={14} color="muted" />
                        <Text className="text-[15px] text-muted">
                          {formatPhone(profile.phone)}
                        </Text>
                      </View>
                    </View>

                    <WebStatusPill label="Hồ sơ bệnh nhân" tone="primary" size="md" />

                    <View className="w-full gap-2 pt-2">
                      <Button
                        title={avatarPending ? 'Đang cập nhật…' : 'Đổi ảnh đại diện'}
                        variant="soft"
                        size="sm"
                        leftIcon={Camera}
                        loading={avatarPending}
                        fullWidth
                        onPress={onOpenAvatarModal}
                      />
                      {profile.avatar_url ? (
                        <Button
                          title="Xóa ảnh đại diện"
                          variant="outline"
                          size="sm"
                          leftIcon={Trash2}
                          disabled={avatarPending}
                          fullWidth
                          onPress={() => onSelectAvatar(null)}
                        />
                      ) : null}
                    </View>
                  </Card>

                  <Card padding="lg" className="gap-3">
                    <View className="flex-row items-center gap-2">
                      <Icon as={ShieldCheck} size={18} color="primary" />
                      <Text variant="h3">Thao tác nhanh</Text>
                    </View>
                    <Divider />
                    <Button
                      title="Chỉnh sửa hồ sơ"
                      leftIcon={Pencil}
                      fullWidth
                      onPress={onEditProfile}
                    />
                    <Button
                      title="Đổi mật khẩu"
                      variant="outline"
                      leftIcon={KeyRound}
                      fullWidth
                      onPress={onChangePassword}
                    />
                    <Divider />
                    <View className="gap-1">
                      {profile.first_visit ? (
                        <Text className="text-[14.5px] text-muted">
                          Khám lần đầu: {formatDateTime(profile.first_visit)}
                        </Text>
                      ) : null}
                      <Text className="text-[14.5px] text-muted">
                        Ngày tạo tài khoản: {formatDate(profile.created_at)}
                      </Text>
                    </View>
                  </Card>
                </>
              }
            />
          ) : null}
        </View>
      </ScrollView>

      <AvatarPickerWebModal
        visible={avatarModalOpen}
        hasAvatar={Boolean(profile?.avatar_url)}
        loading={avatarPending}
        onClose={onCloseAvatarModal}
        onSelect={onSelectAvatar}
      />
    </View>
  );
}
