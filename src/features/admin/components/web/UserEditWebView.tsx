import { ArrowLeft, Save, Shield, ShieldCheck, UserRound } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import { GENDER_OPTIONS } from '@/shared/constants';
import { FormField, RadioGroup, SwitchField, TextField } from '@/shared/form';
import {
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

import type { editUserSchema } from '../../schemas';
import type { UserDetail } from '../../types';
import { RoleSelect } from '../RoleSelect';

export type UserEditWebViewProps = {
  user: UserDetail;
  isSelf: boolean;
  control: Control<z.input<typeof editUserSchema>>;
  isDirty: boolean;
  isPending: boolean;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateUsers: () => void;
  onNavigateUserDetail: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Chỉnh sửa Người dùng Desktop Web: form 2 cột + WebStickyActionBar. */
export function UserEditWebView({
  user,
  isSelf,
  control,
  isDirty,
  isPending,
  onBack,
  onNavigateHome,
  onNavigateUsers,
  onNavigateUserDetail,
  onSubmit,
  confirmDialog,
}: UserEditWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1040px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Người dùng', onPress: onNavigateUsers },
              { label: user.full_name, onPress: onNavigateUserDetail },
              { label: 'Chỉnh sửa' },
            ]}
            title={`Chỉnh sửa: ${user.full_name}`}
            subtitle="Cập nhật thông tin cá nhân, vai trò và trạng thái hoạt động của tài khoản."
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

          <Card padding="lg" className="gap-4">
            <View className="flex-row items-center gap-2">
              <Icon as={UserRound} size={18} color="primary" />
              <Text variant="h3">Thông tin cá nhân</Text>
            </View>
            <Divider />
            <View className="flex-row gap-5">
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
            </View>
          </Card>

          <Card padding="lg" className="gap-4">
            <View className="flex-row items-center gap-2">
              <Icon as={ShieldCheck} size={18} color="primary" />
              <Text variant="h3">Vai trò & Trạng thái</Text>
            </View>
            <Divider />

            {isSelf && (
              <View className="flex-row items-center gap-3 rounded-input border border-primary/20 bg-primary-soft/50 px-4 py-3">
                <Icon as={Shield} size={18} color="primary" />
                <Text variant="caption" className="flex-1">
                  Đây là tài khoản của bạn — không thể tự thay đổi vai trò hoặc khóa tài khoản.
                </Text>
              </View>
            )}

            <View className="flex-row items-start gap-5">
              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="role_id"
                  render={({ value, onChange, error }) => (
                    <RoleSelect
                      presentation="dialog"
                      value={value}
                      onChange={onChange}
                      error={error}
                      disabled={isSelf}
                      hint={
                        isSelf
                          ? 'Không thể tự đổi vai trò của chính mình'
                          : 'Có hiệu lực từ lần thao tác kế tiếp của người dùng'
                      }
                    />
                  )}
                />
              </View>
              <View className="min-w-0 flex-1 pt-2">
                <FormField
                  control={control}
                  name="is_active"
                  render={({ value, onChange }) => (
                    <SwitchField
                      label="Cho phép đăng nhập"
                      description={
                        isSelf
                          ? 'Không thể tự khóa tài khoản của chính mình'
                          : 'Tắt để khóa tài khoản'
                      }
                      disabled={isSelf}
                      value={value}
                      onChange={onChange}
                    />
                  )}
                />
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={1040}
        statusText={isDirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi'}
        statusTone={isDirty ? 'warning' : 'neutral'}
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={isPending} onPress={onBack} />
        <Button
          title="Lưu thay đổi"
          size="sm"
          leftIcon={Save}
          loading={isPending}
          onPress={onSubmit}
        />
      </WebStickyActionBar>

      {confirmDialog}
    </View>
  );
}

export function UserEditWebFallback({
  isLoading,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateUsers,
}: {
  isLoading: boolean;
  errorMessage?: string;
  onRetry: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateUsers: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[1040px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Người dùng', onPress: onNavigateUsers },
              { label: 'Chỉnh sửa' },
            ]}
            title="Chỉnh sửa người dùng"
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
