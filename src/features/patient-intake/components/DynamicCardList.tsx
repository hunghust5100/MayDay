import { Plus, Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Card, Icon, Text } from '@/shared/ui';

export type DynamicCardListProps<T extends { id: string }> = {
  items: readonly T[];
  itemTitle: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => ReactNode;
  onAdd: () => void;
  addLabel: string;
  onRemove: (index: number) => void;
  minItems?: number;
};

export function DynamicCardList<T extends { id: string }>({
  items,
  itemTitle,
  renderItem,
  onAdd,
  addLabel,
  onRemove,
  minItems = 1,
}: DynamicCardListProps<T>) {
  return (
    <View className="gap-3">
      {items.map((item, idx) => (
        <Card key={item.id} padding="md" className="gap-3">
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="label" tone="primary">
              {itemTitle(item, idx)}
            </Text>
            {items.length > minItems && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xóa ${itemTitle(item, idx)}`}
                hitSlop={8}
                onPress={() => onRemove(idx)}
                className="flex-row items-center gap-1 rounded-full bg-danger-soft px-2.5 py-1 active:opacity-75"
              >
                <Icon as={Trash2} size={13} color="danger" />
                <Text variant="tiny" weight="semibold" tone="danger">
                  Xóa
                </Text>
              </Pressable>
            )}
          </View>
          {renderItem(item, idx)}
        </Card>
      ))}

      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-card border-[1.5px] border-dashed border-primary bg-primary-soft/35 px-4 py-3 active:opacity-75"
      >
        <Icon as={Plus} size={18} color="primary" />
        <Text weight="semibold" tone="primary" className="text-[15px]">
          {addLabel}
        </Text>
      </Pressable>
    </View>
  );
}
