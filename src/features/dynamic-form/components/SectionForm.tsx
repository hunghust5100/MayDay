import { useEffect } from 'react';
import { useFormState, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import type { z } from 'zod';

import { FormField, NumberField, SelectField, SwitchField, TextField, useZodForm } from '@/shared/form';
import { useLayoutMode } from '@/shared/hooks';
import { Button, Card, Text } from '@/shared/ui';

import { sectionSchema } from '../schemas';
import type { TemplateSection } from '../types';
import { FILLED_BY_LABELS } from '../utils/tree';

export function SectionForm({ initial, nextOrder, loading, errorMessage, onDirtyChange, onDraftTitleChange, onSubmit, onCancel }: {
  initial?: TemplateSection; nextOrder: number; loading: boolean; errorMessage?: string;
  onDirtyChange?: (dirty: boolean) => void;
  onDraftTitleChange?: (title: string) => void;
  onSubmit: (values: z.output<typeof sectionSchema>) => void; onCancel: () => void;
}) {
  const { isDesktopWeb } = useLayoutMode();
  const form = useZodForm(sectionSchema, { defaultValues: {
    title: initial?.title ?? '', order: initial?.order ?? nextOrder,
    is_required: initial?.is_required ?? 0, filled_by: initial?.filled_by ?? 'patient',
  } });
  const { isDirty } = useFormState({ control: form.control });
  const watchedTitle = useWatch({ control: form.control, name: 'title' });
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => {
    onDraftTitleChange?.(watchedTitle ?? '');
  }, [watchedTitle, onDraftTitleChange]);
  return (
    <View className="flex-1 justify-between gap-4">
      <View className="gap-4">
        <Card className="gap-4">
          <FormField
            control={form.control}
            name="title"
            render={(field) => (
              <TextField
                {...field}
                label="Tiêu đề phần"
                required
                multiline
                containerClassName="min-h-[54px] py-2"
                inputClassName="min-h-[36px]"
                disabled={loading}
              />
            )}
          />
          <FormField control={form.control} name="order" render={(field) => <NumberField {...field} onChange={(v) => field.onChange(v ?? 0)} label="Thứ tự phần" required disabled={loading} />} />
          <FormField control={form.control} name="filled_by" render={(field) => <SelectField {...field} presentation={isDesktopWeb ? 'dialog' : 'sheet'} label="Người điền" disabled={loading}
            options={Object.entries(FILLED_BY_LABELS).map(([value, label]) => ({ value: value as TemplateSection['filled_by'], label }))} />} />
          <FormField control={form.control} name="is_required" render={({ value, onChange }) => <SwitchField label="Phần bắt buộc" value={value === 1} onChange={(v) => onChange(v ? 1 : 0)} disabled={loading} />} />
        </Card>
        {Boolean(errorMessage) && <Text tone="danger" accessibilityRole="alert">{errorMessage}</Text>}
      </View>
      <View className="flex-row gap-3">
        <Button title="Hủy" variant="outline" className="flex-1" disabled={loading} onPress={onCancel} />
        <Button title={initial ? 'Lưu thay đổi' : 'Lưu phần'} className="flex-1" loading={loading} onPress={() => form.handleSubmit(onSubmit)()} />
      </View>
    </View>
  );
}
