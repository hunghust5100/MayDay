import { useRouter } from 'expo-router';
import { ChevronRight, FilePlus2, FileText, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { AppHeader, Badge, Button, Card, Icon, IconButton, PaginatedList, Screen, SegmentedControl, Text } from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { TemplateDeleteDialog } from '../components/TemplateDeleteDialog';
import { useTemplates } from '../hooks/useTemplates';
import type { TemplateSummary } from '../types';

type FilterValue = 'all' | 'active' | 'inactive';

function TemplateCard({ template, onPress, onDelete }: { template: TemplateSummary; onPress: () => void; onDelete: () => void }) {
  const active = template.is_active === 1;
  return (
    <Card className="gap-2.5">
      <View className="flex-row items-start gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Xem mẫu ${template.name}`}
          onPress={onPress}
          className="min-w-0 flex-1 flex-row items-start gap-3 active:opacity-70"
        >
          <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft">
            <Icon as={FileText} size={20} color="primary-strong" />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text variant="h3" numberOfLines={1}>{template.name}</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>{template.code_template}</Text>
            {Boolean(template.description) && (
              <Text variant="caption" tone="muted" numberOfLines={2}>{template.description}</Text>
            )}
          </View>
        </Pressable>
        <View className="flex-row items-center gap-0.5">
          <IconButton icon={Trash2} variant="ghost" accessibilityLabel={`Xóa mẫu ${template.name}`} onPress={onDelete} />
          <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} className="active:opacity-70">
            <Icon as={ChevronRight} size={20} color="subtle" />
          </Pressable>
        </View>
      </View>
      <View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
        <View className="flex-row items-center gap-2">
          <Badge label={active ? 'Đang hoạt động' : 'Ngừng hoạt động'} tone={active ? 'success' : 'neutral'} />
          <Badge label={`v${template.version}`} tone="primary" dot={false} />
        </View>
        <Text variant="caption" tone="subtle">{formatDateTime(template.updated_at)}</Text>
      </View>
    </Card>
  );
}

export function TemplatesScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<FilterValue>('all');
  const [pendingDelete, setPendingDelete] = useState<TemplateSummary | null>(null);
  const query = useTemplates(filter === 'all' ? {} : { is_active: filter === 'active' ? 1 : 0 });
  return (
    <Screen
      scroll={false}
      header={
        <AppHeader
          title="Mẫu phiếu khám"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin'))}
          right={<Button title="Tạo mẫu" size="sm" leftIcon={FilePlus2} onPress={() => router.push('/admin/templates/new')} />}
        />
      }
    >
      <View className="pb-3">
        <SegmentedControl
          options={[
            { value: 'all' as const, label: 'Tất cả' },
            { value: 'active' as const, label: 'Đang hoạt động' },
            { value: 'inactive' as const, label: 'Ngừng hoạt động' },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </View>
      <PaginatedList
        {...query.listProps} padded={false} keyExtractor={(item) => item.code_template}
        renderItem={({ item }) => (
          <TemplateCard template={item}
            onPress={() => router.push({ pathname: '/admin/templates/[id]', params: { id: item.code_template } })}
            onDelete={() => setPendingDelete(item)} />
        )}
        emptyIcon={FileText} emptyTitle={filter === 'all' ? 'Chưa có mẫu phiếu' : 'Không có mẫu phù hợp'}
        emptyDescription={filter === 'all' ? 'Nhấn Thêm ở góc trên để tạo mẫu mới.' : 'Thử chuyển sang trạng thái khác.'}
      />
      {query.error && query.items.length > 0 && !query.isFetchNextPageError && (
        <View className="gap-2 py-2">
          <Text tone="danger" variant="caption">Chưa làm mới được danh sách. {getErrorMessage(query.error)}</Text>
          <Button title="Thử làm mới" size="sm" variant="soft" loading={query.isRefetching} onPress={() => query.refetch()} />
        </View>
      )}
      <TemplateDeleteDialog template={pendingDelete} onClose={() => setPendingDelete(null)} onDeleted={() => {}} />
    </Screen>
  );
}
