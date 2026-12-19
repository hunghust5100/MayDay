import {
  ArrowLeft,
  Camera,
  HeartPulse,
  MapPin,
  Phone,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { Pressable, ScrollView, View } from 'react-native';

import type { UploadFile } from '@/core/api';
import { GENDER_OPTIONS } from '@/shared/constants';
import {
  DateField,
  FormField,
  NumberField,
  RadioGroup,
  SelectField,
  TextField,
} from '@/shared/form';
import {
  Avatar,
  Button,
  Card,
  Divider,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebPageHeader,
  WebStickyActionBar,
} from '@/shared/ui';

import { OCCUPATION_OPTIONS, type PatientProfile } from '../../types';
import { AvatarPickerWebModal } from './AvatarPickerWebModal';

export type ProfileEditFormValues = {
  full_name: string;
  gender: 'Nam' | 'Nu' | 'male' | 'female' | 'other' | null;
  year_of_birth: number | null;
  ethnic: string;
  career: string;
  work_place: string;
  hamlet_address: string;
  commune_address: string;
  city_address: string;
  health_insurance_number: string;
  health_insurance_validate: string | null;
  next_of_kin_name: string;
  next_of_kin_phone: string;
};

export type PatientProfileEditWebViewProps = {
  profile: PatientProfile;
  control: Control<ProfileEditFormValues>;
  isDirty: boolean;
  isSubmitting: boolean;
  avatarPending: boolean;
  avatarModalOpen: boolean;
  onOpenAvatarModal: () => void;
  onCloseAvatarModal: () => void;
  onSelectAvatar: (file: UploadFile | null) => void;
  onSubmit: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateProfile: () => void;
  confirmDialog: ReactNode;
};

/**
 * Màn Chỉnh sửa Hồ sơ cá nhân Desktop Web:
 * - Chia form lưới 2 cột (Hành chính, Địa chỉ, BHYT & Liên hệ khẩn cấp) + WebStickyActionBar.
 */
export function PatientProfileEditWebView({
  profile,
  control,
  isDirty,
  isSubmitting,
  avatarPending,
  avatarModalOpen,
  onOpenAvatarModal,
  onCloseAvatarModal,
  onSelectAvatar,
  onSubmit,
  onBack,
  onNavigateHome,
  onNavigateProfile,
  confirmDialog,
}: PatientProfileEditWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1120px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Hồ sơ cá nhân', onPress: onNavigateProfile },
              { label: 'Chỉnh sửa hồ sơ' },
            ]}
            title="Chỉnh sửa hồ sơ cá nhân"
            subtitle="Cập nhật thông tin hành chính, địa chỉ, bảo hiểm y tế và người liên hệ khẩn cấp."
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />

          {/* Ảnh đại diện */}
          <Card padding="lg" className="flex-row flex-wrap items-center gap-5">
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

            <View className="min-w-0 flex-1 gap-1.5">
              <Text variant="h3">{profile.full_name}</Text>
              <Text className="text-[15px] text-muted">
                Cập nhật ảnh đại diện giúp bác sĩ và nhân viên y tế dễ dàng nhận diện hồ sơ của bạn.
              </Text>
              <View className="mt-1 flex-row flex-wrap items-center gap-2">
                <Button
                  title={avatarPending ? 'Đang cập nhật…' : 'Đổi ảnh đại diện'}
                  size="sm"
                  variant="soft"
                  leftIcon={Camera}
                  loading={avatarPending}
                  onPress={onOpenAvatarModal}
                />
                {profile.avatar_url ? (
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
          </Card>

          {/* Thông tin cơ bản */}
          <Card padding="lg" className="gap-5">
            <View className="flex-row items-center gap-2">
              <Icon as={UserRound} size={20} color="primary" />
              <Text variant="h3">Thông tin hành chính</Text>
            </View>
            <Divider />

            <View className="gap-4">
              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="full_name"
                    render={(field) => (
                      <TextField
                        label="Họ và tên"
                        required
                        leftIcon={UserRound}
                        autoCapitalize="words"
                        {...field}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="year_of_birth"
                    render={(field) => (
                      <NumberField
                        label="Năm sinh"
                        placeholder="VD: 1990"
                        maxLength={4}
                        {...field}
                      />
                    )}
                  />
                </View>
              </View>

              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="gender"
                    render={({ value, onChange, error }) => (
                      <RadioGroup
                        label="Giới tính"
                        direction="row"
                        options={GENDER_OPTIONS}
                        value={value}
                        onChange={onChange}
                        error={error}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="ethnic"
                    render={(field) => (
                      <TextField
                        label="Dân tộc"
                        placeholder="VD: Kinh"
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
              </View>

              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="career"
                    render={({ value, onChange, error }) => (
                      <SelectField
                        presentation="dialog"
                        label="Nghề nghiệp"
                        placeholder="Chọn nghề nghiệp"
                        value={value || null}
                        onChange={(next) => onChange(next ?? '')}
                        options={[...OCCUPATION_OPTIONS]}
                        error={error}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="work_place"
                    render={(field) => (
                      <TextField
                        label="Nơi làm việc (nếu có)"
                        placeholder="VD: Công ty / Trường học..."
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
              </View>
            </View>
          </Card>

          {/* Địa chỉ */}
          <Card padding="lg" className="gap-5">
            <View className="flex-row items-center gap-2">
              <Icon as={MapPin} size={20} color="primary" />
              <Text variant="h3">Địa chỉ liên hệ</Text>
            </View>
            <Divider />

            <View className="gap-4">
              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="hamlet_address"
                    render={(field) => (
                      <TextField
                        label="Thôn / xóm / số nhà"
                        placeholder="Số nhà, đường, thôn..."
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="commune_address"
                    render={(field) => (
                      <TextField
                        label="Xã / phường"
                        placeholder="VD: Phường Bến Nghé"
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
              </View>

              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="city_address"
                    render={(field) => (
                      <TextField
                        label="Tỉnh / thành phố"
                        placeholder="VD: TP. Hồ Chí Minh"
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1" />
              </View>
            </View>
          </Card>

          {/* Bảo hiểm y tế & Liên hệ khẩn cấp */}
          <Card padding="lg" className="gap-5">
            <View className="flex-row items-center gap-2">
              <Icon as={HeartPulse} size={20} color="primary" />
              <Text variant="h3">Bảo hiểm y tế &amp; Liên hệ khẩn cấp</Text>
            </View>
            <Divider />

            <View className="gap-4">
              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="health_insurance_number"
                    render={(field) => (
                      <TextField
                        label="Số thẻ BHYT"
                        placeholder="Nhập mã thẻ bảo hiểm y tế"
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="health_insurance_validate"
                    render={(field) => (
                      <DateField
                        presentation="dialog"
                        label="Hạn sử dụng thẻ BHYT"
                        {...field}
                      />
                    )}
                  />
                </View>
              </View>

              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="next_of_kin_name"
                    render={(field) => (
                      <TextField
                        label="Họ tên người nhà / liên hệ khẩn cấp"
                        placeholder="Họ tên người thân"
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="next_of_kin_phone"
                    render={(field) => (
                      <TextField
                        label="Số điện thoại người nhà"
                        leftIcon={Phone}
                        keyboardType="phone-pad"
                        maxLength={10}
                        {...field}
                        value={field.value ?? ''}
                      />
                    )}
                  />
                </View>
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={1120}
        statusText={isDirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi mới'}
        statusTone={isDirty ? 'warning' : 'neutral'}
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={isSubmitting} onPress={onBack} />
        <Button
          title="Lưu thay đổi"
          size="sm"
          leftIcon={Save}
          loading={isSubmitting}
          onPress={onSubmit}
        />
      </WebStickyActionBar>

      <AvatarPickerWebModal
        visible={avatarModalOpen}
        hasAvatar={Boolean(profile.avatar_url)}
        loading={avatarPending}
        onClose={onCloseAvatarModal}
        onSelect={onSelectAvatar}
      />

      {confirmDialog}
    </View>
  );
}

export function PatientProfileEditWebFallback({
  isLoading,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateProfile,
}: {
  isLoading: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateProfile: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[1120px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Trang chủ', onPress: onNavigateHome },
              { label: 'Hồ sơ cá nhân', onPress: onNavigateProfile },
              { label: 'Chỉnh sửa hồ sơ' },
            ]}
            title="Chỉnh sửa hồ sơ cá nhân"
            actions={
              <Button
                title="Quay lại"
                variant="outline"
                size="sm"
                leftIcon={ArrowLeft}
                onPress={onBack}
              />
            }
          />
          <Card padding="lg" className="items-center py-12">
            {isLoading ? (
              <Spinner />
            ) : (
              <ErrorState description={errorMessage} onRetry={onRetry} />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
