import { ArrowLeft, Building2, Lock, ShieldCheck, UserPlus, UserRound } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import { getRoleGroup } from '@/core/auth';
import { GENDER_OPTIONS } from '@/shared/constants';
import { FormField, PasswordField, PhoneField, RadioGroup, SwitchField, TextField } from '@/shared/form';
import { Button, Card, Divider, Icon, Text, WebPageHeader, WebStickyActionBar } from '@/shared/ui';

import type { createUserSchema } from '../../schemas';
import type { Role } from '../../types';
import { RoleSelect } from '../RoleSelect';
import { WorkplaceFields } from '../WorkplaceFields';

export type UserCreateWebViewProps = {
  control: Control<z.input<typeof createUserSchema>>;
  roles: readonly Role[];
  needsBranch: boolean;
  branchId: number | null;
  branchError?: string;
  isDirty: boolean;
  isSubmitted: boolean;
  isPending: boolean;
  onRoleClearBranch: () => void;
  onBranchChange: (branchId: number | null) => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateUsers: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Thêm người dùng Desktop Web: chia nhóm 2 cột + WebStickyActionBar. */
export function UserCreateWebView({
  control,
  roles,
  needsBranch,
  branchId,
  branchError,
  isDirty,
  isPending,
  onRoleClearBranch,
  onBranchChange,
  onBack,
  onNavigateHome,
  onNavigateUsers,
  onSubmit,
  confirmDialog,
}: UserCreateWebViewProps) {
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
              { label: 'Thêm người dùng' },
            ]}
            title="Thêm người dùng mới"
            subtitle="Tạo tài khoản cho bệnh nhân, nhân viên y tế hoặc quản trị viên trong hệ thống."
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

          {/* Nhóm 1: Thông tin cá nhân */}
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
                      placeholder="VD: Nguyễn Văn A"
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

          {/* Nhóm 2: Thông tin tài khoản */}
          <Card padding="lg" className="gap-4">
            <View className="flex-row items-center gap-2">
              <Icon as={Lock} size={18} color="primary" />
              <Text variant="h3">Thông tin tài khoản</Text>
            </View>
            <Divider />
            <View className="flex-row gap-5">
              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="phone"
                  render={(field) => <PhoneField label="Số điện thoại" required {...field} />}
                />
              </View>
              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="password"
                  render={(field) => (
                    <PasswordField
                      label="Mật khẩu khởi tạo"
                      required
                      leftIcon={Lock}
                      placeholder="Tối thiểu 6 ký tự"
                      {...field}
                    />
                  )}
                />
              </View>
            </View>
            <FormField
              control={control}
              name="is_active"
              render={({ value, onChange }) => (
                <SwitchField
                  label="Kích hoạt tài khoản"
                  description="Cho phép người dùng đăng nhập ngay sau khi tạo"
                  value={value}
                  onChange={onChange}
                />
              )}
            />
          </Card>

          {/* Nhóm 3: Vai trò & Đơn vị công tác */}
          <Card padding="lg" className="gap-4">
            <View className="flex-row items-center gap-2">
              <Icon as={ShieldCheck} size={18} color="primary" />
              <Text variant="h3">Vai trò & Đơn vị công tác</Text>
            </View>
            <Divider />
            <View className="flex-row items-start gap-5">
              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="role_id"
                  render={({ value, onChange, error }) => (
                    <RoleSelect
                      presentation="dialog"
                      value={value}
                      onChange={(nextRoleId) => {
                        onChange(nextRoleId);
                        const role = roles.find((r) => r.id === nextRoleId);
                        if (getRoleGroup(nextRoleId, role?.role_name) !== 'staff') {
                          onRoleClearBranch();
                        }
                      }}
                      error={error}
                    />
                  )}
                />
              </View>
              <View className="min-w-0 flex-1">
                {needsBranch ? (
                  <WorkplaceFields
                    presentation="dialog"
                    value={{ branch_id: branchId }}
                    onChange={(next) => onBranchChange(next.branch_id)}
                    errors={{ branch_id: branchError }}
                  />
                ) : (
                  <View className="mt-6 flex-row items-center gap-2.5 rounded-input border border-border bg-bg px-4 py-3.5">
                    <Icon as={Building2} size={18} color="muted" />
                    <Text variant="caption" tone="muted" className="flex-1">
                      Vai trò Bệnh nhân hoặc Quản trị viên không yêu cầu phân công chi nhánh công tác.
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={1040}
        statusText={isDirty ? 'Có thông tin chưa lưu' : 'Sẵn sàng tạo tài khoản'}
        statusTone={isDirty ? 'warning' : 'neutral'}
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={isPending} onPress={onBack} />
        <Button
          title="Tạo tài khoản"
          size="sm"
          leftIcon={UserPlus}
          loading={isPending}
          onPress={onSubmit}
        />
      </WebStickyActionBar>

      {confirmDialog}
    </View>
  );
}
