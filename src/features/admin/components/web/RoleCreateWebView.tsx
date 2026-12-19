import { ArrowLeft, ShieldCheck, ShieldPlus, Tag } from 'lucide-react-native';
import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import { FormField, TextField } from '@/shared/form';
import { Button, Card, Divider, Icon, Text, WebPageHeader, WebStickyActionBar } from '@/shared/ui';

import type { roleSchema } from '../../schemas';

export type RoleCreateWebViewProps = {
  control: Control<z.input<typeof roleSchema>>;
  isDirty: boolean;
  isPending: boolean;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateRbac: () => void;
  onSubmit: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Tạo Vai trò Desktop Web: form 2 cột + WebStickyActionBar. */
export function RoleCreateWebView({
  control,
  isDirty,
  isPending,
  onBack,
  onNavigateHome,
  onNavigateRbac,
  onSubmit,
  confirmDialog,
}: RoleCreateWebViewProps) {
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
              { label: 'Thêm vai trò' },
            ]}
            title="Thêm vai trò mới"
            subtitle="Khởi tạo vai trò và sau đó gán bộ quyền hạn chi tiết cho vai trò."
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
              <Icon as={ShieldCheck} size={18} color="primary" />
              <Text variant="h3">Thông tin vai trò</Text>
            </View>
            <Divider />

            <View className="flex-row gap-5">
              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="name"
                  render={({ value, onChange, onBlur, error }) => (
                    <TextField
                      label="Tên định danh"
                      required
                      leftIcon={Tag}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="VD: bac_si_da_lieu"
                      value={value}
                      onChange={onChange}
                      onBlur={onBlur}
                      error={error}
                    />
                  )}
                />
              </View>
              <View className="min-w-0 flex-1">
                <FormField
                  control={control}
                  name="display_name"
                  render={({ value, onChange, onBlur, error }) => (
                    <TextField
                      label="Tên hiển thị"
                      required
                      leftIcon={ShieldCheck}
                      placeholder="VD: Bác sĩ da liễu"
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
                  placeholder="Mô tả chi tiết phạm vi và chức năng của vai trò"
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
        statusText={isDirty ? 'Có thông tin chưa lưu' : 'Sẵn sàng tạo vai trò'}
        statusTone={isDirty ? 'warning' : 'neutral'}
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={isPending} onPress={onBack} />
        <Button
          title="Tạo vai trò"
          size="sm"
          leftIcon={ShieldPlus}
          loading={isPending}
          onPress={onSubmit}
        />
      </WebStickyActionBar>

      {confirmDialog}
    </View>
  );
}
