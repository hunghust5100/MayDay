import { ArrowLeft, KeyRound, Layers, Save } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import { FormField, TextField } from '@/shared/form';
import {
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebPageHeader,
  WebStickyActionBar,
} from '@/shared/ui';

import type { permissionSchema } from '../../schemas';
import type { Permission } from '../../types';

export type PermissionFormWebViewProps = {
  permission: Permission;
  control: Control<z.input<typeof permissionSchema>>;
  isDirty: boolean;
  isPending: boolean;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRbac: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Sửa Quyền hạn Desktop Web: form 2 cột + WebStickyActionBar. */
export function PermissionFormWebView({
  permission,
  control,
  isDirty,
  isPending,
  onBack,
  onNavigateHome,
  onNavigateRbac,
  onSubmit,
  confirmDialog,
}: PermissionFormWebViewProps) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[960px] gap-5">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Phân quyền', onPress: onNavigateRbac },
              { label: permission.name },
            ]}
            title="Chỉnh sửa quyền hạn"
            subtitle="Cập nhật nhóm quyền và mô tả hiển thị để dễ tìm kiếm trong ma trận phân quyền."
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
              <Icon as={KeyRound} size={18} color="primary" />
              <Text variant="h3">Thông tin quyền hệ thống</Text>
            </View>
            <Divider />

            <View className="flex-row items-start gap-5">
              <View className="min-w-0 flex-1 gap-1.5">
                <Text variant="caption" weight="semibold" tone="muted">
                  Mã quyền hệ thống (cố định)
                </Text>
                <View className="min-h-[48px] justify-center rounded-input border border-border bg-surface-2 px-4 py-2.5">
                  <Text variant="body" weight="semibold">
                    {permission.name}
                  </Text>
                </View>
              </View>

              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="permission_group"
                  render={({ value, onChange, onBlur, error }) => (
                    <TextField
                      label="Nhóm quyền"
                      leftIcon={Layers}
                      placeholder="VD: MEDICAL_RECORD"
                      value={value}
                      onChange={onChange}
                      onBlur={onBlur}
                      error={error}
                    />
                  )}
                />
              </View>
            </View>

            <FormField
              control={control}
              name="description"
              render={({ value, onChange, onBlur, error }) => (
                <TextField
                  label="Mô tả"
                  multiline
                  placeholder="VD: Xem và chỉnh sửa bệnh án"
                  value={value}
                  onChange={onChange}
                  onBlur={onBlur}
                  error={error}
                />
              )}
            />
          </Card>
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={960}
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

export function PermissionCreateWebView({
  onBack,
  onNavigateHome,
  onNavigateRbac,
}: {
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRbac: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[960px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Phân quyền', onPress: onNavigateRbac },
              { label: 'Quyền hệ thống' },
            ]}
            title="Quyền hệ thống"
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
          <Card padding="lg" className="py-10">
            <EmptyState
              icon={KeyRound}
              title="Danh mục quyền cố định"
              description="Quyền hệ thống được backend khai báo sẵn; quản trị viên có thể chỉnh nhóm và mô tả của từng quyền."
              actionLabel="Quay về phân quyền"
              onAction={onNavigateRbac}
            />
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}

export function PermissionEditWebFallback({
  isLoading,
  errorTitle,
  errorDescription,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateRbac,
}: {
  isLoading: boolean;
  errorTitle?: string;
  errorDescription?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRbac: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[960px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Phân quyền', onPress: onNavigateRbac },
              { label: 'Chỉnh sửa quyền' },
            ]}
            title="Chỉnh sửa quyền hạn"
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
              <ErrorState title={errorTitle} description={errorDescription} onRetry={onRetry} />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
