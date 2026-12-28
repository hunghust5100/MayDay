import { FilePlus2, FileText, Pencil, SlidersHorizontal } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';

import {
  Button,
  Icon,
  Text,
  WebDataTable,
  WebFilterBar,
  WebFilterPill,
  WebPageHeader,
  WebStatusPill,
  type WebTableColumn,
  type WebTablePagination,
} from '@/shared/ui';
import { formatDateTime } from '@/shared/utils';

import type { TemplateSummary } from '../../types';

export type TemplateFilterValue = 'all' | 'active' | 'inactive';

export type TemplatesWebViewProps = {
  items: readonly TemplateSummary[];
  totalCount: number;
  isLoading: boolean;
  isError: boolean;
  errorDescription?: string;
  pagination: WebTablePagination;
  onRetry: () => void;
  refreshErrorMessage?: string;
  isRefetching: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onSearch: (term: string) => void;
  filter: TemplateFilterValue;
  onFilterChange: (value: TemplateFilterValue) => void;
  onReset: () => void;
  onNavigateHome: () => void;
  onCreate: () => void;
  onOpenBuilder: (codeTemplate: string) => void;
  onEditInfo: (codeTemplate: string) => void;
};

/**
 * Giao diện Mẫu phiếu khám Desktop Web: bảng 4 cột phân trang đánh số.
 * KHÔNG hiển thị mã ID thô (`code_template`) và KHÔNG đặt nút xóa ngoài danh sách.
 */
export function TemplatesWebView({
  items,
  totalCount,
  isLoading,
  isError,
  errorDescription,
  pagination,
  onRetry,
  refreshErrorMessage,
  isRefetching,
  search,
  onSearchChange,
  onSearch,
  filter,
  onFilterChange,
  onReset,
  onNavigateHome,
  onCreate,
  onOpenBuilder,
  onEditInfo,
}: TemplatesWebViewProps) {
  const hasFilters = Boolean(search.trim()) || filter !== 'all';

  const columns: readonly WebTableColumn<TemplateSummary>[] = [
    {
      key: 'name',
      header: 'Mẫu phiếu khám',
      flex: 2,
      minWidth: 210,
      render: (item) => (
        <View className="w-full min-w-0 flex-row items-center gap-2.5">
          <View className="h-9 w-9 shrink-0 items-center justify-center rounded-tile bg-primary-soft">
            <Icon as={FileText} size={18} color="primary-strong" />
          </View>
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="caption" weight="semibold" numberOfLines={1}>
              {item.name}
            </Text>
            {item.description ? (
              <Text variant="tiny" tone="muted" numberOfLines={1}>
                {item.description}
              </Text>
            ) : null}
          </View>
        </View>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      width: 142,
      render: (item) =>
        item.is_active === 1 ? (
          <WebStatusPill label="Đang hoạt động" tone="success" />
        ) : (
          <WebStatusPill label="Ngừng hoạt động" tone="neutral" />
        ),
    },
    {
      key: 'updated_at',
      header: 'Cập nhật',
      width: 145,
      render: (item) => (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {formatDateTime(item.updated_at)}
        </Text>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      width: 196,
      align: 'right',
      render: (item) => (
        <View className="flex-row items-center justify-end gap-1.5">
          <Button
            title="Thiết kế"
            size="sm"
            variant="soft"
            leftIcon={SlidersHorizontal}
            onPress={(e) => {
              e.stopPropagation();
              onOpenBuilder(item.code_template);
            }}
            className="min-h-[32px] px-2.5"
          />
          <Button
            title="Sửa"
            size="sm"
            variant="outline"
            leftIcon={Pencil}
            onPress={(e) => {
              e.stopPropagation();
              onEditInfo(item.code_template);
            }}
            className="min-h-[32px] px-2.5"
          />
        </View>
      ),
    },
  ];

  return (
    <View className="flex-1 bg-bg">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-8 py-7 xl:px-10"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[1360px]">
          <WebPageHeader
            breadcrumbs={[
              { label: 'Tổng quan', onPress: onNavigateHome },
              { label: 'Mẫu phiếu khám' },
            ]}
            title="Mẫu phiếu khám"
            actions={
              <Button
                title="Tạo mẫu phiếu"
                size="sm"
                leftIcon={FilePlus2}
                onPress={onCreate}
              />
            }
          />

          <WebFilterBar
            searchValue={search}
            onSearchChange={onSearchChange}
            onSearch={onSearch}
            searchPlaceholder="Tìm theo tên mẫu phiếu hoặc mô tả…"
            showReset={hasFilters}
            onReset={onReset}
          >
            <WebFilterPill
              label="Tất cả"
              active={filter === 'all'}
              onPress={() => onFilterChange('all')}
            />
            <WebFilterPill
              label="Đang hoạt động"
              active={filter === 'active'}
              onPress={() => onFilterChange('active')}
            />
            <WebFilterPill
              label="Ngừng hoạt động"
              active={filter === 'inactive'}
              onPress={() => onFilterChange('inactive')}
            />
          </WebFilterBar>

          {refreshErrorMessage ? (
            <View className="mb-4 flex-row items-center justify-between gap-3 rounded-card border border-danger/30 bg-danger-soft/50 px-4 py-3">
              <Text variant="caption" tone="danger" className="flex-1">
                Chưa làm mới được danh sách. {refreshErrorMessage}
              </Text>
              <Button
                title="Thử làm mới"
                size="sm"
                variant="soft"
                loading={isRefetching}
                onPress={onRetry}
              />
            </View>
          ) : null}

          <WebDataTable
            columns={columns}
            data={items}
            keyExtractor={(item) => item.code_template}
            onRowPress={(item) => onOpenBuilder(item.code_template)}
            loading={isLoading}
            error={isError}
            errorDescription={errorDescription}
            onRetry={onRetry}
            emptyIcon={FileText}
            emptyTitle={hasFilters ? 'Không có mẫu phiếu phù hợp' : 'Chưa có mẫu phiếu nào'}
            emptyActionLabel={hasFilters ? 'Xóa bộ lọc' : 'Tạo mẫu phiếu'}
            onEmptyAction={hasFilters ? onReset : onCreate}
            pagination={pagination}
            totalCount={totalCount}
            minTableWidth={720}
          />
        </View>
      </ScrollView>
    </View>
  );
}
