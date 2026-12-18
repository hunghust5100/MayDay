import { Pressable, View } from 'react-native';

import { TextField } from '@/shared/form';
import { Card, Text } from '@/shared/ui';
import { cn } from '@/shared/utils';

import type { TimingEntry, TimingRelation } from '../types';

const RELATIONS: { value: TimingRelation; label: string }[] = [
  { value: 'before', label: 'Trước' },
  { value: 'concurrent', label: 'Đồng thời' },
  { value: 'after', label: 'Sau' },
  { value: 'none', label: 'Không' },
];

export type TimingMatrixRowProps = {
  title: string;
  value: TimingEntry;
  onChange: (next: TimingEntry) => void;
};

export function TimingMatrixRow({ title, value, onChange }: TimingMatrixRowProps) {
  return (
    <Card padding="md" className="gap-2.5">
      <Text weight="semibold" className="text-[15px] leading-[22px]">
        {title}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {RELATIONS.map((rel) => {
          const active = value.relation === rel.value;
          return (
            <Pressable
              key={rel.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() =>
                onChange({
                  relation: rel.value,
                  daysBefore: rel.value === 'before' ? value.daysBefore : '',
                })
              }
              className={cn(
                'min-h-[40px] items-center justify-center rounded-full border px-3.5 py-1.5 active:opacity-80',
                active ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
              )}
            >
              <Text variant="caption" weight="semibold" tone={active ? 'primary' : 'default'}>
                {rel.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {value.relation === 'before' && (
        <TextField
          label="Trước lúc nổi mày đay bao lâu?"
          placeholder="VD: Cách 3 ngày"
          value={value.daysBefore}
          onChange={(daysBefore) => onChange({ ...value, daysBefore })}
        />
      )}
    </Card>
  );
}
