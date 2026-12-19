import { ArrowLeft, FileText, Save, ToggleRight } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { FormField, SwitchField, TextField, useZodForm } from '@/shared/form';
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

import { createTemplateSchema, updateTemplateSchema } from '../../schemas';
import type { TemplateSummary } from '../../types';
import type { TemplateFormValues } from '../TemplateForm';

export type TemplateFormWebViewProps = {
  mode: 'create' | 'edit';
  initial?: TemplateSummary;
  loading: boolean;
  errorMessage?: string;
  duplicateCode?: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (values: TemplateFormValues) => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTemplates: () => void;
  onNavigateDetail?: () => void;
  confirmDialog: ReactNode;
};

/** Giao diện Tạo/Sửa thông tin Mẫu phiếu khám Desktop Web: form 2 cột + WebStickyActionBar. */
export function TemplateFormWebView({
  mode,
  initial,
  loading,
  errorMessage,
  duplicateCode,
  onDirtyChange,
  onSubmit,
  onBack,
  onNavigateHome,
  onNavigateTemplates,
  onNavigateDetail,
  confirmDialog,
}: TemplateFormWebViewProps) {
  const form = useZodForm(initial ? updateTemplateSchema : createTemplateSchema, {
    defaultValues: {
      code_template: initial?.code_template ?? '',
      name: initial?.name ?? '',
      description: initial?.description ?? '',
      version: initial?.version ?? '1.0',
      is_active: initial?.is_active ?? 1,
    },
  });

  useEffect(() => {
    onDirtyChange(form.formState.isDirty);
  }, [form.formState.isDirty, onDirtyChange]);

  const submit = form.handleSubmit((values) => {
    if (!loading) onSubmit(values);
  });

  const isDirty = form.formState.isDirty;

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
            breadcrumbs={
              mode === 'edit' && initial
                ? [
                    { label: 'Tổng quan', onPress: onNavigateHome },
                    { label: 'Mẫu phiếu khám', onPress: onNavigateTemplates },
                    { label: initial.name, onPress: onNavigateDetail },
                    { label: 'Sửa thông tin' },
                  ]
                : [
                    { label: 'Tổng quan', onPress: onNavigateHome },
                    { label: 'Mẫu phiếu khám', onPress: onNavigateTemplates },
                    { label: 'Tạo mẫu phiếu' },
                  ]
            }
            title={mode === 'create' ? 'Tạo mẫu phiếu khám' : `Sửa: ${initial?.name ?? 'Mẫu phiếu'}`}
            subtitle="Thiết lập thông tin chung, phiên bản và trạng thái áp dụng của mẫu phiếu khám."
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
              <Icon as={FileText} size={18} color="primary" />
              <Text variant="h3">Thông tin mẫu phiếu</Text>
            </View>
            <Divider />

            <View className="gap-4">
              <View className="flex-row items-start gap-5">
                <View className="min-w-0 flex-1">
                  <FormField
                    control={form.control}
                    name="code_template"
                    render={(field) => (
                      <TextField
                        {...field}
                        error={
                          field.error ??
                          (duplicateCode ? 'Mã mẫu đã tồn tại. Hãy chọn mã khác.' : undefined)
                        }
                        label="Mã mẫu phiếu"
                        required
                        maxLength={255}
                        disabled={Boolean(initial) || loading}
                        placeholder="VD: TMPL_URT_CHRONIC"
                        autoCapitalize="characters"
                        autoCorrect={false}
                        hint={initial ? 'Không thể thay đổi mã mẫu sau khi tạo' : 'Chữ in hoa, số và dấu gạch dưới'}
                      />
                    )}
                  />
                </View>

                <View className="w-[240px] shrink-0">
                  <FormField
                    control={form.control}
                    name="version"
                    render={(field) => (
                      <TextField
                        {...field}
                        label="Phiên bản"
                        required
                        disabled={loading}
                        placeholder="1.0"
                        autoCapitalize="none"
                      />
                    )}
                  />
                </View>
              </View>

              <FormField
                control={form.control}
                name="name"
                render={(field) => (
                  <TextField
                    {...field}
                    label="Tên mẫu phiếu"
                    required
                    disabled={loading}
                    placeholder="VD: Phiếu khám mề đay mạn tính"
                  />
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={(field) => (
                  <TextField
                    {...field}
                    label="Mô tả"
                    multiline
                    disabled={loading}
                    placeholder="Đối tượng và mục đích sử dụng"
                  />
                )}
              />
            </View>
          </Card>

          <Card padding="lg" className="gap-4">
            <View className="flex-row items-center gap-2">
              <Icon as={ToggleRight} size={18} color="primary" />
              <Text variant="h3">Trạng thái áp dụng</Text>
            </View>
            <Divider />
            <View className="rounded-input border border-border bg-bg/60 px-4 py-3">
              <FormField
                control={form.control}
                name="is_active"
                render={({ value, onChange }) => (
                  <SwitchField
                    value={value === 1}
                    onChange={(checked) => onChange(checked ? 1 : 0)}
                    disabled={loading}
                    label="Đang hoạt động"
                    description="Cho phép chọn mẫu này khi tạo hồ sơ bệnh án mới."
                  />
                )}
              />
            </View>
          </Card>

          {errorMessage ? (
            <View className="rounded-card border border-danger/30 bg-danger-soft/50 px-4 py-3">
              <Text tone="danger" accessibilityRole="alert">
                {errorMessage}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <WebStickyActionBar
        mode="static"
        maxWidth={1040}
        statusText={
          isDirty
            ? 'Có thay đổi chưa lưu'
            : mode === 'create'
              ? 'Nhập thông tin mẫu phiếu mới'
              : 'Chưa có thay đổi'
        }
        statusTone={isDirty ? 'warning' : 'neutral'}
      >
        <Button title="Hủy" variant="outline" size="sm" disabled={loading} onPress={onBack} />
        <Button
          title={initial ? 'Lưu thay đổi' : 'Tạo mẫu phiếu'}
          size="sm"
          leftIcon={Save}
          loading={loading}
          onPress={() => void submit()}
        />
      </WebStickyActionBar>

      {confirmDialog}
    </View>
  );
}

export function TemplateFormWebFallback({
  title,
  isLoading = false,
  errorMessage,
  onRetry,
  onBack,
  onNavigateHome,
  onNavigateTemplates,
}: {
  title: string;
  isLoading?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onBack: () => void;
  onNavigateHome: () => void;
  onNavigateTemplates: () => void;
}) {
  return (
    <View className="flex-1 bg-bg">
      <ScrollView className="flex-1" contentContainerClassName="px-8 py-7 xl:px-10">
        <View className="mx-auto w-full max-w-[1040px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Mẫu phiếu khám', onPress: onNavigateTemplates },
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
              <ErrorState title={errorMessage ? undefined : title} description={errorMessage} onRetry={onRetry} />
            )}
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
