import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type ViewStyle } from 'react-native';

import { shadowStyle } from '@/shared/theme';
import { cn } from '@/shared/utils';

import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Skeleton } from '../skeleton/Skeleton';
import { EmptyState, ErrorState } from '../states/EmptyState';
import { Text } from '../text/Text';

export type WebTableAlign = 'left' | 'center' | 'right';

export type WebTableColumn<T> = {
  key: string;
  header: string | ReactNode;
  /** Chiều rộng cố định theo px (nếu không đặt sẽ dùng `flex`). */
  width?: number;
  minWidth?: number;
  /** Tỷ lệ co giãn khi không truyền `width` (mặc định 1). */
  flex?: number;
  align?: WebTableAlign;
  render: (item: T, index: number) => ReactNode;
  headerClassName?: string;
  cellClassName?: string;
};

export type WebTablePagination = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

export type WebDataTableProps<T> = {
  columns: readonly WebTableColumn<T>[];
  data: readonly T[];
  keyExtractor: (item: T, index: number) => string;
  onRowPress?: (item: T, index: number) => void;
  rowClassName?: (item: T, index: number) => string | undefined;
  loading?: boolean;
  skeletonRows?: number;
  error?: boolean;
  errorTitle?: string;
  errorDescription?: string;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: LucideIcon;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  /** Chế độ "Tải thêm" tích hợp `usePaginatedQuery`. */
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  loadMoreLabel?: string;
  /** Tổng số bản ghi (nếu API trả về `total`). */
  totalCount?: number;
  /** Chế độ phân trang theo số trang (tùy chọn). */
  pagination?: WebTablePagination;
  /** Bề rộng tối thiểu của bảng trước khi cuộn ngang. */
  minTableWidth?: number;
  /** Nội dung bổ sung ở thanh chân bảng. */
  footer?: ReactNode;
  className?: string;
};

const ALIGN_CELL_CLASS: Record<WebTableAlign, string> = {
  left: 'items-start',
  center: 'items-center',
  right: 'items-end',
};

const ALIGN_TEXT_CLASS: Record<WebTableAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

function getColumnStyle<T>(col: WebTableColumn<T>): ViewStyle {
  if (col.width !== undefined) {
    return {
      width: col.width,
      minWidth: col.minWidth ?? col.width,
      flexShrink: 0,
    };
  }
  return {
    flex: col.flex ?? 1,
    minWidth: col.minWidth ?? 120,
  };
}

/** Bảng dữ liệu Desktop Web: header nền `bg-surface-2`, hover hàng, skeleton/empty/error và tải thêm/phân trang. */
export function WebDataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowPress,
  rowClassName,
  loading = false,
  skeletonRows = 6,
  error = false,
  errorTitle,
  errorDescription,
  onRetry,
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription,
  emptyIcon,
  emptyActionLabel,
  onEmptyAction,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  loadMoreLabel = 'Tải thêm',
  totalCount,
  pagination,
  minTableWidth,
  footer,
  className,
}: WebDataTableProps<T>) {
  const showFooter =
    !loading &&
    !error &&
    (data.length > 0 || Boolean(footer)) &&
    (Boolean(hasMore && onLoadMore) ||
      Boolean(pagination && pagination.totalPages > 1) ||
      totalCount !== undefined ||
      Boolean(footer));

  const tableContent = (
    <View style={minTableWidth ? { minWidth: minTableWidth, flex: 1 } : { width: '100%' }}>
      {/* Header row */}
      <View className="flex-row items-center gap-3 border-b border-border bg-surface-2 px-4 py-3">
        {columns.map((col) => {
          const align = col.align ?? 'left';
          return (
            <View
              key={col.key}
              className={cn('min-w-0 justify-center', ALIGN_CELL_CLASS[align], col.headerClassName)}
              style={getColumnStyle(col)}
            >
              {typeof col.header === 'string' ? (
                <Text
                  className={cn(
                    'font-sans-semibold text-xs text-muted',
                    ALIGN_TEXT_CLASS[align],
                  )}
                  numberOfLines={1}
                >
                  {col.header}
                </Text>
              ) : (
                col.header
              )}
            </View>
          );
        })}
      </View>

      {/* Body */}
      {loading ? (
        <View>
          {Array.from({ length: skeletonRows }).map((_, rowIdx) => (
            <View
              key={`skeleton-${rowIdx}`}
              className={cn(
                'flex-row items-center gap-3 px-4 py-3.5',
                rowIdx < skeletonRows - 1 && 'border-b border-border/60',
              )}
            >
              {columns.map((col, colIdx) => {
                const align = col.align ?? 'left';
                const pct = colIdx === 0 ? '78%' : colIdx === columns.length - 1 ? '55%' : '66%';
                return (
                  <View
                    key={col.key}
                    className={cn('min-w-0 justify-center', ALIGN_CELL_CLASS[align])}
                    style={getColumnStyle(col)}
                  >
                    <Skeleton width={col.width ? Math.min(col.width - 16, 96) : pct} height={15} />
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : error ? (
        <ErrorState
          title={errorTitle}
          description={errorDescription}
          onRetry={onRetry}
          className="py-12"
        />
      ) : data.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          icon={emptyIcon}
          actionLabel={emptyActionLabel}
          onAction={onEmptyAction}
          className="py-12"
        />
      ) : (
        <View>
          {data.map((item, index) => {
            const key = keyExtractor(item, index);
            const isLast = index === data.length - 1;
            const customRowClass = rowClassName?.(item, index);
            const cells = columns.map((col) => {
              const align = col.align ?? 'left';
              return (
                <View
                  key={col.key}
                  className={cn('min-w-0 justify-center', ALIGN_CELL_CLASS[align], col.cellClassName)}
                  style={getColumnStyle(col)}
                >
                  {col.render(item, index)}
                </View>
              );
            });

            if (onRowPress) {
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => onRowPress(item, index)}
                  className={cn(
                    'flex-row items-center gap-3 bg-surface px-4 py-3.5 hover:bg-primary-soft/25 active:bg-primary-soft/45',
                    !isLast && 'border-b border-border/70',
                    customRowClass,
                  )}
                >
                  {cells}
                </Pressable>
              );
            }

            return (
              <View
                key={key}
                className={cn(
                  'flex-row items-center gap-3 bg-surface px-4 py-3.5 hover:bg-bg/75',
                  !isLast && 'border-b border-border/70',
                  customRowClass,
                )}
              >
                {cells}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <View
      className={cn('w-full overflow-hidden rounded-card border border-border bg-surface', className)}
      style={shadowStyle.card}
    >
      {minTableWidth ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {tableContent}
        </ScrollView>
      ) : (
        tableContent
      )}

      {showFooter && (
        <View className="flex-row flex-wrap items-center justify-between gap-3 border-t border-border bg-bg/50 px-4 py-3">
          <View className="flex-row items-center gap-3">
            <Text variant="caption" tone="muted">
              {totalCount !== undefined
                ? `Hiển thị ${data.length} / ${totalCount} kết quả`
                : `Đang hiển thị ${data.length} mục`}
            </Text>
            {footer}
          </View>

          <View className="flex-row items-center gap-2">
            {pagination && pagination.totalPages > 1 ? (
              <View className="flex-row items-center gap-1.5">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Trang trước"
                  disabled={pagination.page <= 1}
                  onPress={() => pagination.onPageChange(pagination.page - 1)}
                  className={cn(
                    'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-2',
                    pagination.page <= 1 && 'opacity-40',
                  )}
                >
                  <Icon as={ChevronLeft} size={16} color="text" />
                </Pressable>
                <Text variant="caption" weight="semibold" tone="muted" className="px-2">
                  Trang {pagination.page} / {pagination.totalPages}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Trang sau"
                  disabled={pagination.page >= pagination.totalPages}
                  onPress={() => pagination.onPageChange(pagination.page + 1)}
                  className={cn(
                    'h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface hover:bg-surface-2',
                    pagination.page >= pagination.totalPages && 'opacity-40',
                  )}
                >
                  <Icon as={ChevronRight} size={16} color="text" />
                </Pressable>
              </View>
            ) : null}

            {hasMore && onLoadMore ? (
              <Button
                title={loadMoreLabel}
                variant="soft"
                size="sm"
                loading={loadingMore}
                onPress={onLoadMore}
                className="min-h-[36px] px-4"
              />
            ) : null}
          </View>
        </View>
      )}
    </View>
  );
}
