import { ArrowLeft, Building2, Save, Stethoscope, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import { FormField, SelectField, SwitchField, TextField } from '@/shared/form';
import {
  Button,
  Card,
  ConfirmDialog,
  Divider,
  ErrorState,
  Icon,
  Spinner,
  Text,
  WebPageHeader,
  WebStickyActionBar,
} from '@/shared/ui';

import { facilityLabels, type Facility, type FacilityKind } from '../../api/management-api';
import type { facilitySchema } from '../../schemas';
import type { Branch } from '../../types';

export type FacilityFormValues = z.input<ReturnType<typeof facilitySchema>>;

export type FacilityDetailWebViewProps = {
  kind: FacilityKind;
  row?: Facility;
  isNew: boolean;
  control: Control<FacilityFormValues>;
  branches: readonly Branch[];
  isDirty: boolean;
  busy: boolean;
  savePending: boolean;
  removePending: boolean;
  confirmDelete: boolean;
  onOpenDelete: () => void;
  onCloseDelete: () => void;
  onConfirmDelete: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateFacilities: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Tạo/Sửa Chi nhánh hoặc Phòng khám trên Desktop Web: form 2 cột + WebStickyActionBar. */
export function FacilityDetailWebView({
  kind,
  row,
  isNew,
  control,
  branches,
  isDirty,
  busy,
  savePending,
  removePending,
  confirmDelete,
  onOpenDelete,
  onCloseDelete,
  onConfirmDelete,
  onBack,
  onNavigateHome,
  onNavigateFacilities,
  onSubmit,
  confirmDialog,
}: FacilityDetailWebViewProps) {
  const label = facilityLabels[kind];
  const title = isNew ? `Thêm ${label.toLowerCase()}` : `Chỉnh sửa: ${row?.name ?? label}`;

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
              { label: 'Cơ sở vật chất', onPress: onNavigateFacilities },
              { label: isNew ? `Thêm ${label.toLowerCase()}` : (row?.name ?? label) },
            ]}
            title={title}
            subtitle={
              kind === 'branches'
                ? 'Khai báo thông tin chi nhánh, địa chỉ, số điện thoại liên hệ và trạng thái hoạt động.'
                : 'Khai báo tên phòng khám và chi nhánh trực thuộc.'
            }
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

          <Card padding="lg" className="gap-5">
            <View className="flex-row items-center gap-2">
              <Icon as={kind === 'branches' ? Building2 : Stethoscope} size={18} color="primary" />
              <Text variant="h3">Thông tin {label.toLowerCase()}</Text>
            </View>
            <Divider />

            {kind === 'branches' ? (
              <View className="gap-4">
                <View className="flex-row items-start gap-5">
                  <View className="min-w-0 flex-1">
                    <FormField
                      control={control}
                      name="name"
                      render={(field) => (
                        <TextField
                          label="Tên chi nhánh"
                          required
                          placeholder="VD: Phòng khám Đa khoa MayDay — Cơ sở 1"
                          {...field}
                        />
                      )}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <FormField
                      control={control}
                      name="phone"
                      render={(field) => (
                        <TextField
                          label="Điện thoại liên hệ"
                          keyboardType="phone-pad"
                          placeholder="VD: 02838123456"
                          {...field}
                        />
                      )}
                    />
                  </View>
                </View>

                <FormField
                  control={control}
                  name="address"
                  render={(field) => (
                    <TextField
                      label="Địa chỉ"
                      required
                      placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành"
                      {...field}
                    />
                  )}
                />

                <View className="rounded-input border border-border bg-bg/60 px-4 py-3">
                  <FormField
                    control={control}
                    name="is_active"
                    render={({ value, onChange }) => (
                      <SwitchField
                        label="Đang hoạt động"
                        description="Tắt nếu chi nhánh tạm ngừng tiếp nhận khám chữa bệnh."
                        value={value}
                        onChange={onChange}
                      />
                    )}
                  />
                </View>
              </View>
            ) : (
              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="name"
                    render={(field) => (
                      <TextField
                        label="Tên phòng khám"
                        required
                        placeholder="VD: Phòng khám Da liễu — Dị ứng 01"
                        {...field}
                      />
                    )}
                  />
                </View>
                <View className="min-w-0 flex-1">
                  <FormField
                    control={control}
                    name="branchId"
                    render={({ value, onChange, error: branchError }) => (
                      <SelectField
                        presentation="dialog"
                        label="Chi nhánh trực thuộc"
                        required
                        disabled={!isNew}
                        leftIcon={Building2}
                        placeholder="Chọn chi nhánh"
                        options={branches.map((b) => ({
                          value: b.id,
                          label: b.name,
                          description: b.address,
                        }))}
                        value={value}
                        onChange={onChange}
                        error={branchError}
                      />
                    )}
                  />
                </View>
              </View>
            )}
          </Card>
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={1040}
        statusText={isDirty ? 'Có thay đổi chưa lưu' : isNew ? 'Nhập thông tin để tạo mới' : 'Chưa có thay đổi'}
        statusTone={isDirty ? 'warning' : 'neutral'}
        left={
          !isNew ? (
            <Button
              title={`Xóa ${label.toLowerCase()}`}
              variant="danger-soft"
              size="sm"
              leftIcon={Trash2}
              disabled={busy}
              onPress={onOpenDelete}
            />
          ) : undefined
        }
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={busy} onPress={onBack} />
        <Button
          title={isNew ? 'Tạo mới' : 'Lưu thay đổi'}
          size="sm"
          leftIcon={Save}
          loading={savePending}
          disabled={busy}
          onPress={onSubmit}
        />
      </WebStickyActionBar>

      <ConfirmDialog
        visible={confirmDelete}
        title={`Xóa ${label.toLowerCase()}?`}
        description="Thao tác này không thể hoàn tác nếu cơ sở vẫn còn dữ liệu liên kết."
        confirmLabel="Xóa"
        destructive
        loading={removePending}
        onCancel={onCloseDelete}
        onConfirm={onConfirmDelete}
      />
      {confirmDialog}
    </View>
  );
}

export function FacilityDetailWebFallback({
  title,
  isLoading = false,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateFacilities,
}: {
  title: string;
  isLoading?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateFacilities: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[1040px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Cơ sở vật chất', onPress: onNavigateFacilities },
              { label: title },
            ]}
            title={title}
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
