import { useEffect } from 'react';
import { useFormState } from 'react-hook-form';
import { View } from 'react-native';
import type { z } from 'zod';

import { FormField, SwitchField, TextField, useZodForm } from '@/shared/form';
import { Button, Card, Text } from '@/shared/ui';

import { createTemplateSchema, updateTemplateSchema } from '../schemas';
import type { TemplateSummary } from '../types';

export type TemplateFormValues = z.output<typeof createTemplateSchema>;

export function TemplateForm({ initial, loading, errorMessage, duplicateCode, onDirtyChange, onSubmit }: {
  initial?: TemplateSummary;
  loading: boolean;
  errorMessage?: string;
  duplicateCode?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  onSubmit: (values: TemplateFormValues) => void;
}) {
  const form = useZodForm(initial ? updateTemplateSchema : createTemplateSchema, {
    defaultValues: {
      code_template: initial?.code_template ?? '',
      name: initial?.name ?? '',
      description: initial?.description ?? '',
      // Giữ giá trị phiên bản mặc định gửi ngầm cho BE, không bắt người dùng nhập thủ công.
      version: initial?.version || '1.0',
      is_active: initial?.is_active ?? 1,
    },
  });
  const { isDirty } = useFormState({ control: form.control });
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);
  const submit = form.handleSubmit((values) => { if (!loading) onSubmit(values); });
  return (
    <View className="flex-1 justify-between gap-4">
      <View className="gap-4">
        <Card className="gap-4">
          <FormField control={form.control} name="code_template" render={(field) => (
            <TextField
              {...field}
              error={field.error ?? (duplicateCode ? 'Mã mẫu đã tồn tại. Hãy chọn mã khác.' : undefined)}
              label="Mã mẫu phiếu" required maxLength={255} disabled={Boolean(initial) || loading}
              placeholder="VD: TMPL_URT_CHRONIC" autoCapitalize="characters" autoCorrect={false}
            />
          )} />
          <FormField control={form.control} name="name" render={(field) => (
            <TextField
              {...field}
              label="Tên mẫu phiếu"
              required
              multiline
              containerClassName="min-h-[54px] py-2"
              inputClassName="min-h-[36px]"
              disabled={loading}
              placeholder="VD: Phiếu khám mề đay mạn tính"
            />
          )} />
          <FormField control={form.control} name="description" render={(field) => (
            <TextField
              {...field}
              label="Mô tả"
              multiline
              disabled={loading}
              placeholder="Đối tượng và mục đích sử dụng"
            />
          )} />
          <FormField control={form.control} name="is_active" render={({ value, onChange }) => (
            <SwitchField value={value === 1} onChange={(checked) => onChange(checked ? 1 : 0)} disabled={loading} label="Đang hoạt động" />
          )} />
        </Card>
        {errorMessage && <Text tone="danger" accessibilityRole="alert">{errorMessage}</Text>}
      </View>
      <Button title={initial ? 'Lưu thay đổi' : 'Tạo mẫu phiếu'} fullWidth loading={loading} onPress={() => submit()} />
    </View>
  );
}
