import { ChevronDown, ChevronUp, Image, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { TextField } from '@/shared/form';
import { Button, ConfirmDialog, Icon, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import type { OptionInput } from '../types';
import { newContentCode } from '../utils/rule-editor';

function normalizeOrder(options: OptionInput[]): OptionInput[] {
  return options.map((o, index) => ({ ...o, order: index + 1 }));
}

export function OptionEditor({
  value,
  onChange,
  disabled,
}: {
  value: OptionInput[];
  onChange: (options: OptionInput[]) => void;
  disabled: boolean;
}) {
  const [removing, setRemoving] = useState<number | null>(null);

  const patch = (index: number, change: Partial<OptionInput>) =>
    onChange(value.map((o, i) => (i === index ? { ...o, ...change } : o)));

  const addOption = () => {
    onChange(
      normalizeOrder([
        ...value,
        {
          option_text: '',
          option_value: newContentCode('OPT'),
          order: value.length + 1,
          trigger_image_upload: 0,
        },
      ]),
    );
  };

  const removeAt = (index: number) => {
    onChange(normalizeOrder(value.filter((_, i) => i !== index)));
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(normalizeOrder(next));
  };

  return (
    <View className="gap-3 border-t border-border pt-4">
      <View className="flex-row items-center justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text variant="h3">Các lựa chọn</Text>
          <Text variant="caption" tone="muted">
            Nhập nội dung từng đáp án; nhấn Enter ở dòng cuối để thêm nhanh.
          </Text>
        </View>
      </View>

      <View className="gap-2.5">
        {value.map((option, i) => {
          const requireImg = option.trigger_image_upload === 1;
          return (
            <View
              key={option.id ?? option.option_value ?? `new-${i}`}
              className="gap-2 rounded-card border border-border bg-bg/50 p-3">
              <View className="flex-row items-center gap-2">
                <View className="h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft">
                  <Text variant="caption" weight="bold" tone="primary">
                    {i + 1}
                  </Text>
                </View>
                <View className="min-w-0 flex-1">
                  <TextField
                    placeholder={`Nhập lựa chọn ${i + 1}…`}
                    value={option.option_text}
                    onChange={(option_text) => patch(i, { option_text })}
                    returnKeyType={i === value.length - 1 ? 'done' : 'next'}
                    onSubmitEditing={() => {
                      if (!disabled && i === value.length - 1 && option.option_text.trim()) {
                        addOption();
                      }
                    }}
                    disabled={disabled}
                  />
                </View>
              </View>

              <View className="flex-row items-center justify-between gap-2 pl-9">
                <Pressable
                  accessibilityRole="button"
                  disabled={disabled}
                  onPress={() => patch(i, { trigger_image_upload: requireImg ? 0 : 1 })}
                  className={cn(
                    'flex-row items-center gap-1.5 rounded-lg border px-2.5 py-1.5 active:opacity-75',
                    requireImg ? 'border-primary/40 bg-primary-soft' : 'border-border bg-surface',
                    disabled && 'opacity-50',
                  )}>
                  <Icon as={Image} size={13} color={requireImg ? 'primary-strong' : 'muted'} />
                  <Text
                    variant="caption"
                    weight="medium"
                    tone={requireImg ? 'primary' : 'muted'}>
                    Yêu cầu ảnh
                  </Text>
                </Pressable>

                <View className="flex-row items-center gap-1">
                  {value.length > 1 && (
                    <>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Đưa lựa chọn ${i + 1} lên`}
                        disabled={disabled || i === 0}
                        onPress={() => move(i, i - 1)}
                        className={cn(
                          'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface active:opacity-75',
                          (disabled || i === 0) && 'opacity-40',
                        )}>
                        <Icon as={ChevronUp} size={15} color="muted" />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Đưa lựa chọn ${i + 1} xuống`}
                        disabled={disabled || i === value.length - 1}
                        onPress={() => move(i, i + 1)}
                        className={cn(
                          'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface active:opacity-75',
                          (disabled || i === value.length - 1) && 'opacity-40',
                        )}>
                        <Icon as={ChevronDown} size={15} color="muted" />
                      </Pressable>
                    </>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa lựa chọn ${i + 1}`}
                    disabled={disabled}
                    onPress={() => {
                      if (option.id !== undefined) setRemoving(i);
                      else removeAt(i);
                    }}
                    className={cn(
                      'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface active:opacity-75',
                      disabled && 'opacity-40',
                    )}>
                    <Icon as={Trash2} size={15} color="danger" />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <Button
        title="Thêm lựa chọn"
        size="sm"
        leftIcon={Plus}
        variant="soft"
        disabled={disabled}
        onPress={addOption}
      />

      <ConfirmDialog
        visible={removing !== null}
        title="Bỏ lựa chọn?"
        description="Lựa chọn sẽ bị xóa khi bạn lưu câu hỏi. Thao tác này không thực hiện được nếu mẫu đã được dùng trong bệnh án."
        destructive
        confirmLabel="Bỏ lựa chọn"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          if (removing !== null) removeAt(removing);
          setRemoving(null);
        }}
      />
    </View>
  );
}
