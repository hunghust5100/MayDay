import { useRouter } from 'expo-router';
import { ChevronRight, FilePlus2, FileText, SlidersHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { getErrorMessage } from '@/core/api';
import { SearchBar } from '@/shared/form';
import { useClientPagination, useLayoutMode } from '@/shared/hooks';
import {
  AppHeader,
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  Icon,
  IconButton,
  PaginatedList,
  Screen,
  SegmentedControl,
  Text,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import { TemplatesWebView } from '../components/web/TemplatesWebView';
import { useTemplates, useTemplatesPage } from '../hooks/useTemplates';
import type { TemplateFilters, TemplateSummary } from '../types';

type FilterValue = 'all' | 'active' | 'inactive';

function TemplateCard({ template, onPress }: { template: TemplateSummary; onPress: () => void }) {
  const active = template.is_active === 1;
  return (
    <Card onPress={onPress} accessibilityLabel={`Xem mẫu ${template.name}`} className="gap-2.5">
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft">
          <Icon as={FileText} size={20} color="primary-strong" />
        </View>
        <View className="min-w-0 flex-1">
          <Text variant="h3" numberOfLines={2}>
            {template.name}
          </Text>
        </View>
        <Icon as={ChevronRight} size={20} color="subtle" />
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <Badge label={active ? 'Đang hoạt động' : 'Ngừng hoạt động'} tone={active ? 'success' : 'neutral'} />
        <Text variant="caption" tone="subtle">
          {formatDateTime(template.updated_at)}
        </Text>
      </View>

      {Boolean(template.description) && (
        <View className="border-t border-border pt-2">
          <Text variant="caption" tone="muted" numberOfLines={2}>
            {template.description}
          </Text>
        </View>
      )}
    </Card>
  );
}

export function TemplatesScreen() {
  const { isDesktopWeb } = useLayoutMode();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState<FilterValue>('all');
  const [webPage, setWebPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilter, setDraftFilter] = useState<FilterValue>('all');

  const queryFilters: TemplateFilters =
    filter === 'all' ? {} : { is_active: filter === 'active' ? 1 : 0 };
  const isWebSearching = isDesktopWeb && Boolean(keyword.trim());

  const query = useTemplates(queryFilters, { enabled: !isDesktopWeb });
  const webPageQuery = useTemplatesPage(queryFilters, {
    page: webPage,
    limit: 10,
    enabled: isDesktopWeb && !isWebSearching,
  });
  const webSearchQuery = useTemplatesPage(queryFilters, {
    page: 1,
    limit: 200,
    enabled: isWebSearching,
  });

  const activeFilterCount = Number(filter !== 'all');

  const filteredItems = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    const source = isWebSearching ? webSearchQuery.items : query.items;
    if (!term) return source;
    return source.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        (item.description ?? '').toLowerCase().includes(term),
    );
  }, [isWebSearching, webSearchQuery.items, query.items, keyword]);

  const webSearchPagination = useClientPagination(filteredItems, 10);

  const openFilters = () => {
    setDraftFilter(filter);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setFilter(draftFilter);
    setFilterOpen(false);
  };

  if (isDesktopWeb) {
    const activeWebQuery = isWebSearching ? webSearchQuery : webPageQuery;
    const rows = isWebSearching ? webSearchPagination.pageItems : webPageQuery.items;
    const totalCount = isWebSearching ? webSearchPagination.totalCount : webPageQuery.total;
    const pagination = isWebSearching
      ? webSearchPagination.pagination
      : {
          page: webPageQuery.page,
          totalPages: webPageQuery.totalPages,
          pageSize: webPageQuery.pageSize,
          onPageChange: setWebPage,
        };

    return (
      <TemplatesWebView
        items={rows}
        totalCount={totalCount}
        isLoading={activeWebQuery.isInitialLoading}
        isError={activeWebQuery.isErrorOnly}
        errorDescription={activeWebQuery.errorDescription}
        pagination={pagination}
        onRetry={() => void activeWebQuery.refetch()}
        refreshErrorMessage={
          activeWebQuery.error && activeWebQuery.items.length > 0
            ? getErrorMessage(activeWebQuery.error)
            : undefined
        }
        isRefetching={activeWebQuery.isRefetching}
        search={search}
        onSearchChange={setSearch}
        onSearch={(term) => {
          setKeyword(term);
          setWebPage(1);
          webSearchPagination.setPage(1);
        }}
        filter={filter}
        onFilterChange={(next) => {
          setFilter(next);
          setWebPage(1);
          webSearchPagination.setPage(1);
        }}
        onReset={() => {
          setSearch('');
          setKeyword('');
          setFilter('all');
          setWebPage(1);
          webSearchPagination.setPage(1);
        }}
        onNavigateHome={() => router.navigate('/admin')}
        onCreate={() => router.push('/admin/templates/new')}
        onOpenBuilder={(codeTemplate) =>
          router.push({ pathname: '/admin/templates/[id]', params: { id: codeTemplate } })
        }
        onEditInfo={(codeTemplate) =>
          router.push({ pathname: '/admin/templates/[id]/edit', params: { id: codeTemplate } })
        }
      />
    );
  }

  return (
    <Screen
      scroll={false}
      header={
        <AppHeader
          title="Mẫu phiếu khám"
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/admin'))}
          right={
            <Button
              title="Tạo mẫu"
              size="sm"
              leftIcon={FilePlus2}
              onPress={() => router.push('/admin/templates/new')}
            />
          }
        />
      }>
      <View className="gap-2.5 pb-3">
        <View className="flex-row items-center gap-2">
          <SearchBar
            value={search}
            onChange={setSearch}
            onSearch={setKeyword}
            placeholder="Tìm theo tên mẫu phiếu…"
            className="flex-1"
          />
          <IconButton
            icon={SlidersHorizontal}
            accessibilityLabel="Bộ lọc mẫu phiếu"
            variant={activeFilterCount > 0 ? 'soft' : 'surface'}
            badge={activeFilterCount > 0 ? activeFilterCount : undefined}
            onPress={openFilters}
          />
        </View>
        {filter !== 'all' && (
          <View className="flex-row flex-wrap items-center gap-2">
            <Chip
              variant="soft"
              label={`Trạng thái: ${filter === 'active' ? 'Đang hoạt động' : 'Ngừng hoạt động'}`}
              onRemove={() => setFilter('all')}
            />
          </View>
        )}
      </View>

      <PaginatedList
        {...query.listProps}
        data={filteredItems}
        padded={false}
        keyExtractor={(item) => item.code_template}
        renderItem={({ item }) => (
          <TemplateCard
            template={item}
            onPress={() =>
              router.push({ pathname: '/admin/templates/[id]', params: { id: item.code_template } })
            }
          />
        )}
        emptyIcon={FileText}
        emptyTitle={filter === 'all' && !keyword ? 'Chưa có mẫu phiếu' : 'Không có mẫu phù hợp'}
        emptyDescription={
          filter === 'all' && !keyword
            ? 'Nhấn Tạo mẫu ở góc trên để tạo mẫu mới.'
            : 'Thử đổi từ khóa hoặc bộ lọc.'
        }
      />

      {query.error && query.items.length > 0 && !query.isFetchNextPageError && (
        <View className="gap-2 py-2">
          <Text tone="danger" variant="caption">
            Chưa làm mới được danh sách. {getErrorMessage(query.error)}
          </Text>
          <Button
            title="Thử làm mới"
            size="sm"
            variant="soft"
            loading={query.isRefetching}
            onPress={() => query.refetch()}
          />
        </View>
      )}

      <BottomSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Lọc mẫu phiếu"
        footer={
          <View className="flex-row items-stretch gap-2">
            <Button
              title="Đặt lại"
              size="sm"
              variant="ghost"
              className="min-w-0 flex-1 self-stretch"
              onPress={() => {
                setFilter('all');
                setFilterOpen(false);
              }}
            />
            <Button title="Áp dụng" size="sm" className="min-w-0 flex-1 self-stretch" onPress={applyFilters} />
          </View>
        }>
        <ScrollView className="min-h-0" keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 pb-3">
          <View className="gap-2">
            <Text variant="label">Trạng thái</Text>
            <SegmentedControl
              wrap
              value={draftFilter}
              onChange={setDraftFilter}
              options={[
                { value: 'all', label: 'Tất cả' },
                { value: 'active', label: 'Đang hoạt động' },
                { value: 'inactive', label: 'Ngừng hoạt động' },
              ]}
            />
          </View>
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}
